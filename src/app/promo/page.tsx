import type { Metadata } from "next";
import { PromoView } from "./PromoView";

export const metadata: Metadata = { title: "홍보계정 @nulook_samplesale | NULOOK" };

/** 가상 홍보 계정 (데모용, 실제 SNS와 연결되지 않음) */
export default function PromoPage() {
  return <PromoView />;
}
