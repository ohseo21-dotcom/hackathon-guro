import Link from "next/link";
import { nulookConfig } from "@/nulook.config";
import { PUBLIC_NAV } from "./nav";

/** 모든 페이지 공통 아래쪽 정보 */
export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 text-sm text-zinc-500 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-base font-extrabold tracking-widest text-navy">NULOOK</p>
          <p className="mt-1">{nulookConfig.company.name}</p>
          <p className="mt-3 text-xs text-zinc-400">
            데모 사이트입니다. 상품 정보는 가상 데이터이며 실제 판매·결제는 이루어지지 않습니다.
          </p>
        </div>
        <nav aria-label="아래쪽 메뉴">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {PUBLIC_NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-zinc-900">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/admin/login" className="text-zinc-400 hover:text-zinc-900">
                관리자
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
