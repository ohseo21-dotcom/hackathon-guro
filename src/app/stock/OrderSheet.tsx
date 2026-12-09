"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import type { InventoryItem } from "@/lib/excel/types";
import { num } from "@/lib/format";
import { colorLabel, underMoq, type StyleGroup } from "@/lib/stock-catalog";
import { parseCartKey, stockFor, type CartSize, type OrderCartApi } from "./order-cart";

const CONTACT_KEY = "nulook:stock-order-contact";
const sizeLabel = (s: CartSize) => s;

type Line = { key: string; item: InventoryItem | null; code: string; size: CartSize; qty: number; stock: number | null };

/** 화면 아래에 떠 있는 오더 목록 요약 */
export function OrderBar({ cart, onOpen }: { cart: OrderCartApi; onOpen: () => void }) {
  if (cart.lineCount === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto flex max-w-xl items-center justify-between gap-3 rounded-full bg-zinc-900 py-2 pr-2 pl-5 text-white shadow-xl">
        <p className="text-sm">
          오더 목록 <b className="tabular-nums">{num(cart.lineCount)}</b>줄 · <b className="tabular-nums">{num(cart.totalQty)}</b>장
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="h-10 rounded-full bg-white px-5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100"
        >
          확인하고 요청하기
        </button>
      </div>
    </div>
  );
}

