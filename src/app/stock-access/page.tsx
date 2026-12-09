import type { Metadata } from "next";
import { NoAccess } from "../stock/StockView";

export const metadata: Metadata = {
  title: "재고 카탈로그 | NULOOK",
  robots: { index: false, follow: false },
};

/** 바이어 링크가 없거나 차단된 사람이 /stock 에 들어왔을 때 */
export default function StockAccessPage() {
  return <NoAccess />;
}
