/**
 * 공통 메뉴. 누가 볼 수 있는지(access)에 따라 보이는 메뉴가 다릅니다. (실제 접근은 proxy.ts에서 막습니다)
 * - public: 누구나
 * - buyer: 바이어 링크로 들어온 사람 + 관리자
 * - admin: 관리자만
 */
export type NavAccess = "public" | "buyer" | "admin";

export const NAV_ITEMS: readonly { href: string; label: string; access: NavAccess }[] = [
  { href: "/", label: "홈", access: "public" },
  { href: "/sale", label: "샘플세일", access: "public" },
  { href: "/stock", label: "재고 카탈로그", access: "buyer" },
  { href: "/inventory", label: "재고현황", access: "admin" },
  { href: "/promo", label: "홍보계정", access: "admin" },
  { href: "/insights", label: "광고 인사이트", access: "admin" },
];

export const PUBLIC_NAV = NAV_ITEMS.filter((item) => item.access === "public");

export function navFor(role: "admin" | "buyer" | "guest" | null) {
  return NAV_ITEMS.filter(
    (item) => item.access === "public" || role === "admin" || (item.access === "buyer" && role === "buyer"),
  );
}
