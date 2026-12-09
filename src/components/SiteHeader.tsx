"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV_ITEMS = [
  { href: "/", label: "홈" },
  { href: "/inventory", label: "재고현황" },
  { href: "/sale", label: "샘플세일" },
  { href: "/promo", label: "홍보계정" },
  { href: "/insights", label: "광고 인사이트" },
] as const;

/** 모든 페이지 공통 메뉴 */
export function SiteHeader() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <Link href="/" className="pt-3 text-xl font-extrabold tracking-widest text-navy sm:py-3">
          NULOOK
        </Link>
        {/* 모바일에서는 메뉴를 옆으로 밀어서 봅니다. */}
        <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="주 메뉴">
          <ul className="flex gap-1 whitespace-nowrap">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`block border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                      active
                        ? "border-navy text-navy"
                        : "border-transparent text-zinc-600 hover:text-navy"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
