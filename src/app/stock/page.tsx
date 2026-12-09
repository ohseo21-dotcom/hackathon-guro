import type { Metadata } from "next";
import { StockView } from "./StockView";

export const metadata: Metadata = {
  title: "재고 카탈로그 | NULOOK",
  robots: { index: false, follow: false },
};

/** 바이어용 재고 카탈로그 — 관리자 또는 바이어 링크로 들어온 사람만 (proxy.ts) */
export default function StockPage() {
  return <StockView />;
}
