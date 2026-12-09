import { connection, NextResponse } from "next/server";
import { adminConfigured, isAdminRequest } from "@/lib/admin-auth";

/** GET /api/admin/session → { admin: 로그인 여부, configured: 비밀번호 설정 여부 } */
export async function GET(request: Request) {
  await connection();
  return NextResponse.json(
    { ok: true, admin: isAdminRequest(request), configured: adminConfigured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
