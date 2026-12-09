"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useExcelLive } from "./live/ExcelLiveProvider";
import { navFor } from "./nav";

/**
 * 모든 페이지 공통 메뉴
 * - 손님: 홈 / 샘플세일
 * - 바이어 링크: + 재고 카탈로그
 * - 관리자 로그인 후: + 재고현황 / 홍보계정 / 광고 인사이트 + 로그아웃
 */
export function SiteHeader() {
  const pathname = usePathname();
  const { isAdmin, role } = useExcelLive();
  const items = navFor(role);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    // 실시간 연결(SSE)도 손님 권한으로 다시 맺어야 해서 router.push가 아닌 전체 새로고침을 씁니다.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/";
  };

  return (
    <header className="border-b border-zinc-200 bg-white print:hidden">
      <div
        className={`mx-auto flex max-w-6xl px-4 ${
          isAdmin ? "flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6" : "items-center justify-between gap-4"
        }`}
      >
        <Link href="/" className={`text-xl font-extrabold tracking-widest text-navy ${isAdmin ? "pt-3 sm:py-3" : "py-3"}`}>
          NULOOK
          {isAdmin && (
            <span className="ml-2 rounded bg-navy px-1.5 py-0.5 align-middle text-[10px] font-semibold tracking-normal text-white">
              관리자
            </span>
          )}
        </Link>
        {/* 모바일에서는 메뉴를 옆으로 밀어서 봅니다. */}
        <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="주 메뉴">
          <ul className="flex items-center gap-1 whitespace-nowrap">
            {items.map((item) => {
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
            {isAdmin && (
              <li>
                <button
                  type="button"
                  onClick={logout}
                  className="ml-1 rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-600 hover:border-zinc-900 hover:text-zinc-900"
                >
                  로그아웃
                </button>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
