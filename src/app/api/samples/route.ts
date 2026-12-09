import { connection } from "next/server";
import { snapshotResponse } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";
import { getViewer } from "@/lib/viewer";

// GET /api/samples — sample_sale.xlsx '샘플세일' 시트를 JSON으로 (관리자가 아니면 내부 정보를 뺀 버전)
export async function GET(request: Request) {
  await connection(); // 빌드 시점이 아니라 요청 시점의 데이터를 돌려줍니다.
  return snapshotResponse(await getSnapshot("samples"), await getViewer(request));
}