/** 오더 목록 확인 + 연락처 입력 + 요청 보내기 */
export function OrderSheet({
  open,
  onClose,
  cart,
  items,
  styles,
}: {
  open: boolean;
  onClose: () => void;
  cart: OrderCartApi;
  items: InventoryItem[];
  styles: StyleGroup[];
}) {
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; totalQty: number } | null>(null);

  // 지난번에 적은 회사·연락처를 채워 둡니다.
  useEffect(() => {
    if (!open) return;
    try {
      const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "{}");
      /* eslint-disable react-hooks/set-state-in-effect -- 저장된 값은 브라우저에서만 읽을 수 있음 */
      if (typeof saved.company === "string") setCompany((c) => c || saved.company);
      if (typeof saved.contact === "string") setContact((c) => c || saved.contact);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // 무시
    }
  }, [open]);

  const byCode = useMemo(() => new Map(items.map((it) => [it.code, it])), [items]);
  const styleOf = useMemo(() => {
    const m = new Map<string, StyleGroup>();
    for (const s of styles) for (const v of s.variants) m.set(v.code, s);
    return m;
  }, [styles]);

  // 상품별로 묶어서 보여줍니다.
  const groups = useMemo(() => {
    const lines: Line[] = Object.entries(cart.cart).map(([key, qty]) => {
      const { code, size } = parseCartKey(key);
      const item = byCode.get(code) ?? null;
      return { key, item, code, size, qty, stock: item ? stockFor(item, size) : null };
    });
    const map = new Map<string, { style: StyleGroup | null; lines: Line[] }>();
    for (const line of lines) {
      const style = styleOf.get(line.code) ?? null;
      const gid = style?.id ?? `?${line.code}`;
      const g = map.get(gid) ?? { style, lines: [] };
      g.lines.push(line);
      map.set(gid, g);
    }
    const order = ["S", "M", "L", "XL", "FREE"];
    for (const g of map.values())
      g.lines.sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }) || order.indexOf(a.size) - order.indexOf(b.size));
    return [...map.values()];
  }, [cart.cart, byCode, styleOf]);

  const problems = groups.flatMap((g) => g.lines).filter((l) => l.stock === null || l.qty > l.stock);
  // MOQ: 품번(컬러)마다 사이즈 합계가 최소 수량 이상이어야 합니다.
  const moqProblems = useMemo(() => {
    const perCode = new Map<string, { item: InventoryItem; qty: number }>();
    for (const l of groups.flatMap((g) => g.lines)) {
      if (!l.item) continue;
      const p = perCode.get(l.code) ?? { item: l.item, qty: 0 };
      p.qty += l.qty;
      perCode.set(l.code, p);
    }
    return [...perCode.values()].filter((p) => underMoq(p.item, p.qty));
  }, [groups]);

  const close = () => {
    setError(null);
    setDone(null);
    onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const lines = Object.entries(cart.cart).map(([key, qty]) => ({ ...parseCartKey(key), qty }));
      const res = await fetch("/api/buyer-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, contact, memo, lines }),
      });
      const body = await res.json();
      if (!body.ok) {
        setError(body.error ?? "요청을 보내지 못했습니다.");
        return;
      }
      try {
        localStorage.setItem(CONTACT_KEY, JSON.stringify({ company, contact }));
      } catch {
        // 무시
      }
      setDone(body.order);
      setMemo("");
      cart.clear();
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="오더 요청" size="lg">
      {done ? (
        <div className="p-8 text-center">
          <p className="text-[11px] tracking-[0.3em] text-zinc-500">ORDER REQUEST SENT</p>
          <h2 className="mt-2 text-2xl font-bold">오더 요청을 보냈어요</h2>
          <p className="mt-3 text-sm text-zinc-600">
            요청번호 <b className="font-mono">{done.id}</b> · 총 {num(done.totalQty)}장
          </p>
          <p className="mt-1 text-sm text-zinc-600">담당자가 재고를 확인한 뒤 적어 주신 연락처로 연락드립니다.</p>
          <button
            type="button"
            onClick={close}
            className="mt-6 inline-flex h-11 items-center rounded-full border border-zinc-900 px-7 text-sm font-medium hover:bg-zinc-900 hover:text-white"
          >
            확인
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="max-h-[85vh] overflow-y-auto p-5 sm:p-6">
          <p className="text-[11px] tracking-[0.3em] text-zinc-500">ORDER REQUEST</p>
          <h2 className="mt-1 pr-10 text-xl font-bold">오더 목록 확인</h2>
          <p className="mt-1 text-sm text-zinc-500">
            결제 없이 요청만 보냅니다. 담당자가 확인 후 연락드려요. 수량을 바꾸거나 0으로 지울 수 있습니다.
          </p>

          {groups.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">오더 목록이 비어 있어요.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {groups.map((g) => (
                <li key={g.style?.id ?? g.lines[0].code} className="rounded-lg border border-zinc-200 p-3">
                  <div className="flex items-center gap-3">
                    {g.style?.cover.imageUrl && (
                      <span className="relative h-12 w-12 shrink-0 rounded bg-paper">
                        <Image src={g.style.cover.imageUrl} alt="" fill unoptimized sizes="48px" className="object-contain p-1" />
                      </span>
                    )}
                    <p className="font-semibold">
                      {g.style?.name ?? "더 이상 없는 상품"}
                      <span className="ml-2 text-sm font-normal text-zinc-500">
                        {num(g.lines.reduce((s, l) => s + l.qty, 0))}장
                      </span>
                    </p>
                  </div>
                  <table className="mt-2 w-full text-sm">
                    <thead>
                      <tr className="text-xs text-zinc-500">
                        <th className="py-1 text-left font-medium">컬러</th>
                        <th className="py-1 text-center font-medium">사이즈</th>
                        <th className="py-1 text-right font-medium">재고</th>
                        <th className="py-1 text-right font-medium">요청 수량</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.lines.map((l) => {
                        const over = l.stock === null || l.qty > l.stock;
                        return (
                          <tr key={l.key} className="border-t border-zinc-100">
                            <td className="py-1.5">
                              {l.item ? colorLabel(l.item.color) : l.code}
                              <span className="ml-1 font-mono text-[10px] text-zinc-400">{l.code}</span>
                            </td>
                            <td className="py-1.5 text-center">{sizeLabel(l.size)}</td>
                            <td className="py-1.5 text-right text-zinc-500 tabular-nums">{l.stock === null ? "-" : num(l.stock)}</td>
                            <td className="py-1.5 text-right">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={l.stock ?? undefined}
                                value={l.qty}
                                aria-label={`${l.code} ${l.size} 요청 수량`}
                                onChange={(e) => cart.setLine(l.key, Math.min(99_999, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                                className={`h-8 w-20 rounded border px-2 text-right tabular-nums ${over ? "border-red-400 bg-red-50 text-red-700" : "border-zinc-300"}`}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </li>
              ))}
            </ul>
          )}

          {problems.length > 0 && (
            <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
              재고보다 많거나 더 이상 없는 항목이 {problems.length}개 있어요. 빨간 칸의 수량을 고쳐 주세요.
            </p>
          )}
          {moqProblems.length > 0 && (
            <div role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
              {moqProblems.map((p) => (
                <p key={p.item.code}>
                  {p.item.name} {colorLabel(p.item.color)}: 최소 {num(p.item.moq)}장부터 오더할 수 있어요. (지금 {num(p.qty)}장)
                </p>
              ))}
            </div>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-zinc-600">회사(거래처) *</span>
              <input
                required
                maxLength={40}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-zinc-300 px-3"
              />
            </label>
            <label className="block text-sm">
              <span className="text-zinc-600">연락처 (전화 또는 이메일) *</span>
              <input
                required
                maxLength={60}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-zinc-300 px-3"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="text-zinc-600">메모</span>
              <textarea
                maxLength={1000}
                rows={2}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="희망 납기, 배송지, 문의 사항 등"
                className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
              />
            </label>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm whitespace-pre-line text-red-700">
              {error}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => window.confirm("오더 목록을 모두 비울까요?") && cart.clear()}
              className="text-sm text-zinc-500 hover:text-zinc-900"
            >
              목록 비우기
            </button>
            <button
              type="submit"
              disabled={busy || cart.lineCount === 0 || problems.length > 0 || moqProblems.length > 0}
              className="h-11 rounded-full bg-zinc-900 px-7 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
            >
              {busy ? "보내는 중…" : `오더 요청 보내기 (${num(cart.totalQty)}장)`}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
