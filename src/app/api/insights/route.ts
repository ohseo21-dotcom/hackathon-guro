import { connection, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { readRealStats } from "@/lib/analytics";
import { adminOnly } from "@/lib/excel/respond";

/** GET /api/insights — 실제 사이트 데이터 (/sale 방문, promo 유입, 구매 문의 수). 관리자 전용 */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return adminOnly();
  return NextResponse.json({ ok: true, ...(await readRealStats()) });
}
