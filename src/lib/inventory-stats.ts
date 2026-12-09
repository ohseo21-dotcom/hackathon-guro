import type { InventoryItem } from "./excel/types";

export const LOW_STOCK = 30; // 사이즈별 수량이 이 값 이하면 주황색

/** 재고 요약: 총 품목 수, 총 재고 수량, 총 재고금액, 품절 품목 수(합계수량 0) */
export function inventorySummary(items: InventoryItem[]) {
  return {
    itemCount: items.length,
    totalQty: items.reduce((sum, it) => sum + it.totalQty, 0),
    totalValue: items.reduce((sum, it) => sum + (it.stockValue ?? 0), 0),
    soldOutCount: items.filter((it) => it.totalQty <= 0).length,
  };
}

/** 사이즈별 수량 색: 0 빨강, 30 이하 주황 */
export function qtyTone(qty: number | null): "none" | "out" | "low" | "ok" {
  if (qty === null) return "none";
  if (qty <= 0) return "out";
  if (qty <= LOW_STOCK) return "low";
  return "ok";
}
