import type { Metadata } from "next";
import { SaleView } from "./SaleView";

export const metadata: Metadata = {
  title: "샘플 세일 | NULOOK",
  description: "NULOOK 샘플 세일 — 중국 사무실 샘플 최대 70% OFF",
};

/** 온라인 샘플세일 (고객용) — sample_sale.xlsx를 실시간으로 보여줍니다. */
export default function SalePage() {
  return <SaleView />;
}
