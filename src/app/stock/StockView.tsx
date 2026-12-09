"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { ExcelProblem } from "@/components/live/ExcelProblem";
import { Modal } from "@/components/Modal";
import { Rack } from "@/components/shop/Rack";
import { clock, num } from "@/lib/format";
import { LOW_STOCK, qtyTone } from "@/lib/inventory-stats";
import {
  colorLabel,
  featuredStyles,
  groupStyles,
  SIZES,
  styleAsText,
  swatchOf,
  underMoq,
  type StyleGroup,
} from "@/lib/stock-catalog";
import { nulookConfig } from "@/nulook.config";
import { cartKey, useOrderCart, type CartSize, type OrderCartApi } from "./order-cart";
import { OrderBar, OrderSheet } from "./OrderSheet";

const ALL = "전체";
type Sort = "stock" | "name";

const TONE_CLASS = {
  none: "text-zinc-300",
  out: "font-bold text-red-600 bg-red-50",
  low: "font-semibold text-orange-600 bg-orange-50",
  ok: "text-zinc-900",
} as const;

/** 바이어용 재고 카탈로그: 사진으로 상품을 고르고, 컬러×사이즈 재고를 표로 봅니다. */
export function StockView() {
  const { inventory, role, isHighlighted, mode } = useExcelLive();
  const items = useMemo(() => inventory?.data?.items ?? [], [inventory]);
  const styles = useMemo(() => groupStyles(items), [items]);
  const featured = useMemo(() => featuredStyles(styles, 8), [styles]);

  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("stock");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const cart = useOrderCart();

  // 주소로 상품 바로 열기 (/stock?style=NK-TS)
  useEffect(() => {
    const style = new URLSearchParams(window.location.search).get("style");
    if (style) setSelectedId(style); // eslint-disable-line react-hooks/set-state-in-effect -- 주소창은 브라우저에서만 읽을 수 있음
  }, []);

  const categories = useMemo(() => {
    const order: string[] = nulookConfig.sale.categoryOrder.filter((c) => styles.some((s) => s.category === c));
    for (const s of styles) if (!order.includes(s.category)) order.push(s.category);
    return order;
  }, [styles]);
  const activeCategory = categories.includes(category) ? category : ALL;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = styles.filter(
      (s) =>
        (activeCategory === ALL || s.category === activeCategory) &&
        (!q ||
          s.name.toLowerCase().includes(q) ||
          s.variants.some((v) => v.code.toLowerCase().includes(q) || colorLabel(v.color).includes(q))),
    );
    return [...filtered].sort((a, b) =>
      sort === "stock" ? b.totalQty - a.totalQty : a.name.localeCompare(b.name, "ko"),
    );
  }, [styles, activeCategory, query, sort]);

  const selected = styles.find((s) => s.id === selectedId) ?? null;
  const open = (id: string) => setSelectedId(id);

  // 바이어가 상품을 열면 관심 기록을 남깁니다. (담당자가 '바이어 링크' 탭에서 봄)
  const selectedStyleId = selected?.id ?? null;
  useEffect(() => {
    if (!selectedStyleId || role !== "buyer") return;
    fetch("/api/buyer-activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ styleId: selectedStyleId }),
      keepalive: true,
    }).catch(() => {});
  }, [selectedStyleId, role]);

  // 권한이 없어진 경우 (링크 차단 등)
  if (role === "guest") return <NoAccess />;

  return (
    <main className="flex-1">
      {/* 첫 화면: 대표 아이템 배너 */}
      <section className="bg-paper pt-8 pb-10 sm:pt-12" aria-labelledby="stock-title">
        <div className="mx-auto max-w-6xl px-4 text-center">
          <p className="text-[11px] tracking-[0.35em] text-zinc-500 sm:text-xs">NULOOK STOCK · FOR BUYERS</p>
          <h1 id="stock-title" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">
            재고 카탈로그
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-600 sm:text-base">
            지금 보유 중인 재고입니다. 상품을 누르면 컬러·사이즈별 수량을 한눈에 볼 수 있어요.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs text-zinc-600 shadow-sm">
            <span className={`h-2 w-2 rounded-full ${mode === "live" ? "bg-emerald-500" : "bg-zinc-400"}`} />
            {mode === "live" ? "실시간 재고" : "재고 기준"}
            {inventory?.data && ` · ${clock(inventory.data.readAt)}`}
          </p>
          <div className="mt-3 flex justify-center gap-4 text-sm">
            <Link href="/stock/linesheet" className="font-medium text-zinc-700 underline-offset-4 hover:underline">
              라인시트 PDF
            </Link>
            <a href="/api/stock/export" className="font-medium text-zinc-700 underline-offset-4 hover:underline">
              엑셀로 받기
            </a>
          </div>
        </div>
        <div className="mt-8">
          {featured.length > 0 ? (
            <Rack
              items={featured.map((s) => ({
                key: s.id,
                imageUrl: s.cover.imageUrl!,
                label: `${s.name} 재고 보기`,
                onClick: () => open(s.id),
              }))}
            />
          ) : (
            <div className="h-24" />
          )}
        </div>
        <p className="mt-4 text-center text-xs tracking-wide text-zinc-500">대표 아이템을 눌러 바로 재고를 확인하세요</p>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-8 pb-16" aria-label="상품 목록">
        {!inventory ? (
          <p className="py-20 text-center text-zinc-500">재고를 불러오는 중…</p>
        ) : !inventory.data ? (
          role === "admin" ? (
            <ExcelProblem snapshot={inventory} />
          ) : (
            <p className="py-20 text-center text-zinc-500">지금은 재고를 보여드릴 수 없어요. 잠시 후 다시 확인해 주세요.</p>
          )
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">
                전체 상품 <span className="text-sm font-normal text-zinc-500">{styles.length}개 스타일 · {items.length}개 컬러</span>
              </h2>
              <div className="flex w-full gap-2 sm:w-auto">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="품번·품명·컬러 검색"
                  aria-label="검색"
                  className="h-9 min-w-0 flex-1 rounded-md border border-zinc-300 px-3 text-sm sm:w-56"
                />
                <select
                  aria-label="정렬"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm"
                >
                  <option value="stock">재고 많은순</option>
                  <option value="name">이름순</option>
                </select>
              </div>
            </div>

            {/* 카테고리 탭 */}
            <div className="sticky top-0 z-20 -mx-4 mt-4 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur">
              <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]" role="tablist" aria-label="카테고리">
                {[ALL, ...categories].map((c) => {
                  const active = c === activeCategory;
                  const count = c === ALL ? styles.length : styles.filter((s) => s.category === c).length;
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
                        <span className={`ml-1 text-xs ${active ? "text-zinc-300" : "text-zinc-400"}`}>{count}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {visible.length === 0 ? (
              <p className="py-16 text-center text-sm text-zinc-500">조건에 맞는 상품이 없어요.</p>
            ) : (
              <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
                {visible.map((s, i) => (
                  <StyleCard
                    key={s.id}
                    style={s}
                    eager={i < 4}
                    highlighted={s.variants.some((v) => isHighlighted("inventory", v.code))}
                    onOpen={() => open(s.id)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <StyleDetail
        style={selected}
        onClose={() => setSelectedId(null)}
        isHighlighted={(code) => isHighlighted("inventory", code)}
        cart={cart}
        onOpenCart={() => setCartOpen(true)}
      />
      {/* 오더 목록: 아래에 떠 있는 막대 + 확인·요청 창 */}
      {cart.lineCount > 0 && <div className="h-20" />}
      {!selected && !cartOpen && <OrderBar cart={cart} onOpen={() => setCartOpen(true)} />}
      <OrderSheet open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} items={items} styles={styles} />
    </main>
  );
}

function Swatch({ color, size = 14 }: { color: string; size?: number }) {
  const hex = swatchOf(color);
  return (
    <span
      title={colorLabel(color)}
      className="inline-block shrink-0 rounded-full border border-zinc-300"
      style={{
        width: size,
        height: size,
        background: hex ?? "repeating-linear-gradient(45deg,#e4e4e7 0 3px,#fafafa 3px 6px)",
      }}
    />
  );
}

function StyleCard({
  style,
  eager,
  highlighted,
  onOpen,
}: {
  style: StyleGroup;
  eager: boolean;
  highlighted: boolean;
  onOpen: () => void;
}) {
  const soldOut = style.totalQty <= 0;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`group block w-full rounded-lg text-left transition-shadow duration-700 ${highlighted ? "ring-4 ring-yellow-300" : ""}`}
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-paper">
          {style.cover.imageUrl ? (
            <Image
              src={style.cover.imageUrl}
              alt={style.name}
              width={240}
              height={240}
              unoptimized
              loading={eager ? "eager" : "lazy"}
              className={`absolute inset-0 m-auto h-[82%] w-[82%] object-contain transition-transform duration-500 group-hover:scale-105 ${soldOut ? "opacity-40 grayscale" : ""}`}
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">사진 준비 중</span>
          )}
          <span className="absolute top-2 left-2 rounded-sm bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700">
            {style.variants.length}컬러
          </span>
          {style.hasIncoming && (
            <span className="absolute top-2 right-2 rounded-sm bg-navy px-1.5 py-0.5 text-[11px] font-medium text-white">입고 예정</span>
          )}
          {soldOut && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="border-y border-zinc-900 px-3 py-1 text-sm font-bold tracking-[0.3em]">SOLD OUT</span>
            </span>
          )}
        </div>
        <div className="mt-2.5 space-y-1 px-0.5">
          <p className="truncate text-sm font-medium text-zinc-900">{style.name}</p>
          <p className="truncate text-xs text-zinc-500">
            {style.category}
            {style.material && ` · ${style.material}`}
          </p>
          <div className="flex items-center gap-1 pt-0.5">
            {style.variants.map((v) => (
              <span key={v.code} className={v.totalQty <= 0 ? "opacity-30" : ""}>
                <Swatch color={v.color} size={12} />
              </span>
            ))}
          </div>
          <p className="flex items-baseline justify-between pt-0.5">
            <span className="text-base font-bold text-zinc-900 tabular-nums">{num(style.totalQty)}장</span>
            {style.isFreeSize ? (
              <span className="text-xs text-zinc-400">FREE</span>
            ) : style.hasGaps ? (
              <span className="text-xs font-semibold text-red-600">일부 사이즈 품절</span>
            ) : (
              <span className="text-xs text-zinc-400">S–XL</span>
            )}
          </p>
        </div>
      </button>
    </li>
  );
}

/** 상품 상세: 컬러별 사진 + 컬러×사이즈 재고표 */
function StyleDetail({
  style,
  onClose,
  isHighlighted,
  cart,
  onOpenCart,
}: {
  style: StyleGroup | null;
  onClose: () => void;
  isHighlighted: (code: string) => boolean;
  cart: OrderCartApi;
  onOpenCart: () => void;
}) {
  const [pickedCode, setPickedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** 수량 입력 중인가 + 입력값 ("품번|사이즈" → 글자) */
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [added, setAdded] = useState(false);
  const picked = style?.variants.find((v) => v.code === pickedCode) ?? style?.cover ?? null;
  const columns = style?.isFreeSize ? (["S"] as const) : SIZES;
  const sizeKeyOf = (s: (typeof SIZES)[number]): CartSize => (style?.isFreeSize ? "FREE" : s);
  const draftQty = (key: string) => Math.max(0, Math.floor(Number(draft?.[key]) || 0));
  const inCart = style ? style.variants.reduce((sum, v) => sum + columns.reduce((s2, s) => s2 + (cart.cart[cartKey(v.code, sizeKeyOf(s))] ?? 0), 0), 0) : 0;

  const close = () => {
    setPickedCode(null);
    setCopied(false);
    setDraft(null);
    setAdded(false);
    onClose();
  };

  const startOrder = () => {
    if (!style) return;
    const init: Record<string, string> = {};
    for (const v of style.variants)
      for (const s of columns) {
        const key = cartKey(v.code, sizeKeyOf(s));
        if (cart.cart[key]) init[key] = String(cart.cart[key]);
      }
    setDraft(init);
    setAdded(false);
  };

  const overStock = (v: StyleGroup["variants"][number], s: (typeof SIZES)[number]) =>
    draftQty(cartKey(v.code, sizeKeyOf(s))) > (v.sizes[s] ?? 0);
  const draftHasOver = !!style && !!draft && style.variants.some((v) => columns.some((s) => overStock(v, s)));
  const draftRowQty = (v: StyleGroup["variants"][number]) => columns.reduce((sum, s) => sum + draftQty(cartKey(v.code, sizeKeyOf(s))), 0);
  const draftMoqRows = style && draft ? style.variants.filter((v) => underMoq(v, draftRowQty(v))) : [];

  const addToCart = () => {
    if (!style || !draft) return;
    const lines: Record<string, number> = {};
    for (const [key] of Object.entries(draft)) lines[key] = draftQty(key);
    cart.replaceStyle(
      style.variants.map((v) => v.code),
      lines,
    );
    setDraft(null);
    setAdded(true);
  };
  const copy = async () => {
    if (!style) return;
    try {
      await navigator.clipboard.writeText(styleAsText(style));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 복사 권한이 없으면 무시
    }
  };

  return (
    <Modal open={!!style} onClose={close} title={style ? `${style.name} 재고` : "재고"} size="lg">
      {style && picked && (
        <div className="grid max-h-[85vh] overflow-y-auto md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* 사진 + 컬러 선택 */}
          <div className="bg-paper p-4">
            <div className="relative aspect-[3/2] md:aspect-square">
              {picked.imageUrl && (
                <Image
                  src={picked.imageUrl}
                  alt={`${style.name} ${colorLabel(picked.color)}`}
                  fill
                  unoptimized
                  sizes="(min-width: 768px) 320px, 90vw"
                  className="object-contain p-4"
                />
              )}
            </div>
            <ul className="mt-2 flex flex-wrap justify-center gap-2" aria-label="컬러 선택">
              {style.variants.map((v) => (
                <li key={v.code}>
                  <button
                    type="button"
                    onClick={() => setPickedCode(v.code)}
                    aria-pressed={v.code === picked.code}
                    title={colorLabel(v.color)}
                    className={`relative block h-14 w-14 overflow-hidden rounded-md border-2 bg-white ${v.code === picked.code ? "border-zinc-900" : "border-transparent hover:border-zinc-300"}`}
                  >
                    {v.imageUrl ? (
                      <Image src={v.imageUrl} alt={colorLabel(v.color)} fill unoptimized sizes="56px" className="object-contain p-1" />
                    ) : (
                      <span className="flex h-full items-center justify-center">
                        <Swatch color={v.color} size={20} />
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* 재고표 */}
          <div className="p-4 sm:p-5">
            <div className="pr-8">
              <p className="text-xs tracking-wide text-zinc-500">
                {style.category} · {style.variants[0].code.replace(/-\d+$/, "")}
              </p>
              <h2 className="mt-1 text-xl font-bold">{style.name}</h2>
              {style.material && <p className="mt-0.5 text-sm text-zinc-500">{style.material}</p>}
              {style.description && <p className="mt-2 text-sm whitespace-pre-line text-zinc-700">{style.description}</p>}
              {style.hasMoq && (
                <p className="mt-2 inline-block rounded bg-navy-light px-2 py-0.5 text-xs font-medium text-navy">
                  {style.moq !== null ? `MOQ 컬러별 ${num(style.moq)}장` : "MOQ 컬러마다 다름 (표 참고)"}
                </p>
              )}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">{style.name} 컬러·사이즈별 재고 수량</caption>
                <thead>
                  <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                    <th scope="col" className="py-2 pr-2 text-left font-medium">컬러</th>
                    {columns.map((s) => (
                      <th key={s} scope="col" className="px-1 py-2 text-center font-medium">
                        {style.isFreeSize ? "FREE" : s}
                      </th>
                    ))}
                    <th scope="col" className="py-2 pl-2 text-right font-medium">합계</th>
                  </tr>
                </thead>
                <tbody>
                  {style.variants.map((v) => (
                    <tr
                      key={v.code}
                      onClick={() => setPickedCode(v.code)}
                      className={`cursor-pointer border-b border-zinc-100 transition-colors duration-700 ${
                        isHighlighted(v.code) ? "bg-yellow-100" : v.code === picked.code ? "bg-zinc-50" : "hover:bg-zinc-50"
                      }`}
                    >
                      <th scope="row" className="py-2 pr-2 text-left font-normal">
                        <span className="flex items-center gap-2">
                          <Swatch color={v.color} />
                          <span>
                            <span className="block font-medium text-zinc-900">{colorLabel(v.color)}</span>
                            <span className="block font-mono text-[10px] text-zinc-400 sm:text-[11px]">{v.code}</span>
                            {style.moq === null && v.moq !== null && (
                              <span className="block text-[10px] text-navy">MOQ {num(v.moq)}</span>
                            )}
                            {v.incomingDate && (
                              <span className="block text-[10px] font-medium text-navy">
                                입고 예정 <span className="whitespace-nowrap">{v.incomingDate}</span>
                              </span>
                            )}
                          </span>
                        </span>
                      </th>
                      {columns.map((s) => {
                        const key = cartKey(v.code, sizeKeyOf(s));
                        const stock = v.sizes[s];
                        return (
                          <td key={s} className="px-1 py-2 text-center tabular-nums">
                            {draft ? (
                              // 오더 수량 입력: 칸마다 재고 수량을 위에 작게 보여줍니다.
                              <label className="flex flex-col items-center gap-0.5">
                                <span className="text-[10px] text-zinc-400">재고 {stock === null ? "-" : num(stock)}</span>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={stock ?? 0}
                                  disabled={!stock}
                                  value={draft[key] ?? ""}
                                  placeholder="0"
                                  aria-label={`${colorLabel(v.color)} ${style.isFreeSize ? "FREE" : s} 오더 수량`}
                                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
                                  className={`h-8 w-12 rounded border px-1 text-center sm:w-14 ${
                                    overStock(v, s) ? "border-red-400 bg-red-50 text-red-700" : "border-zinc-300"
                                  } disabled:bg-zinc-100`}
                                />
                              </label>
                            ) : (
                              <span className={`inline-block min-w-8 rounded px-1 py-0.5 sm:min-w-11 sm:px-1.5 ${TONE_CLASS[qtyTone(stock)]}`}>
                                {stock === null ? "-" : num(stock)}
                                {!!cart.cart[key] && (
                                  <span className="block text-[10px] font-semibold text-navy">담음 {num(cart.cart[key])}</span>
                                )}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className={`py-2 pl-2 text-right font-semibold tabular-nums ${draftMoqRows.includes(v) ? "text-red-700" : ""}`}>
                        {draft ? num(draftRowQty(v)) : num(v.totalQty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="text-sm">
                    <th scope="row" className="py-2 pr-2 text-left font-semibold">{draft ? "요청 합계" : "합계"}</th>
                    {columns.map((s) => (
                      <td key={s} className="px-1 py-2 text-center font-semibold tabular-nums">
                        {num(
                          style.variants.reduce(
                            (sum, v) => sum + (draft ? draftQty(cartKey(v.code, sizeKeyOf(s))) : (v.sizes[s] ?? 0)),
                            0,
                          ),
                        )}
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right font-bold tabular-nums">
                      {draft
                        ? num(style.variants.reduce((sum, v) => sum + columns.reduce((s2, s) => s2 + draftQty(cartKey(v.code, sizeKeyOf(s))), 0), 0))
                        : num(style.totalQty)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500">
              <span>
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-red-100 align-middle ring-1 ring-red-300" />
                0 = 품절
              </span>
              <span>
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-orange-100 align-middle ring-1 ring-orange-300" />
                {LOW_STOCK}장 이하
              </span>
              {style.updatedAt && <span>최종 수정 {style.updatedAt}</span>}
            </p>

            <div className="mt-5 rounded-lg bg-zinc-50 p-4 text-sm">
              {draft ? (
                <>
                  <p className="font-semibold">원하시는 수량을 칸에 적어 주세요</p>
                  <p className="mt-1 text-zinc-600">여러 상품을 담은 뒤 한 번에 요청할 수 있어요.</p>
                  {draftHasOver && <p className="mt-2 text-red-700">재고보다 많은 칸이 있어요. 빨간 칸을 고쳐 주세요.</p>}
                  {draftMoqRows.map((v) => (
                    <p key={v.code} className="mt-2 text-red-700">
                      {colorLabel(v.color)}: 최소 {num(v.moq)}장부터 오더할 수 있어요. (지금 {num(draftRowQty(v))}장)
                    </p>
                  ))}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={addToCart}
                      disabled={draftHasOver || draftMoqRows.length > 0}
                      className="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
                    >
                      오더 목록에 담기
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft(null)}
                      className="inline-flex h-10 items-center rounded-full px-4 text-sm text-zinc-600 hover:text-zinc-900"
                    >
                      취소
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-semibold">오더 요청</p>
                  <p className="mt-1 text-zinc-600">
                    {added
                      ? `오더 목록에 담았어요${inCart ? ` (이 상품 ${num(inCart)}장)` : ""}. 다른 상품도 담은 뒤 한 번에 요청하세요.`
                      : inCart
                        ? `이 상품 ${num(inCart)}장이 오더 목록에 있어요.`
                        : "컬러·사이즈별 수량을 적어 오더 목록에 담고, 결제 없이 요청을 보낼 수 있어요."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={startOrder}
                      disabled={style.totalQty <= 0}
                      className="inline-flex h-10 items-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-40"
                    >
                      {inCart ? "수량 고치기" : "수량 입력하기"}
                    </button>
                    {cart.lineCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          onOpenCart();
                        }}
                        className="inline-flex h-10 items-center rounded-full border border-zinc-900 px-4 text-sm font-medium hover:bg-zinc-900 hover:text-white"
                      >
                        오더 목록 보기 ({num(cart.totalQty)}장)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={copy}
                      className="inline-flex h-10 items-center rounded-full px-3 text-xs text-zinc-600 hover:text-zinc-900"
                    >
                      {copied ? "복사했어요 ✓" : "재고표 복사"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** 링크가 차단되었거나 권한이 없을 때 */
export function NoAccess() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="max-w-sm text-center">
        <p className="text-[11px] tracking-[0.35em] text-zinc-500">NULOOK STOCK</p>
        <h1 className="mt-2 text-2xl font-bold">초대받은 바이어만 볼 수 있어요</h1>
        <p className="mt-3 text-sm text-zinc-600">
          링크가 만료되었거나 사용이 중지되었을 수 있습니다. 담당자에게 새 링크를 요청해 주세요.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center rounded-full border border-zinc-900 px-7 text-sm font-medium hover:bg-zinc-900 hover:text-white"
        >
          홈으로
        </Link>
      </div>
    </main>
  );
}
