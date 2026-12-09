import { connection } from "next/server";
import { snapshotResponse } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";

// GET /api/inventory — inventory.xlsx '재고' 시트를 JSON으로
export async function GET() {
  await connection(); // 빌드 시점이 아니라 요청 시점의 데이터를 돌려줍니다.
  return snapshotResponse(await getSnapshot("inventory"));
}
