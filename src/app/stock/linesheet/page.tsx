import type { Metadata } from "next";
import { LineSheetView } from "./LineSheetView";

export const metadata: Metadata = {
  title: "라인시트 | NULOOK",
  robots: { index: false, follow: false },
};

/** 인쇄·PDF 저장용 라인시트 — 재고 카탈로그와 같은 권한 (proxy.ts) */
export default function LineSheetPage() {
  return <LineSheetView />;
}
