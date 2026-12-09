import type { Metadata } from "next";
import { InsightsView } from "./InsightsView";

export const metadata: Metadata = { title: "광고 인사이트 | NULOOK" };

/** 광고 인사이트 (데모용 시뮬레이션 + 사이트 실제 기록) */
export default function InsightsPage() {
  return <InsightsView />;
}
