import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { BuyerOrderError, setBuyerOrderStatus } from "@/lib/buyer-orders";
import { adminOnly } from "@/lib/excel/respond";

/** PATCH /api/buyer-orders/<id> { status: "new" | "done" } — 처리 상태 바꾸기 (관리자 전용) */
export async function PATCH(request: Request, ctx: RouteContext<"/api/buyer-orders/[id]">) {
  if (!isAdminRequest(request)) return adminOnly();
  const { id } = await ctx.params;
  let body: { status?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 아래에서 처리
  }
  if (body.status !== "new" && body.status !== "done") {
    return NextResponse.json({ ok: false, error: "status는 new 또는 done이어야 합니다." }, { status: 400 });
  }
  try {
    return NextResponse.json({ ok: true, order: await setBuyerOrderStatus(id, body.status) });
  } catch (error) {
    const status = error instanceof BuyerOrderError ? error.status : 500;
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status });
  }
}
