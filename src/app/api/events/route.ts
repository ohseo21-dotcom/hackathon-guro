import { connection } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { publicSnapshot } from "@/lib/excel/respond";
import { getAllSnapshots, LIVE_WATCH_ENABLED, subscribe, type StoreEvent } from "@/lib/excel/store";

/**
 * GET /api/events — Server-Sent Events
 * 연결하면 현재 데이터(snapshot)를 한 번 보내고, 엑셀이 저장될 때마다 update를 보냅니다.
 * 감시가 꺼진 환경(Vercel 등)에서는 snapshot만 보내고 연결을 닫습니다 (live: false).
 * 손님에게는 샘플세일 데이터만(내부 정보 제외) 보내고, 재고·구매 문의 알림은 관리자에게만 보냅니다.
 */
export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();
  const admin = isAdminRequest(request);
  const initial = await getAllSnapshots();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      send(
        "snapshot",
        admin
          ? { live: LIVE_WATCH_ENABLED, admin, ...initial }
          : { live: LIVE_WATCH_ENABLED, admin, samples: publicSnapshot(initial.samples) },
      );
      if (!LIVE_WATCH_ENABLED) {
        controller.close();
        return;
      }

      const unsubscribe = subscribe((event: StoreEvent) => {
        if (event.type === "orders") {
          if (admin) send("orders", { count: event.count });
        } else if (admin) {
          send("update", event.snapshot);
        } else if (event.snapshot.kind === "samples") {
          send("update", publicSnapshot(event.snapshot));
        }
      });
      // 프록시 등이 연결을 끊지 않도록 25초마다 빈 주석을 보냅니다.
      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 25_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // 이미 닫힘
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform: 압축 등으로 이벤트가 모였다가 늦게 전달되는 것을 막습니다.
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
