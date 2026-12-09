import { connection, NextResponse } from "next/server";
import { BUYER_ORDERS_ENABLED, BuyerOrderError, createBuyerOrder, readBuyerOrders } from "@/lib/buyer-orders";
import { adminOnly } from "@/lib/excel/respond";
import { getViewer, viewerSeesCategory } from "@/lib/viewer";

/**
 * GET /api/buyer-orders — 오더 요청 목록
 * 관리자: 전체 / 바이어: 자기가 보낸 것만 / 손님: 401
 */
export async function GET(request: Request) {
  await connection();
  const viewer = await getViewer(request);
  if (viewer.role === "guest") return adminOnly();
  try {
    const all = await readBuyerOrders();
    const orders = viewer.role === "admin" ? all : all.filter((o) => o.buyerId === viewer.buyerId);
    return NextResponse.json(
      { ok: true, enabled: BUYER_ORDERS_ENABLED, orders: [...orders].reverse() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

/** POST /api/buyer-orders { company, contact, memo, lines: [{ code, size, qty }] } — 바이어 링크·관리자만 */
export async function POST(request: Request) {
  const viewer = await getViewer(request);
  if (viewer.role === "guest") return adminOnly();
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }
  try {
    const order = await createBuyerOrder(
      body,
      viewer.role === "admin"
        ? { buyerId: "admin", buyerName: "관리자(테스트)" }
        : { buyerId: viewer.buyerId, buyerName: viewer.buyerName },
      (item) => viewerSeesCategory(viewer, item.category),
    );
    return NextResponse.json({ ok: true, order: { id: order.id, totalQty: order.totalQty } }, { status: 201 });
  } catch (error) {
    const status = error instanceof BuyerOrderError ? error.status : 500;
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status });
  }
}
