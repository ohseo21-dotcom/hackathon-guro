import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { forgetBuyerActivity } from "@/lib/buyer-activity";
import { BuyerError, deleteBuyer, parseBuyerSettings, setBuyerRevoked, setBuyerSettings } from "@/lib/buyers";
import { adminOnly } from "@/lib/excel/respond";

function fail(error: unknown) {
  const status = error instanceof BuyerError ? error.status : 500;
  return NextResponse.json({ ok: false, error: (error as Error).message }, { status });
}

/**
 * PATCH /api/admin/buyers/<id> (관리자 전용)
 * - { revoked: true|false } 링크 차단 / 다시 허용
 * - { categories: string[] | null, expiresAt: "YYYY-MM-DD" | null } 공개 범위·유효기간
 */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/buyers/[id]">) {
  if (!isAdminRequest(request)) return adminOnly();
  const { id } = await ctx.params;
  let body: { revoked?: unknown; categories?: unknown; expiresAt?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 아래에서 처리
  }
  try {
    if (body.categories !== undefined || body.expiresAt !== undefined) {
      const settings = parseBuyerSettings(body);
      return NextResponse.json({ ok: true, buyer: await setBuyerSettings(id, settings) });
    }
    if (typeof body.revoked !== "boolean") {
      return NextResponse.json({ ok: false, error: "revoked 또는 categories·expiresAt 값이 필요합니다." }, { status: 400 });
    }
    return NextResponse.json({ ok: true, buyer: await setBuyerRevoked(id, body.revoked) });
  } catch (error) {
    return fail(error);
  }
}

/** DELETE /api/admin/buyers/<id> — 링크 삭제 (관리자 전용) */
export async function DELETE(request: Request, ctx: RouteContext<"/api/admin/buyers/[id]">) {
  if (!isAdminRequest(request)) return adminOnly();
  const { id } = await ctx.params;
  try {
    await deleteBuyer(id);
    await forgetBuyerActivity(id).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error);
  }
}
