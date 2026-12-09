import { connection, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { adminOnly } from "@/lib/excel/respond";
import { createOrder, ORDERS_ENABLED, OrderError, readOrders } from "@/lib/orders";

/** GET /api/orders — 구매 문의 목록 (최신순, 관리자 전용 — 이름·연락처가 들어 있음) */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return adminOnly();
  if (!ORDERS_ENABLED) {
    return NextResponse.json({ ok: true, enabled: false, orders: [] });
  }
  try {
    const orders = await readOrders();
    return NextResponse.json({ ok: true, enabled: true, orders: orders.reverse() });
  } catch (error) {
    const status = error instanceof OrderError ? error.status : 500;
    return NextResponse.json({ ok: false, error: String((error as Error).message) }, { status });
  }
}

/** POST /api/orders — 구매 문의 저장 { sampleId, qty, name, phone, memo, source } */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }
  try {
    const order = await createOrder({
      sampleId: body.sampleId,
      qty: body.qty,
      name: body.name,
      phone: body.phone,
      memo: body.memo,
      source: body.source,
    });
    return NextResponse.json({ ok: true, order: { id: order.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("[구매 문의 오류]", error);
    return NextResponse.json(
      { ok: false, error: "문의를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 },
    );
  }
}
