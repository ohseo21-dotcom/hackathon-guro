import { connection, NextResponse } from "next/server";
import { BUYER_COOKIE, BUYER_SESSION_DAYS, createBuyerToken, adminConfigured } from "@/lib/admin-auth";
import { findBuyerByToken, touchBuyer } from "@/lib/buyers";

/**
 * GET /b/<링크값> — 바이어에게 전달한 링크
 * 링크가 맞으면 바이어 쿠키를 주고 재고 카탈로그(/stock)로 보냅니다. 주소창에는 링크값이 남지 않습니다.
 */
export async function GET(request: Request, ctx: RouteContext<"/b/[token]">) {
  await connection();
  const { token } = await ctx.params;
  const buyer = adminConfigured() ? await findBuyerByToken(token).catch(() => null) : null;
  if (!buyer) {
    return NextResponse.redirect(new URL("/stock-access", request.url));
  }

  touchBuyer(buyer.id);
  const res = NextResponse.redirect(new URL("/stock", request.url));
  const https =
    new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  res.cookies.set(BUYER_COOKIE, createBuyerToken(buyer.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    maxAge: BUYER_SESSION_DAYS * 86_400,
  });
  // 링크값이 다른 사이트로 전달되지 않도록
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
