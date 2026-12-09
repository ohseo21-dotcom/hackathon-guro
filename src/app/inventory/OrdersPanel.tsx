"use client";

import { useEffect, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { won } from "@/lib/format";
import type { Order } from "@/lib/orders";

type State =
  | { status: "loading" }
  | { status: "ok"; enabled: boolean; orders: Order[] }
  | { status: "error"; message: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

const sourceLabel = (s: string | null) => {
  if (!s) return "직접 방문";
  const [utm, post] = s.split(":");
  return utm === "promo" ? `홍보계정${post ? ` 게시물 ${post}` : ""}` : utm;
};

/** 구매 문의 목록 (data/orders.json) — 새 문의가 들어오면 자동으로 갱신됩니다. */
export function OrdersPanel({ onCount }: { onCount?: (n: number) => void }) {
  const { ordersVersion, mode } = useExcelLive();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const body = await (await fetch("/api/orders", { cache: "no-store" })).json();
        if (cancelled) return;
        if (body.ok) {
          setState({ status: "ok", enabled: body.enabled, orders: body.orders });
          onCount?.(body.orders.length);
        } else setState({ status: "error", message: body.error });
      } catch {
        if (!cancelled) setState({ status: "error", message: "문의 목록을 불러오지 못했습니다." });
      }
    };
    void load();
    // 실시간 연결이 없으면(자동 조회 모드) 5초마다 다시 불러옵니다.
    const timer = mode === "polling" ? setInterval(load, 5000) : undefined;
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [ordersVersion, mode, onCount]);

  if (state.status === "loading") return <p className="mt-10 text-center text-zinc-500">문의 목록을 불러오는 중…</p>;
  if (state.status === "error")
    return <p className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{state.message}</p>;
  if (!state.enabled)
    return (
      <p className="mt-8 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
        이 사이트(배포 환경)에서는 구매 문의를 저장하지 않습니다. 로컬 실행(npm run dev)에서 확인해 주세요.
      </p>
    );
  if (state.orders.length === 0)
    return <p className="mt-10 text-center text-zinc-500">아직 들어온 구매 문의가 없습니다.</p>;

  const totalQty = state.orders.reduce((s, o) => s + o.qty, 0);
  const totalAmount = state.orders.reduce((s, o) => s + o.qty * o.salePrice, 0);

  return (
    <section className="mt-6" aria-label="구매 문의 목록">
      <p className="text-sm text-zinc-600">
        총 <strong className="text-navy">{state.orders.length}건</strong> · 문의 수량 {totalQty}개 · 문의 금액{" "}
        {won(totalAmount)} <span className="text-zinc-400">(최신순, 결제 전)</span>
      </p>

      {/* PC 표 */}
      <div className="mt-3 hidden overflow-x-auto rounded-lg border border-zinc-200 md:block">
        <table className="w-full text-sm">
          <thead className="bg-navy text-left text-white">
            <tr>
              {["접수", "문의번호", "샘플", "수량", "금액", "이름", "연락처", "메모", "유입"].map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.orders.map((o) => (
              <tr key={o.id} className="border-t border-zinc-100 align-top">
                <td className="px-3 py-2 whitespace-nowrap text-zinc-500">{when(o.createdAt)}</td>
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">{o.id}</td>
                <td className="px-3 py-2">
                  <span className="font-mono text-xs text-zinc-500">{o.sampleId}</span>
                  <br />
                  {o.sampleName} <span className="text-zinc-500">({o.color}/{o.size})</span>
                </td>
                <td className="px-3 py-2 text-right">{o.qty}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">{won(o.qty * o.salePrice)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{o.name}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <a href={`tel:${o.phone}`} className="text-navy underline-offset-2 hover:underline">{o.phone}</a>
                </td>
                <td className="max-w-60 px-3 py-2 break-words whitespace-pre-wrap text-zinc-600">{o.memo || "-"}</td>
                <td className="px-3 py-2 whitespace-nowrap text-zinc-500">{sourceLabel(o.source)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 모바일 카드 */}
      <ul className="mt-3 space-y-2 md:hidden">
        {state.orders.map((o) => (
          <li key={o.id} className="rounded-lg border border-zinc-200 p-3 text-sm">
            <div className="flex justify-between text-xs text-zinc-500">
              <span className="font-mono">{o.id}</span>
              <span>{when(o.createdAt)}</span>
            </div>
            <p className="mt-1 font-medium">
              {o.sampleName} <span className="font-normal text-zinc-500">({o.color}/{o.size}) × {o.qty}</span>
            </p>
            <p className="mt-1">
              {o.name} · <a href={`tel:${o.phone}`} className="text-navy">{o.phone}</a>
            </p>
            {o.memo && <p className="mt-1 whitespace-pre-wrap text-zinc-600">{o.memo}</p>}
            <p className="mt-1 flex justify-between text-xs text-zinc-500">
              <span>{sourceLabel(o.source)}</span>
              <span className="font-semibold text-navy">{won(o.qty * o.salePrice)}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
