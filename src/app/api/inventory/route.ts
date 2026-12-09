import { connection } from "next/server";
import { snapshotResponse } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";
import { getViewer } from "@/lib/viewer";

// GET /api/inventory — inventory.xlsx '재고' 시트를 JSON으로
// 관리자: 전체 / 바이어 링크: 수량만(단가·재고금액·보관위치 제외) / 손님: 401
export async function GET(request: Request) {
  await connection(); // 빌드 시점이 아니라 요청 시점의 데이터를 돌려줍니다.
  return snapshotResponse(await getSnapshot("inventory"), await getViewer(request));
}
