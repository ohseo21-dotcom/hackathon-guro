import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, BUYER_COOKIE, verifyBuyerToken, verifySessionToken } from "@/lib/admin-auth";

/**
 * 화면 접근 제한
 * - 회사 내부 화면(재고현황 · 홍보계정 · 광고 인사이트 · 연동 점검): 관리자 로그인만
 * - 재고 카탈로그(/stock): 관리자 또는 바이어 링크로 들어온 사람
 * 들어갈 수 없으면 로그인 화면(관리자) 또는 안내 화면(바이어)으로 보냅니다.
 * (API는 각 route에서 따로 다시 확인합니다. 차단된 바이어 링크도 API에서 걸러집니다.)
 */
export function proxy(request: NextRequest) {
  if (verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();

  const path = request.nextUrl.pathname;
  if (path === "/stock" || path.startsWith("/stock/")) {
    if (verifyBuyerToken(request.cookies.get(BUYER_COOKIE)?.value)) return NextResponse.next();
    return NextResponse.redirect(new URL("/stock-access", request.url));
  }

  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", path + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  // src/lib/admin-auth.ts의 ADMIN_PAGES, BUYER_PAGES와 같게 유지하세요.
  matcher: ["/inventory/:path*", "/promo/:path*", "/insights/:path*", "/live/:path*", "/stock/:path*"],
};
