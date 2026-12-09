"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { DataTag } from "@/components/data/DataTag";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { ExcelProblem } from "@/components/live/ExcelProblem";
import { Countdown } from "@/components/shop/Countdown";
import { Rack } from "@/components/shop/Rack";
import type { SampleItem } from "@/lib/excel/types";
import { num, won } from "@/lib/format";
import { inventorySummary } from "@/lib/inventory-stats";
import { isSoldOut, maxDiscountPercent, rackPicks, saleCategories } from "@/lib/sale";
import { simulate } from "@/lib/simulation";
import { useNow } from "@/lib/useNow";
import { useRealStats } from "@/lib/useRealStats";
import { nulookConfig } from "@/nulook.config";
import { ProductCard } from "./sale/ProductCard";

const NEW_IN_COUNT = 4;

/** 홈: 샘플세일 배너 · 대표 상품 · 카테고리 · 신상 샘플 · (관리자) 재고/인사이트 요약 */
export function HomeView() {
  const { samples, inventory, isHighlighted, isAdmin } = useExcelLive();
  const router = useRouter();
  const items = useMemo(() => samples?.data?.items ?? [], [samples]);

  const maxPercent = maxDiscountPercent(items) || 70;
  const rack = useMemo(() => rackPicks(items, 8), [items]);
  // 대표 상품: 판매 중이고 사진이 있는 상품 중 할인율이 가장 큰 것
  const featured = useMemo(
    () =>
      items
        .filter((s) => !isSoldOut(s) && s.imageUrl)
        .sort((a, b) => b.discountRate - a.discountRate || b.listPrice - a.listPrice)[0],
    [items],
  );
  const categories = useMemo(() => {
    return saleCategories(items).map((name) => {
      const inCat = items.filter((s) => s.category === name);
      const cover = inCat.find((s) => !isSoldOut(s) && s.imageUrl) ?? inCat.find((s) => s.imageUrl);
      return { name, count: inCat.filter((s) => !isSoldOut(s)).length, cover };
    });
  }, [items]);
  // 새로 들어온 샘플: 등록일이 최근인 판매 중 상품
  const newIn = useMemo(
    () =>
      items
        .filter((s) => !isSoldOut(s))
        .sort((a, b) => (b.registeredAt ?? "").localeCompare(a.registeredAt ?? ""))
        .slice(0, NEW_IN_COUNT),
    [items],
  );
  const open = (s: SampleItem) => router.push(`/sale?item=${encodeURIComponent(s.id)}`);

  return (
    <main className="flex-1">
      {/* 샘플세일 띠 배너 */}
      <Link
        href="/sale"
        className="block bg-brick px-4 py-2.5 text-center text-xs font-medium tracking-wide text-white hover:bg-brick/90 sm:text-sm"
      >
        SAMPLE SALE · 최대 {maxPercent}% OFF
        <span className="ml-2 whitespace-nowrap underline underline-offset-4">지금 보러가기 →</span>
      </Link>

      {/* 첫 화면: 문구 + 대표 상품 */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-10 pb-12 md:grid-cols-2 md:gap-12 md:pt-16 md:pb-20">
        <div>
          <p className="text-[11px] tracking-[0.35em] text-zinc-500 sm:text-xs">NULOOK KOREA · DAILY WEAR</p>
          <h1 className="mt-4 text-5xl leading-[0.95] font-extrabold tracking-tight text-zinc-900 sm:text-7xl">
            EVERYDAY
            <br />
            WEAR<span className="text-brick">.</span>
          </h1>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/sale"
              className="inline-flex h-11 items-center rounded-full bg-zinc-900 px-7 text-sm font-medium tracking-wide text-white transition-colors hover:bg-zinc-700"
            >
              샘플세일 보러가기
            </Link>
            <a
              href="#new-in"
              className="inline-flex h-11 items-center rounded-full border border-zinc-900 px-7 text-sm font-medium tracking-wide text-zinc-900 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              새로 들어온 샘플
            </a>
          </div>
        </div>

        <Featured item={featured} onOpen={open} />
      </section>

      {/* 샘플세일 배너: 행거 + 카운트다운 */}
      <section className="bg-paper pt-8 pb-12 sm:pt-10" aria-labelledby="home-sale-title">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <p className="text-[11px] tracking-[0.35em] text-zinc-500 sm:text-xs">ONLINE SAMPLE SALE</p>
          <h2 id="home-sale-title" className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">
            샘플 세일 <span className="text-brick">최대 {maxPercent}% OFF</span>
          </h2>
        </div>
        <div className="mt-6">{rack.length > 0 ? <Rack items={rack.map((s) => ({ key: s.id, imageUrl: s.imageUrl!, label: `${s.name} ${s.color} 보기`, onClick: () => open(s) }))} /> : null}</div>
        <div className="mt-8 flex flex-col items-center gap-6 px-4">
          <Countdown endsAt={nulookConfig.sale.endsAt} />
          <Link
            href="/sale"
            className="inline-flex h-11 items-center rounded-full border border-zinc-900 px-7 text-sm font-medium tracking-wide text-zinc-900 transition-colors hover:bg-zinc-900 hover:text-white"
          >
            전체 샘플 보기
          </Link>
        </div>
      </section>

      {samples && !samples.data ? (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <SamplesUnavailable snapshot={samples} admin={!!isAdmin} />
        </section>
      ) : (
        <>
          {/* 카테고리 */}
          {categories.length > 0 && (
            <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="home-cat-title">
              <SectionHead eyebrow="SHOP BY CATEGORY" title="카테고리" id="home-cat-title" />
              <ul className="-mx-4 mt-5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:px-0 lg:grid-cols-8">
                {categories.map((c) => (
                  <li key={c.name} className="w-28 shrink-0 snap-start md:w-auto">
                    <Link href={`/sale?category=${encodeURIComponent(c.name)}#products`} className="group block">
                      <div className="relative aspect-square overflow-hidden rounded-lg bg-paper">
                        {c.cover?.imageUrl && (
                          <Image
                            src={c.cover.imageUrl}
                            alt=""
                            width={160}
                            height={160}
                            unoptimized
                            className="absolute inset-0 m-auto h-[80%] w-[80%] object-contain transition-transform duration-500 group-hover:scale-105"
                          />
                        )}
                      </div>
                      <p className="mt-2 text-sm font-medium">
                        {c.name} <span className="text-xs font-normal text-zinc-400">{c.count}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 새로 들어온 샘플 */}
          {newIn.length > 0 && (
            <section id="new-in" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-14" aria-labelledby="home-new-title">
              <SectionHead eyebrow="NEW IN" title="새로 들어온 샘플" id="home-new-title" more={{ href: "/sale", label: "전체 보기" }} />
              <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-4 lg:gap-x-5">
                {newIn.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    highlighted={isHighlighted("samples", item.id)}
                    onOpen={() => open(item)}
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* 요약: 재고 · 광고 인사이트 (회사 내부 정보라 관리자에게만) */}
      {isAdmin && (
        <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="home-now-title">
          <SectionHead eyebrow="NULOOK NOW" title="지금 누룩은" id="home-now-title" />
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <InventoryCard snapshot={inventory} />
            <InsightsCard />
          </div>
        </section>
      )}
      <div className="h-16" />
    </main>
  );
}

function SectionHead({
  eyebrow,
  title,
  id,
  more,
}: {
  eyebrow: string;
  title: string;
  id: string;
  more?: { href: string; label: string };
}) {
  return (
    <div className="flex items-end justify-between gap-3 border-b border-zinc-200 pb-3">
      <div>
        <p className="text-[11px] tracking-[0.3em] text-zinc-500">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
          {title}
        </h2>
      </div>
      {more && (
        <Link href={more.href} className="text-sm text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline">
          {more.label} →
        </Link>
      )}
    </div>
  );
}

/** 첫 화면 오른쪽 대표 상품 */
function Featured({ item, onOpen }: { item: SampleItem | undefined; onOpen: (s: SampleItem) => void }) {
  if (!item) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-paper md:aspect-square">
        <span className="text-3xl font-extrabold tracking-[0.3em] text-zinc-300">NULOOK</span>
      </div>
    );
  }
  const percent = Math.round(item.discountRate * 100);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-paper text-left md:aspect-square"
      aria-label={`${item.name} ${item.color} 보기`}
    >
      <Image
        src={item.imageUrl!}
        alt=""
        width={600}
        height={600}
        unoptimized
        loading="eager"
        className="absolute inset-0 m-auto h-[78%] w-[78%] object-contain transition-transform duration-700 group-hover:scale-105"
      />
      {percent > 0 && (
        <span className="absolute top-5 right-5 flex h-16 w-16 flex-col items-center justify-center rounded-full bg-brick text-white">
          <span className="text-lg leading-none font-extrabold">{percent}%</span>
          <span className="text-[9px] tracking-widest">OFF</span>
        </span>
      )}
      <span className="absolute bottom-5 left-5 text-sm">
        <span className="block text-[10px] tracking-[0.3em] text-zinc-500">PICK OF THE SALE</span>
        <span className="mt-1 block font-semibold text-zinc-900">{item.name}</span>
        <span className="block text-zinc-600">
          <span className="mr-1.5 text-xs text-zinc-400 line-through">{won(item.listPrice)}</span>
          {won(item.salePrice)}
        </span>
      </span>
    </button>
  );
}

function Stat({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div>
      <p className="text-xs text-zinc-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold tabular-nums ${alert ? "text-red-700" : "text-zinc-900"}`}>{value}</p>
    </div>
  );
}

function SummaryCard({
  eyebrow,
  title,
  href,
  linkLabel,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  href: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 p-5">
      <p className="text-[10px] tracking-[0.3em] text-zinc-400">{eyebrow}</p>
      <h3 className="mt-1 flex items-center gap-2 font-bold">{title}</h3>
      <div className="mt-4 flex-1">{children}</div>
      <Link href={href} className="mt-5 text-sm font-medium text-navy underline-offset-4 hover:underline">
        {linkLabel} →
      </Link>
    </div>
  );
}

function InventoryCard({ snapshot }: { snapshot: ReturnType<typeof useExcelLive>["inventory"] }) {
  const summary = useMemo(() => inventorySummary(snapshot?.data?.items ?? []), [snapshot]);
  return (
    <SummaryCard eyebrow="INVENTORY" title="재고 요약" href="/inventory" linkLabel="재고현황 보기">
      {!snapshot ? (
        <p className="text-sm text-zinc-500">불러오는 중…</p>
      ) : !snapshot.data ? (
        <ExcelProblem snapshot={snapshot} />
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <Stat label="총 품목 수" value={`${num(summary.itemCount)}개`} />
          <Stat label="총 재고 수량" value={`${num(summary.totalQty)}장`} />
          <Stat label="총 재고금액" value={won(summary.totalValue)} />
          <Stat label="품절 품목 수" value={`${num(summary.soldOutCount)}개`} alert={summary.soldOutCount > 0} />
        </div>
      )}
    </SummaryCard>
  );
}

function InsightsCard() {
  const now = useNow(3000);
  const sim = useMemo(() => (now === null ? null : simulate(now)), [now]);
  const real = useRealStats();
  const t = sim?.totals;
  return (
    <SummaryCard
      eyebrow="AD INSIGHTS"
      title={
        <>
          광고 인사이트 요약 <DataTag>시뮬레이션</DataTag>
        </>
      }
      href="/insights"
      linkLabel="광고 인사이트 보기"
    >
      <div className="grid grid-cols-2 gap-4">
        <Stat label="노출수" value={t ? num(Math.floor(t.impressions)) : "–"} />
        <Stat label="클릭수" value={t ? num(Math.floor(t.clicks)) : "–"} />
        <Stat label="CTR" value={t ? `${(t.ctr * 100).toFixed(2)}%` : "–"} />
        <Stat label="사이트 유입" value={t ? num(Math.floor(t.siteVisits)) : "–"} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-zinc-100 pt-3 text-sm">
        <DataTag real>실제</DataTag>
        {real && !real.enabled ? (
          <span className="text-zinc-500">배포 환경에서는 기록하지 않습니다.</span>
        ) : (
          <>
            <span>
              /sale 방문 <b className="tabular-nums">{real ? num(real.saleVisits) : "–"}</b>
            </span>
            <span>
              구매 문의 <b className="tabular-nums">{real ? num(real.inquiries) : "–"}</b>
            </span>
          </>
        )}
      </div>
    </SummaryCard>
  );
}

/** 샘플 데이터를 못 읽었을 때: 손님에게는 짧은 안내, 관리자에게는 해결 방법 */
export function SamplesUnavailable({ snapshot, admin }: { snapshot: NonNullable<ReturnType<typeof useExcelLive>["samples"]>; admin: boolean }) {
  if (admin) return <ExcelProblem snapshot={snapshot} />;
  return (
    <div className="mx-auto max-w-md rounded-lg border border-zinc-200 p-6 text-center">
      <p className="font-semibold">지금은 상품 목록을 보여드릴 수 없어요.</p>
      <p className="mt-1 text-sm text-zinc-500">잠시 후 다시 방문해 주세요.</p>
    </div>
  );
}
