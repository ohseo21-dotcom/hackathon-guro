import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminConfigured,
  checkPassword,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/admin-auth";

const FAIL_DELAY_MS = 800; // 비밀번호를 빠르게 여러 번 넣어 보는 것을 늦춥니다.

/** POST /api/admin/login { password } → 관리자 쿠키 */
export async function POST(request: Request) {
  if (!adminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "관리자 비밀번호가 아직 설정되지 않았습니다. 서버의 ADMIN_PASSWORD 환경변수를 설정해 주세요." },
      { status: 503 },
    );
  }
  let body: { password?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // 아래에서 실패 처리
  }
  if (!checkPassword(body.password)) {
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
    return NextResponse.json({ ok: false, error: "비밀번호가 맞지 않습니다." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  // https로 접속했을 때만 Secure 쿠키 (사내망 http 주소에서도 로그인되도록)
  const https =
    new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  res.cookies.set(ADMIN_COOKIE, createSessionToken(), { ...sessionCookieOptions, secure: https });
  return res;
}
