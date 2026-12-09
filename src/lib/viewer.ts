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
  | {
      role: "buyer";
      buyerId: string;
      buyerName: string;
      /** 보여 줄 카테고리 (null = 전체) */
      categories: string[] | null;
      /** 유효기간 "YYYY-MM-DD" (null = 기한 없음) */
      expiresAt: string | null;
    }
  | { role: "guest" };

export async function getViewer(request: Request): Promise<Viewer> {
  const cookie = request.headers.get("cookie");
  if (verifySessionToken(cookieFrom(cookie, ADMIN_COOKIE))) return { role: "admin" };
  const buyerId = verifyBuyerToken(cookieFrom(cookie, BUYER_COOKIE));
  if (buyerId) return (await refreshViewer({ role: "buyer", buyerId })) ?? { role: "guest" };
  return { role: "guest" };
}

/**
 * 바이어 설정(차단·만료·공개 범위)을 지금 값으로 다시 읽습니다.
 * 실시간 연결처럼 오래 열려 있는 곳에서 씁니다. 더 이상 볼 수 없으면 null.
 */
export async function refreshViewer(viewer: Viewer | { role: "buyer"; buyerId: string }): Promise<Viewer | null> {
  if (viewer.role !== "buyer") return viewer;
  const buyer = await getActiveBuyer(viewer.buyerId).catch(() => null);
  if (!buyer) return null;
  return {
    role: "buyer",
    buyerId: buyer.id,
    buyerName: buyer.name,
    categories: buyer.categories?.length ? buyer.categories : null,
    expiresAt: buyer.expiresAt ?? null,
  };
}

/** 이 사람에게 이 카테고리를 보여 줘도 되는가 (관리자·전체 공개 바이어는 항상 true) */
export function viewerSeesCategory(viewer: Viewer, category: string): boolean {
  if (viewer.role !== "buyer") return true;
  return !viewer.categories || viewer.categories.includes(category);
}
