"use client";

import { useEffect, useMemo, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { ExcelProblem } from "@/components/live/ExcelProblem";
import { Countdown } from "@/components/shop/Countdown";
import { Rack } from "@/components/shop/Rack";
import type { SampleItem } from "@/lib/excel/types";
import {
  isSoldOut,
  maxDiscountPercent,
  rackPicks,
  SALE_SORT_LABEL,
  saleCategories,
  sortSamples,
  type SaleSort,
} from "@/lib/sale";
import { nulookConfig } from "@/nulook.config";
import { ProductCard } from "./ProductCard";
import { ProductDetail } from "./ProductDetail";

const ALL = "전체";

export function SaleView() {
  const { samples, isHighlighted } = useExcelLive();
  const items = useMemo(() => samples?.data?.items ?? [], [samples]);

  const [category, setCategory] = useState(ALL);
  const [sort, setSort] = useState<SaleSort>("recommended");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [saleEnded, setSaleEnded] = useState(false);

  // 홍보 게시물 등에서 들어온 경우(?utm_source=promo&post=3) 문의에 출처를 함께 남깁니다.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get("utm_source");
    const post = params.get("post");
    /* eslint-disable react-hooks/set-state-in-effect -- 주소창은 브라우저에서만 읽을 수 있음 */
    if (utm) setSource(post ? `${utm}:${post}` : utm);
    // 홈 화면 등에서 카테고리(?category=니트)나 상품(?item=CN-SMP-003)을 골라 들어온 경우
    const linkedCategory = params.get("category");
    const linkedItem = params.get("item");
    if (linkedCategory) setCategory(linkedCategory);
    if (linkedItem) setSelectedId(linkedItem);
    /* eslint-enable react-hooks/set-state-in-effect */

    // 실제 방문 기록 (광고 인사이트의 "실제" 수치). 새로고침으로 부풀지 않게 세션·유입경로별 1회만.
    const visitKey = `nulook:sale-visit:${utm ?? "direct"}:${post ?? ""}`;
    try {
      if (!sessionStorage.getItem(visitKey)) {
        sessionStorage.setItem(visitKey, "1");
        void fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source: utm, post: post ? Number(post) : null }),
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // 사생활 보호 모드 등으로 sessionStorage를 못 쓰면 기록하지 않습니다.
    }

    const end = Date.parse(nulookConfig.sale.endsAt);
    const check = () => setSaleEnded(Date.now() >= end);
    check();
    const timer = setInterval(check, 5000);
    return () => clearInterval(timer);
  }, []);

  const categories = useMemo(() => saleCategories(items), [items]);
  const countByCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of items) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [items]);
  const maxPercent = useMemo(() => maxDiscountPercent(items), [items]);
  const rack = useMemo(() => rackPicks(items, 8), [items]);
  // 주소로 받은 카테고리가 엑셀에 없으면 전체를 보여줍니다.
  const activeCategory = categories.includes(category) ? category : ALL;
  const visible = useMemo(
    () => sortSamples(activeCategory === ALL ? items : items.filter((s) => s.category === activeCategory), sort),
    [items, activeCategory, sort],
  );
  // 열려 있는 상세 창도 엑셀이 바뀌면 최신 값으로 보여줍니다.
  const selected: SampleItem | null = items.find((s) => s.id === selectedId) ?? null;
  const onSaleCount = items.filter((s) => !isSoldOut(s)).length;

  return (
    <main className="flex-1">
      {/* 첫 화면: 행거 + 세일 배너 */}
      <section className="bg-paper pt-8 pb-12 sm:pt-12 sm:pb-16" aria-labelledby="sale-title">
        <p className="text-center text-[11px] tracking-[0.35em] text-zinc-500 sm:text-xs">
          <span className="block sm:inline">NULOOK SAMPLE SALE</span>
          <span className="mx-1.5 hidden text-zinc-300 sm:inline">·</span>
          <span className="block sm:inline">CHINA OFFICE SAMPLES</span>
        </p>

        <div className="mt-6 sm:mt-8">
          {rack.length > 0 ? (
            <Rack
              items={rack.map((s) => ({
                key: s.id,
                imageUrl: s.imageUrl!,
                label: `${s.name} ${s.color} 보기`,
                onClick: () => setSelectedId(s.id),
              }))}
            />
          ) : (
            <div className="h-40" />
          )}
        </div>

        <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center px-4 text-center">
          <h1 id="sale-title" className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
            NULOOK 샘플 세일
          </h1>
          <p className="mt-3 text-lg font-semibold sm:text-2xl">
            <span className="text-zinc-500">—</span> 중국 사무실 샘플{" "}
            <span className="text-brick">최대 {maxPercent || 70}% OFF</span>
          </p>
          <p className="mt-3 text-sm text-zinc-600">
            디자인 검토용으로 한두 장씩만 만든 샘플입니다. 사이즈와 수량이 한정되어 있어요.
          </p>
          <div className="mt-6">
            <Countdown endsAt={nulookConfig.sale.endsAt} />
          </div>
          <a
            href="#products"
            className="mt-7 inline-flex h-11 items-center rounded-full border border-zinc-900 px-7 text-sm font-medium tracking-wide text-zinc-900 transition-colors hover:bg-zinc-900 hover:text-white"
          >
            샘플 보러가기
          </a>
        </div>
      </section>

      {/* 상품 목록 */}
      <section id="products" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-8 pb-16" aria-label="샘플 상품">
        {!samples ? (
          <p className="py-20 text-center text-zinc-500">상품을 불러오는 중…</p>
        ) : !samples.data ? (
          <div className="space-y-6">
            <div className="mx-auto max-w-md rounded-lg border border-zinc-200 p-6 text-center">
              <p className="font-semibold">지금은 상품 목록을 보여드릴 수 없어요.</p>
              <p className="mt-1 text-sm text-zinc-500">잠시 후 다시 방문해 주세요.</p>
            </div>
            {/* 운영자용 안내 (엑셀이 없거나 형식이 틀린 경우) */}
            <ExcelProblem snapshot={samples} />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-lg font-bold">
                전체 샘플 <span className="text-sm font-normal text-zinc-500">판매 중 {onSaleCount} / {items.length}</span>
              </h2>
              <select
                aria-label="정렬"
                value={sort}
                onChange={(e) => setSort(e.target.value as SaleSort)}
                className="h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm"
              >
                {(Object.keys(SALE_SORT_LABEL) as SaleSort[]).map((k) => (
                  <option key={k} value={k}>
                    {SALE_SORT_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>

            {/* 카테고리 탭: 엑셀에 있는 카테고리로 자동 구성 */}
            <div className="sticky top-0 z-20 -mx-4 mt-4 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur">
              <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]" role="tablist" aria-label="카테고리">
                {[ALL, ...categories].map((c) => {
                  const active = c === activeCategory;
                  return (
                    <li key={c}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setCategory(c)}
                        className={`h-9 rounded-full px-4 text-sm whitespace-nowrap transition-colors ${
                          active ? "bg-zinc-900 font-semibold text-white" : "text-zinc-600 hover:bg-zinc-100"
                        }`}
                      >
                        {c}
                        <span className={`ml-1 text-xs ${active ? "text-zinc-300" : "text-zinc-400"}`}>
                          {c === ALL ? items.length : countByCategory.get(c)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
              {visible.map((item, index) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  eager={index < 4}
                  highlighted={isHighlighted("samples", item.id)}
                  onOpen={() => setSelectedId(item.id)}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      <ProductDetail item={selected} onClose={() => setSelectedId(null)} saleEnded={saleEnded} source={source} />
    </main>
  );
}
