import { connection, NextResponse } from "next/server";
import { readRealStats } from "@/lib/analytics";

/** GET /api/insights — 실제 사이트 데이터 (/sale 방문, promo 유입, 구매 문의 수). 개인정보는 담지 않습니다. */
export async function GET() {
  await connection();
  return NextResponse.json({ ok: true, ...(await readRealStats()) });
}
