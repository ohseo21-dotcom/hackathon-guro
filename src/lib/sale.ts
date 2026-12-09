import { nulookConfig } from "@/nulook.config";
import type { SampleItem } from "./excel/types";

export const LOW_LEFT = 3; // 남은 수량이 이 값 이하면 "단 N개 남음" 강조

export type SaleSort = "recommended" | "priceAsc" | "priceDesc" | "discountDesc";

export const SALE_SORT_LABEL: Record<SaleSort, string> = {
  recommended: "추천순",
  priceAsc: "낮은 가격순",
  priceDesc: "높은 가격순",
  discountDesc: "할인율 높은순",
};

export const isSoldOut = (s: SampleItem) => s.status === "품절" || s.qty <= 0;

/** 카테고리 탭: 설정의 순서대로, 엑셀에만 있는 카테고리는 뒤에 붙입니다. */
export function saleCategories(items: SampleItem[]): string[] {
  const present = new Set(items.map((s) => s.category).filter(Boolean));
  const ordered: string[] = nulookConfig.sale.categoryOrder.filter((c) => present.has(c));
  for (const c of present) if (!ordered.includes(c)) ordered.push(c);
  return ordered;
}

/** 최대 할인율(%) — 품절 제외 */
export function maxDiscountPercent(items: SampleItem[]): number {
  const rates = items.filter((s) => !isSoldOut(s)).map((s) => s.discountRate);
  return rates.length ? Math.round(Math.max(...rates) * 100) : 0;
}

/** 정렬. 품절 상품은 항상 맨 뒤로 보냅니다. */
export function sortSamples(items: SampleItem[], sort: SaleSort): SampleItem[] {
  const compare: Record<SaleSort, (a: SampleItem, b: SampleItem) => number> = {
    recommended: () => 0,
    priceAsc: (a, b) => a.salePrice - b.salePrice,
    priceDesc: (a, b) => b.salePrice - a.salePrice,
    discountDesc: (a, b) => b.discountRate - a.discountRate || a.salePrice - b.salePrice,
  };
  return [...items].sort(
    (a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)) || compare[sort](a, b),
  );
}

/** 행거에 걸 상품: 판매 중인 상품 중 카테고리가 겹치지 않게 최대 n개 */
export function rackPicks(items: SampleItem[], n: number): SampleItem[] {
  const available = items.filter((s) => !isSoldOut(s) && s.imageUrl);
  const picks: SampleItem[] = [];
  const used = new Set<string>();
  for (const s of available) {
    if (picks.length >= n) break;
    if (!used.has(s.category)) {
      picks.push(s);
      used.add(s.category);
    }
  }
  for (const s of available) {
    if (picks.length >= n) break;
    if (!picks.includes(s)) picks.push(s);
  }
  return picks;
}
