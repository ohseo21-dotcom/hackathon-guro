"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { ExcelProblem } from "@/components/live/ExcelProblem";
import { LiveStatus } from "@/components/live/LiveStatus";
import { Modal } from "@/components/Modal";
import type { InventoryItem, SizeKey } from "@/lib/excel/types";
import { clock, num, won } from "@/lib/format";
import { inventorySummary, LOW_STOCK, qtyTone } from "@/lib/inventory-stats";
import { BuyerLinksPanel } from "./BuyerLinksPanel";
import { BuyerOrdersPanel } from "./BuyerOrdersPanel";
import { OrdersPanel } from "./OrdersPanel";

const SIZES: SizeKey[] = ["S", "M", "L", "XL"];

type SortKey =
  | "code"
  | "name"
  | "category"
  | "color"
  | SizeKey
  | "totalQty"
  | "unitPrice"
  | "stockValue"
  | "location";

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "code", label: "품번" },
  { key: "name", label: "품명" },
  { key: "category", label: "카테고리" },
  { key: "color", label: "색상" },
  ...SIZES.map((s) => ({ key: s, label: s, numeric: true })),
  { key: "totalQty", label: "합계수량", numeric: true },
  { key: "unitPrice", label: "단가", numeric: true },
  { key: "stockValue", label: "재고금액", numeric: true },
  { key: "location", label: "보관위치" },
];

function sortValue(it: InventoryItem, key: SortKey): string | number | null {
  if (key === "S" || key === "M" || key === "L" || key === "XL") return it.sizes[key];
  return it[key];
}

const TONE_CLASS = {
  none: "text-zinc-300",
  out: "font-bold text-red-600 bg-red-50",
  low: "font-semibold text-orange-600 bg-orange-50",
  ok: "",
} as const;

function Thumb({ item, size, onOpen }: { item: InventoryItem; size: number; onOpen: () => void }) {
  if (!item.imageUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded bg-zinc-100 text-[10px] text-zinc-400"
      >
        사진 없음
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      className="shrink-0 overflow-hidden rounded border border-zinc-200 hover:ring-2 hover:ring-navy"
      aria-label={`${item.name} ${item.color} 사진 크게 보기`}
    >
      {/* 사진이 작고(200px) 실행 중에 추가될 수 있어 이미지 최적화 없이 그대로 씁니다. */}
      <Image src={item.imageUrl} alt="" width={size} height={size} unoptimized />
    </button>
  );
}

