import { NextResponse } from "next/server";
import { recordStyleView } from "@/lib/buyer-activity";
import { adminOnly, snapshotFor } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";
import type { InventoryItem } from "@/lib/excel/types";
import { groupStyles } from "@/lib/stock-catalog";
import { getViewer } from "@/lib/viewer";

/**
 * POST /api/buyer-activity { styleId } — 바이어가 상품 상세를 열었을 때 기록
 * 바이어 링크로 들어온 사람만 기록합니다. (관리자는 기록하지 않음)
 */
export async function POST(request: Request) {
  const viewer = await getViewer(request);
  if (viewer.role === "guest") return adminOnly();
  if (viewer.role === "admin") return new NextResponse(null, { status: 204 });

  let body: { styleId?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 아래에서 처리
  }
  const styleId = typeof body.styleId === "string" ? body.styleId.slice(0, 40) : "";

  // 이름·카테고리는 서버의 재고에서 찾습니다. (이 바이어가 볼 수 있는 상품만)
  const snap = snapshotFor(await getSnapshot("inventory"), viewer);
  const style = groupStyles((snap?.data?.items ?? []) as InventoryItem[]).find((s) => s.id === styleId);
  if (!style) return NextResponse.json({ ok: false, error: "상품을 찾을 수 없습니다." }, { status: 404 });

  await recordStyleView(viewer.buyerId, style).catch((error) => console.warn("[바이어 관심] 저장 실패:", String(error)));
  return new NextResponse(null, { status: 204 });
}
