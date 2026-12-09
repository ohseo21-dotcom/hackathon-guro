import { ADMIN_COOKIE, BUYER_COOKIE, cookieFrom, verifyBuyerToken, verifySessionToken } from "./admin-auth";
import { getActiveBuyer } from "./buyers";

/**
 * 지금 접속한 사람이 누구인지
 * - admin: 관리자 로그인
 * - buyer: 바이어 링크로 들어온 사람 (차단된 링크면 guest)
 * - guest: 손님
 */
export type Viewer =
  | { role: "admin" }
  | { role: "buyer"; buyerId: string; buyerName: string }
  | { role: "guest" };

export async function getViewer(request: Request): Promise<Viewer> {
  const cookie = request.headers.get("cookie");
  if (verifySessionToken(cookieFrom(cookie, ADMIN_COOKIE))) return { role: "admin" };
  const buyerId = verifyBuyerToken(cookieFrom(cookie, BUYER_COOKIE));
  if (buyerId) {
    const buyer = await getActiveBuyer(buyerId).catch(() => null);
    if (buyer) return { role: "buyer", buyerId, buyerName: buyer.name };
  }
  return { role: "guest" };
}
