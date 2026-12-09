import type { Metadata } from "next";
import { HomeView } from "./HomeView";

export const metadata: Metadata = {
  title: "NULOOK — 누룩코리아",
  description: "누룩코리아 NULOOK — 샘플 세일 최대 70% OFF",
};

/** 홈 (고객용) — 엑셀 데이터로 세일 배너·카테고리·신상 샘플·요약을 보여줍니다. */
export default function Home() {
  return <HomeView />;
}
