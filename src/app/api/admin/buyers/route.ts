import { connection, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { BUYERS_EDITABLE, BuyerError, createBuyer, createSignedBuyer, publicSiteOrigin, readBuyers } from "@/lib/buyers";
import { adminOnly } from "@/lib/excel/respond";

/** GET /api/admin/buyers — 바이어 링크 목록 (관리자 전용) */
export async function GET(request: Request) {
  await connection();
  if (!isAdminRequest(request)) return adminOnly();
  try {
    const buyers = await readBuyers();
    return NextResponse.json(
      { ok: true, editable: BUYERS_EDITABLE, publicOrigin: publicSiteOrigin(), buyers: [...buyers].reverse() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

/** POST /api/admin/buyers { name, categories?, expiresAt? } — 새 바이어 링크 만들기 (관리자 전용) */
export async function POST(request: Request) {
  if (!isAdminRequest(request)) return adminOnly();
  let body: { name?: unknown; categories?: unknown; expiresAt?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 아래에서 이름 없음으로 처리
  }
  try {
    const settings = { categories: body.categories, expiresAt: body.expiresAt };
    // 배포 환경(파일 저장 불가)에서는 저장 없이 쓰는 서명 링크를 만듭니다.
    const buyer = BUYERS_EDITABLE ? await createBuyer(body.name, settings) : createSignedBuyer(body.name, settings);
    return NextResponse.json({ ok: true, buyer }, { status: 201 });
  } catch (error) {
    const status = error instanceof BuyerError ? error.status : 500;
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status });
  }
}
