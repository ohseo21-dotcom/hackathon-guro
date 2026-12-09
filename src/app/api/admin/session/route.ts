import { connection, NextResponse } from "next/server";
import { adminConfigured } from "@/lib/admin-auth";
import { getViewer } from "@/lib/viewer";

/** GET /api/admin/session → { role: admin|buyer|guest, admin: 관리자 여부, configured: 비밀번호 설정 여부 } */
export async function GET(request: Request) {
  await connection();
  const viewer = await getViewer(request);
  return NextResponse.json(
    { ok: true, role: viewer.role, admin: viewer.role === "admin", configured: adminConfigured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
