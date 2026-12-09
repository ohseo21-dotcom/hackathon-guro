"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { num } from "@/lib/format";
import { colorLabel, groupStyles, SIZES, swatchOf, type StyleGroup } from "@/lib/stock-catalog";
import { NoAccess } from "../StockView";

const ALL = "";

const stampOf = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/**
 * 라인시트 — 재고 카탈로그를 A4 문서 모양으로 펼친 화면.
 * "PDF로 저장"은 브라우저 인쇄 창을 열어 줍니다 (대상: PDF로 저장).
 */
export function LineSheetView() {
  const { inventory, role } = useExcelLive();
  const [category, setCategory] = useState(ALL);
  const items = useMemo(() => inventory?.data?.items ?? [], [inventory]);
  const categories = useMemo(() => [...new Set(items.map((i) => i.category))].filter(Boolean), [items]);
  const styles = useMemo(
    () =>
      groupStyles(items.filter((i) => !category || i.category === category)).sort(
        (a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || b.totalQty - a.totalQty,
      ),
    [items, category, categories],
  );
  const byCategory = useMemo(() => {
    const map = new Map<string, StyleGroup[]>();
    for (const s of styles) map.set(s.category, [...(map.get(s.category) ?? []), s]);
    return [...map.entries()];
  }, [styles]);
  const total = styles.reduce((sum, s) => sum + s.totalQty, 0);

  if (role === "guest") return <NoAccess />;

  const excelHref = `/api/stock/export${category ? `?category=${encodeURIComponent(category)}` : ""}`;

  return (
    <main className="flex-1 bg-zinc-100 print:bg-white">
      {/* 도구 막대 (인쇄할 때는 숨김) */}
      <div className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-3">
          <Link href="/stock" className="text-sm text-zinc-600 hover:text-navy">
            ← 재고 카탈로그
          </Link>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="카테고리"
            className="ml-auto h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm"
          >
            <option value={ALL}>전체 카테고리</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <a
            href={excelHref}
            className="inline-flex h-9 items-center rounded-md border border-zinc-300 bg-white px-3 text-sm font-medium hover:border-zinc-900"
          >
            엑셀 받기
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!styles.length}
            className="h-9 rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-40"
          >
            PDF로 저장 · 인쇄
          </button>
        </div>
        <p className="mx-auto max-w-4xl px-4 pb-2 text-xs text-zinc-500">
          PDF로 저장: 인쇄 창에서 대상(프린터)을 <b>PDF로 저장</b>으로 고르세요. 배경 그래픽을 켜면 사진 배경도 함께 나옵니다.
        </p>
      </div>

      {!inventory ? (
        <p className="py-20 text-center text-zinc-500">재고를 불러오는 중…</p>
      ) : !inventory.data ? (
        <p className="py-20 text-center text-zinc-500">재고 정보를 잠시 불러올 수 없습니다.</p>
      ) : (
        <article className="mx-auto my-6 max-w-4xl bg-white p-6 shadow-sm sm:p-10 print:m-0 print:max-w-none print:p-0 print:shadow-none">
          <header className="flex items-end justify-between border-b-2 border-zinc-900 pb-3">
            <div>
              <p className="text-[10px] tracking-[0.35em] text-zinc-500">LINE SHEET</p>
              <h1 className="text-2xl font-extrabold tracking-tight">NULOOK{category && <span className="font-medium text-zinc-500"> · {category}</span>}</h1>
            </div>
            <div className="text-right text-xs text-zinc-600">
              <p>재고 기준 {stampOf(inventory.data.readAt)}</p>
              <p>
                {styles.length}개 상품 · {num(total)}장 · 수량은 바뀔 수 있습니다
              </p>
            </div>
          </header>

          {byCategory.length === 0 && <p className="py-16 text-center text-zinc-500">보여 줄 상품이 없습니다.</p>}

          {byCategory.map(([cat, list]) => (
            <section key={cat} className="mt-6">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-zinc-700">
                {cat} <span className="font-normal text-zinc-400">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.map((s) => (
                  <StyleBlock key={s.id} style={s} />
                ))}
              </div>
            </section>
          ))}
        </article>
      )}
    </main>
  );
}

function StyleBlock({ style }: { style: StyleGroup }) {
  return (
    <div className="flex break-inside-avoid gap-4 border-b border-zinc-200 pb-3">
      <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded bg-paper">
        {style.cover.imageUrl && (
          <Image src={style.cover.imageUrl} alt={style.name} fill unoptimized sizes="96px" className="object-contain p-1.5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="font-semibold">
            {style.name} <span className="font-mono text-xs font-normal text-zinc-500">{style.id}</span>
          </p>
          <p className="text-xs text-zinc-600">
            {style.material && `${style.material} · `}
            {style.moq !== null && `MOQ 컬러별 ${num(style.moq)}장 · `}합계 <b className="text-zinc-900">{num(style.totalQty)}</b>장
          </p>
        </div>
        {style.description && <p className="mt-0.5 text-xs whitespace-pre-line text-zinc-600">{style.description}</p>}
        <table className="mt-1.5 w-full table-fixed text-xs tabular-nums">
          <thead className="text-zinc-500">
            <tr className="border-b border-zinc-200">
              <th className="py-1 text-left font-medium">컬러</th>
              <th className="w-24 py-1 text-left font-medium">품번</th>
              {style.isFreeSize ? (
                <th className="w-44 py-1 text-right font-medium">FREE</th>
              ) : (
                SIZES.map((s) => (
                  <th key={s} className="w-11 py-1 text-right font-medium">
                    {s}
                  </th>
                ))
              )}
              <th className="w-14 py-1 text-right font-medium">합계</th>
            </tr>
          </thead>
          <tbody>
            {style.variants.map((v) => {
              const sw = swatchOf(v.color);
              const cells = style.isFreeSize ? [v.sizes.S ?? 0] : SIZES.map((s) => v.sizes[s] ?? 0);
              return (
                <tr key={v.code} className="border-b border-zinc-100 last:border-0">
                  <td className="py-1">
                    <span className="inline-flex items-center gap-1.5">
                      {sw && <span className="h-2.5 w-2.5 rounded-full border border-zinc-300" style={{ background: sw }} />}
                      {colorLabel(v.color)}
                    </span>
                    {style.moq === null && v.moq !== null && <span className="ml-1.5 text-[10px] text-zinc-500">MOQ {num(v.moq)}</span>}
                    {v.incomingDate && <span className="ml-1.5 text-[10px] font-medium text-navy">입고 예정 {v.incomingDate}</span>}
                  </td>
                  <td className="py-1 font-mono text-[11px] text-zinc-500">{v.code}</td>
                  {cells.map((q, i) => (
                    <td key={i} className={`py-1 text-right ${q <= 0 ? "text-zinc-300" : ""}`}>
                      {q <= 0 ? "품절" : num(q)}
                    </td>
                  ))}
                  <td className="py-1 text-right font-semibold">{num(v.totalQty)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
