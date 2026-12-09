import { connection } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { snapshotResponse } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";

// GET /api/samples — sample_sale.xlsx '샘플세일' 시트를 JSON으로 (손님에게는 내부 정보를 뺀 버전)
export async function GET(request: Request) {
  await connection(); // 빌드 시점이 아니라 요청 시점의 데이터를 돌려줍니다.
  return snapshotResponse(await getSnapshot("samples"), { admin: isAdminRequest(request) });
}
