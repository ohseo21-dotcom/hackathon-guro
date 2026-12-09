"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import type { BuyerOrder } from "@/lib/buyer-orders";

type State =
  | { status: "loading" }
  | { status: "ok"; enabled: boolean; orders: BuyerOrder[] }
  | { status: "error"; message: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

const SIZE_ORDER = ["S", "M", "L", "XL", "FREE"];

/** 한 오더의 줄을 품번(상품×컬러)별로 묶어 S/M/L/XL 가로 표로 보여 줍니다. */
function groupLines(order: BuyerOrder) {
  const map = new Map<string, { code: string; styleName: string; color: string; qty: Record<string, number>; total: number }>();
  for (const l of order.lines) {
    const row = map.get(l.code) ?? { code: l.code, styleName: l.styleName, color: l.color, qty: {}, total: 0 };
    row.qty[l.size] = (row.qty[l.size] ?? 0) + l.qty;
    row.total += l.qty;
    map.set(l.code, row);
  }
  return [...map.values()];
}

function orderAsText(o: BuyerOrder) {
  const head = `[${o.id}] ${o.company || o.buyerName} / ${o.contact || "-"} / 총 ${o.totalQty}장`;
  const rows = groupLines(o).map(
    (r) =>
      `${r.code}\t${r.styleName}\t${r.color}\t` +
      SIZE_ORDER.filter((s) => r.qty[s]).map((s) => `${s} ${r.qty[s]}`).join(", "),
  );
  return [head, ...rows, o.memo ? `메모: ${o.memo}` : ""].filter(Boolean).join("\n");
}

/**
 * 바이어 오더 요청 목록 (관리자 전용) — 바이어가 /stock 에서 보낸 오더가 실시간으로 들어옵니다.
 */
export function BuyerOrdersPanel({ onCount }: { onCount?: (n: number) => void }) {
  const { buyerOrdersVersion } = useExcelLive();
  const [state, setState] = useState<State>({ status: "loading" });
  const [filter, setFilter] = useState<"new" | "all">("new");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await (await fetch("/api/buyer-orders", { cache: "no-store" })).json();
      if (!body.ok) throw new Error(body.error);
      setState({ status: "ok", enabled: body.enabled, orders: body.orders });
    } catch (e) {
      setState({ status: "error", message: (e as Error).message || "오더 목록을 불러오지 못했습니다." });
    }
  }, []);

  useEffect(() => {
    void load(); // eslint-disable-line react-hooks/set-state-in-effect -- 처음 + 새 오더가 들어올 때마다 다시 불러옵니다
  }, [load, buyerOrdersVersion]);

  const orders = useMemo(() => (state.status === "ok" ? state.orders : []), [state]);
  const newCount = orders.filter((o) => o.status === "new").length;
  useEffect(() => {
    if (state.status === "ok") onCount?.(newCount);
  }, [state.status, newCount, onCount]);

  const shown = filter === "new" ? orders.filter((o) => o.status === "new") : orders;

  const setStatus = async (o: BuyerOrder, status: "new" | "done") => {
    setBusyId(o.id);
    try {
      const res = await fetch(`/api/buyer-orders/${encodeURIComponent(o.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = await res.json();
      if (!body.ok) throw new Error(body.error);
      await load();
    } catch (e) {
      alert((e as Error).message || "상태를 바꾸지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const copy = async (o: BuyerOrder) => {
    try {
      await navigator.clipboard.writeText(orderAsText(o));
      setCopiedId(o.id);
      setTimeout(() => setCopiedId((id) => (id === o.id ? null : id)), 2000);
    } catch {
      // 복사 권한이 없으면 조용히 무시
    }
  };

  if (state.status === "loading") return <p className="mt-10 text-center text-zinc-500">바이어 오더를 불러오는 중…</p>;
  if (state.status === "error")
    return <p className="mt-8 rounded-lg bg-red-50 p-4 text-sm text-red-700">{state.message}</p>;

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-600">
          바이어가 재고 카탈로그에서 보낸 오더 요청입니다. 새 요청이 오면 바로 여기에 나타납니다.
        </p>
        <div className="flex rounded-lg border border-zinc-200 p-0.5 text-sm">
          {(
            [
              ["new", `처리 전 (${newCount})`],
              ["all", `전체 (${orders.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md px-3 py-1 ${filter === key ? "bg-navy text-white" : "text-zinc-600 hover:text-navy"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {!state.enabled && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          이 서버(Vercel)에서는 오더 요청을 저장할 수 없습니다. 회사 PC에서 실행할 때만 받을 수 있어요.
        </p>
      )}

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-zinc-500">
          {filter === "new" ? "처리할 오더 요청이 없습니다." : "아직 받은 오더 요청이 없습니다."}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {shown.map((o) => (
            <li
              key={o.id}
              className={`rounded-xl border p-4 ${o.status === "new" ? "border-navy/30 bg-white" : "border-zinc-200 bg-zinc-50"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-zinc-500">{o.id}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        o.status === "new" ? "bg-brick text-white" : "bg-zinc-200 text-zinc-600"
                      }`}
                    >
                      {o.status === "new" ? "처리 전" : "처리 완료"}
                    </span>
                    <span className="text-zinc-500">{when(o.createdAt)}</span>
                  </p>
                  <p className="mt-1 font-semibold text-navy">
                    {o.company || "(회사명 없음)"} <span className="font-normal text-zinc-600">· {o.contact || "연락처 없음"}</span>
                  </p>
                  <p className="text-xs text-zinc-500">바이어 링크: {o.buyerName}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-navy">{o.totalQty.toLocaleString()}장</p>
                  <div className="mt-1 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => copy(o)}
                      className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs hover:border-navy"
                    >
                      {copiedId === o.id ? "복사됨 ✓" : "복사"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === o.id || !state.enabled}
                      onClick={() => setStatus(o, o.status === "new" ? "done" : "new")}
                      className="rounded-md bg-navy px-2.5 py-1 text-xs text-white disabled:opacity-50"
                    >
                      {o.status === "new" ? "처리 완료로" : "처리 전으로"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead className="text-xs text-zinc-500">
                    <tr className="border-b border-zinc-200">
                      <th className="py-1.5 text-left font-medium">품번</th>
                      <th className="py-1.5 text-left font-medium">상품 / 컬러</th>
                      {SIZE_ORDER.map((s) => (
                        <th key={s} className="w-12 py-1.5 text-right font-medium">{s}</th>
                      ))}
                      <th className="w-14 py-1.5 text-right font-medium">합계</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupLines(o).map((r) => (
                      <tr key={r.code} className="border-b border-zinc-100">
                        <td className="py-1.5 pr-2 font-mono text-xs whitespace-nowrap">{r.code}</td>
                        <td className="py-1.5">
                          {r.styleName} <span className="text-zinc-500">· {r.color}</span>
                        </td>
                        {SIZE_ORDER.map((s) => (
                          <td key={s} className="py-1.5 text-right tabular-nums">{r.qty[s] ?? <span className="text-zinc-300">-</span>}</td>
                        ))}
                        <td className="py-1.5 text-right font-semibold tabular-nums">{r.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {o.memo && <p className="mt-2 rounded-lg bg-zinc-50 p-2 text-sm whitespace-pre-wrap text-zinc-700">메모: {o.memo}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
