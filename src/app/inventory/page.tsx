import type { Metadata } from "next";
import { InventoryView } from "./InventoryView";

export const metadata: Metadata = { title: "재고 현황 | NULOOK" };

/** 재고 현황 (회사 내부용) — inventory.xlsx를 실시간으로 보여줍니다. */
export default function InventoryPage() {
  return <InventoryView />;
}