export function InventoryView() {
  const { inventory, isHighlighted, buyerOrdersVersion } = useExcelLive();
  const items = useMemo(() => inventory?.data?.items ?? [], [inventory]);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const [preview, setPreview] = useState<InventoryItem | null>(null);
  const [tab, setTab] = useState<"stock" | "orders" | "buyerOrders" | "buyers">("stock");
  const [orderCount, setOrderCount] = useState<number | null>(null);
  const [buyerOrderCount, setBuyerOrderCount] = useState<number | null>(null);

  // 바이어 오더 탭에 '새 요청' 개수를 보여 주려고, 탭을 열지 않아도 개수만 받아 둡니다.
  useEffect(() => {
    let alive = true;
    fetch("/api/buyer-orders", { cache: "no-store" })
      .then((r) => r.json())
      .then((b) => {
        if (alive && b.ok) setBuyerOrderCount(b.orders.filter((o: { status: string }) => o.status === "new").length);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [buyerOrdersVersion]);

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))].filter(Boolean), [items]);
  const locations = useMemo(
    () => [...new Set(items.map((i) => i.location))].filter(Boolean).sort((a, b) => a.localeCompare(b, "ko")),
    [items],
  );
  const summary = useMemo(() => inventorySummary(items), [items]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter(
      (it) =>
        (!q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q)) &&
        (!category || it.category === category) &&
        (!location || it.location === location),
    );
    if (!sort) return filtered;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      // 빈 값(FREE 사이즈의 M/L/XL 등)은 항상 맨 뒤로
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * sign;
      return String(va).localeCompare(String(vb), "ko", { numeric: true }) * sign;
    });
  }, [items, query, category, location, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  const filtersActive = query || category || location;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-navy">재고 현황</h1>
          <p className="mt-1 text-sm text-zinc-500">
            회사 내부용 · inventory.xlsx 기준
            {inventory?.data && ` · ${clock(inventory.data.readAt)} 읽음`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <LiveStatus />
          <Link href="/stock" className="text-sm font-medium text-navy hover:underline">
            바이어용 카탈로그 보기 →
          </Link>
        </div>
      </div>

      {/* 탭: 재고 목록 / 구매 문의 목록 / 바이어 오더 / 바이어 링크 */}
      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-zinc-200 [scrollbar-width:none]" role="tablist">
        {(
          [
            ["stock", "재고 목록"],
            ["orders", `구매 문의 목록${orderCount !== null ? ` (${orderCount})` : ""}`],
            ["buyerOrders", `바이어 오더${buyerOrderCount ? ` (새 ${buyerOrderCount})` : ""}`],
            ["buyers", "바이어 링크"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
              tab === key ? "border-navy text-navy" : "border-transparent text-zinc-500 hover:text-navy"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "buyers" ? (
        <BuyerLinksPanel />
      ) : tab === "buyerOrders" ? (
        <BuyerOrdersPanel onCount={setBuyerOrderCount} />
      ) : tab === "orders" ? (
        <OrdersPanel onCount={setOrderCount} />
      ) : !inventory ? (
        <p className="mt-10 text-center text-zinc-500">재고 데이터를 불러오는 중…</p>
      ) : !inventory.data ? (
        <div className="mt-8">
          <ExcelProblem snapshot={inventory} />
        </div>
      ) : (
        <>
          {/* 요약 카드 */}
          <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="재고 요약">
            <SummaryCard label="총 품목 수" value={`${num(summary.itemCount)}개`} />
            <SummaryCard label="총 재고 수량" value={`${num(summary.totalQty)}장`} />
            <SummaryCard label="총 재고금액" value={won(summary.totalValue)} />
            <SummaryCard
              label="품절 품목 수"
              value={`${num(summary.soldOutCount)}개`}
              alert={summary.soldOutCount > 0}
              hint="합계수량 0"
            />
          </section>

          {/* 검색·필터 */}
          <section className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center" aria-label="검색 및 필터">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="품번·품명 검색"
              className="h-10 rounded-md border border-zinc-300 px-3 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/20 sm:w-60"
            />
            <div className="flex gap-2">
              <Select value={category} onChange={setCategory} label="카테고리" options={categories} />
              <Select value={location} onChange={setLocation} label="보관위치" options={locations} />
            </div>
            {/* 모바일 정렬 (표 머리글이 없어서 따로 둡니다) */}
            <select
              aria-label="정렬"
              className="h-10 rounded-md border border-zinc-300 bg-white px-2 text-sm md:hidden"
              value={sort ? `${sort.key}:${sort.dir}` : ""}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(":");
                setSort(key ? { key: key as SortKey, dir: dir as "asc" | "desc" } : null);
              }}
            >
              <option value="">정렬: 엑셀 순서</option>
              <option value="totalQty:asc">합계수량 적은 순</option>
              <option value="totalQty:desc">합계수량 많은 순</option>
              <option value="stockValue:desc">재고금액 높은 순</option>
              <option value="code:asc">품번 순</option>
              <option value="name:asc">품명 순</option>
            </select>
            {filtersActive && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("");
                  setLocation("");
                }}
                className="h-10 rounded-md px-3 text-sm text-navy hover:bg-navy-light"
              >
                초기화
              </button>
            )}
            <span className="text-sm text-zinc-500 sm:ml-auto">
              {filtersActive ? `${items.length}개 중 ${rows.length}개` : `${rows.length}개`}
            </span>
          </section>

          <p className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-500">
            <span><span className="rounded bg-orange-50 px-1.5 font-semibold text-orange-600">주황</span> 사이즈별 {LOW_STOCK}개 이하</span>
            <span><span className="rounded bg-red-50 px-1.5 font-bold text-red-600">빨강</span> 0개</span>
            <span>- FREE 사이즈(S 칸에 수량)</span>
            <span className="hidden md:inline">· 열 제목을 누르면 정렬</span>
          </p>

          {rows.length === 0 ? (
            <p className="mt-10 text-center text-zinc-500">조건에 맞는 품목이 없습니다.</p>
          ) : (
            <>
              {/* PC: 표 */}
              <div className="mt-3 hidden overflow-x-auto rounded-lg border border-zinc-200 md:block">
                <table className="w-full text-sm">
                  <thead className="bg-navy text-left text-white">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">사진</th>
                      {COLUMNS.map((c) => {
                        const active = sort?.key === c.key;
                        return (
                          <th
                            key={c.key}
                            aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}
                            className={`font-medium whitespace-nowrap ${c.numeric ? "text-right" : ""}`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleSort(c.key)}
                              className={`w-full px-3 py-2.5 hover:bg-navy-dark ${c.numeric ? "text-right" : "text-left"}`}
                            >
                              {c.label}
                              <span className={`ml-1 text-xs ${active ? "opacity-100" : "opacity-30"}`}>
                                {active ? (sort!.dir === "asc" ? "▲" : "▼") : "↕"}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((it) => (
                      <tr
                        key={it.code}
                        className={`border-t border-zinc-100 transition-colors duration-700 ${
                          isHighlighted("inventory", it.code) ? "bg-yellow-200" : "hover:bg-zinc-50"
                        }`}
                      >
                        <td className="px-3 py-1.5">
                          <Thumb item={it} size={44} onOpen={() => setPreview(it)} />
                        </td>
                        <td className="px-3 py-1.5 font-mono text-xs whitespace-nowrap">{it.code}</td>
                        <td className="px-3 py-1.5">{it.name}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{it.category}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{it.color}</td>
                        {SIZES.map((s) => (
                          <td key={s} className="px-1 py-1.5 text-right">
                            <span className={`inline-block min-w-10 rounded px-2 py-0.5 ${TONE_CLASS[qtyTone(it.sizes[s])]}`}>
                              {it.sizes[s] === null ? "-" : num(it.sizes[s])}
                            </span>
                          </td>
                        ))}
                        <td className="px-3 py-1.5 text-right font-semibold">{num(it.totalQty)}</td>
                        <td className="px-3 py-1.5 text-right whitespace-nowrap">{won(it.unitPrice)}</td>
                        <td className="px-3 py-1.5 text-right whitespace-nowrap">{won(it.stockValue)}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{it.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 모바일: 카드 */}
              <ul className="mt-3 space-y-2 md:hidden">
                {rows.map((it) => (
                  <li
                    key={it.code}
                    className={`rounded-lg border border-zinc-200 p-3 transition-colors duration-700 ${
                      isHighlighted("inventory", it.code) ? "bg-yellow-200" : ""
                    }`}
                  >
                    <div className="flex gap-3">
                      <Thumb item={it} size={64} onOpen={() => setPreview(it)} />
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-xs text-zinc-500">{it.code} · {it.location}</p>
                        <p className="truncate font-medium">{it.name}</p>
                        <p className="text-sm text-zinc-600">{it.category} · {it.color}</p>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">
                      {SIZES.map((s) => (
                        <div key={s} className={`rounded py-1 ${TONE_CLASS[qtyTone(it.sizes[s])] || "bg-zinc-50"}`}>
                          <div className="text-[10px] text-zinc-400">{s}</div>
                          {it.sizes[s] === null ? "-" : num(it.sizes[s])}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex justify-between text-sm">
                      <span>합계 <strong>{num(it.totalQty)}</strong>장 · 단가 {won(it.unitPrice)}</span>
                      <span className="font-semibold text-navy">{won(it.stockValue)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {/* 사진 크게 보기 */}
      <Modal open={preview !== null} onClose={() => setPreview(null)} title="사진 크게 보기">
        {preview?.imageUrl && (
          <figure>
            <Image
              src={preview.imageUrl}
              alt={`${preview.name} ${preview.color}`}
              width={512}
              height={512}
              unoptimized
              loading="eager"
              className="aspect-square w-full bg-zinc-50 object-contain"
            />
            <figcaption className="border-t border-zinc-100 px-4 py-3">
              <p className="font-mono text-xs text-zinc-500">{preview.code}</p>
              <p className="font-semibold">{preview.name} · {preview.color}</p>
              <p className="text-sm text-zinc-600">
                {preview.material} · 합계 {num(preview.totalQty)}장 · {preview.location}
              </p>
            </figcaption>
          </figure>
        )}
      </Modal>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  alert,
  hint,
}: {
  label: string;
  value: string;
  alert?: boolean;
  hint?: string;
}) {
  return (
    <div className={`rounded-lg border p-4 ${alert ? "border-red-200 bg-red-50" : "border-zinc-200 bg-white"}`}>
      <p className="text-xs text-zinc-500">
        {label}
        {hint && <span className="ml-1 text-zinc-400">({hint})</span>}
      </p>
      <p className={`mt-1 text-lg font-bold sm:text-xl ${alert ? "text-red-600" : "text-navy"}`}>{value}</p>
    </div>
  );
}

function Select({
  value,
  onChange,
  label,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  options: string[];
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 flex-1 rounded-md border border-zinc-300 bg-white px-2 text-sm sm:flex-none"
    >
      <option value="">{label}: 전체</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
