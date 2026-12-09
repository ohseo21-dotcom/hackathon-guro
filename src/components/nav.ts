/** 공통 메뉴. admin: true 인 메뉴는 관리자 로그인 후에만 보입니다. (proxy.ts에서 실제로 막습니다) */
export const NAV_ITEMS = [
  { href: "/", label: "홈", admin: false },
  { href: "/sale", label: "샘플세일", admin: false },
  { href: "/inventory", label: "재고현황", admin: true },
  { href: "/promo", label: "홍보계정", admin: true },
  { href: "/insights", label: "광고 인사이트", admin: true },
] as const;

export const PUBLIC_NAV = NAV_ITEMS.filter((item) => !item.admin);
