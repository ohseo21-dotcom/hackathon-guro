import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifySessionToken } from "@/lib/admin-auth";

/**
 * 회사 내부 화면(재고현황 · 홍보계정 · 광고 인사이트 · 연동 점검)은 관리자 로그인이 있어야 열립니다.
 * 로그인하지 않은 손님은 로그인 화면으로 보냅니다.
 * (API는 각 route에서 따로 다시 확인합니다.)
 */
export function proxy(request: NextRequest) {
  if (verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();
  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  // src/lib/admin-auth.ts의 ADMIN_PAGES와 같게 유지하세요.
  matcher: ["/inventory/:path*", "/promo/:path*", "/insights/:path*", "/live/:path*"],
};
