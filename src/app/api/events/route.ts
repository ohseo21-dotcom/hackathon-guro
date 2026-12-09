import { connection } from "next/server";
import { isActiveBuyer } from "@/lib/buyers";
import { snapshotFor } from "@/lib/excel/respond";
import { getAllSnapshots, LIVE_WATCH_ENABLED, subscribe, type StoreEvent } from "@/lib/excel/store";
import { getViewer } from "@/lib/viewer";

/**
 * GET /api/events — Server-Sent Events
 * 연결하면 현재 데이터(snapshot)를 한 번 보내고, 엑셀이 저장될 때마다 update를 보냅니다.
 * 감시가 꺼진 환경(Vercel 등)에서는 snapshot만 보내고 연결을 닫습니다 (live: false).
 *
 * 보는 사람에 따라 보내는 내용이 다릅니다.
 * - 관리자: 전체 + 구매 문의 알림
 * - 바이어 링크: 샘플·재고(수량만). 링크가 차단되면 연결을 끊습니다.
 * - 손님: 샘플세일 데이터만 (내부 정보 제외)
 */
export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();
  const viewer = await getViewer(request);
  const initial = await getAllSnapshots();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      send("snapshot", {
        live: LIVE_WATCH_ENABLED,
        role: viewer.role,
        admin: viewer.role === "admin",
        samples: snapshotFor(initial.samples, viewer),
        inventory: snapshotFor(initial.inventory, viewer) ?? undefined,
      });
      if (!LIVE_WATCH_ENABLED) {
        controller.close();
        return;
      }

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // 이미 닫힘
        }
      };

      const unsubscribe = subscribe(async (event: StoreEvent) => {
        if (event.type === "orders" || event.type === "buyerOrders") {
          if (viewer.role === "admin") send(event.type, { count: event.count });
          return;
        }
        // 바이어 링크가 그사이 차단되었으면 더 보내지 않고 끊습니다.
        if (viewer.role === "buyer" && !(await isActiveBuyer(viewer.buyerId).catch(() => false))) {
          close();
          return;
        }
        const snap = snapshotFor(event.snapshot, viewer);
        if (snap) send("update", snap);
      });
      // 프록시 등이 연결을 끊지 않도록 25초마다 빈 주석을 보냅니다.
      const heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 25_000);

      request.signal.addEventListener("abort", close);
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
