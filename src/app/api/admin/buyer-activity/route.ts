import { connection, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { BUYER_ACTIVITY_ENABLED, readBuyerActivity } from "@/lib/buyer-activity";
import { adminOnly } from "@/lib/excel/respond";

/** GET /api/admin/buyer-activity — 바이어별 관심 기록 (관리자 전용) */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return adminOnly();
  return NextResponse.json(
    { ok: true, enabled: BUYER_ACTIVITY_ENABLED, activity: await readBuyerActivity() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
