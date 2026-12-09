import { connection } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { adminOnly, snapshotResponse } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";

// GET /api/inventory — inventory.xlsx '재고' 시트를 JSON으로 (관리자 전용)
export async function GET(request: Request) {
  await connection(); // 빌드 시점이 아니라 요청 시점의 데이터를 돌려줍니다.
  if (!isAdminRequest(request)) return adminOnly();
  return snapshotResponse(await getSnapshot("inventory"), { admin: true });
}
