import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "관리자 로그인 | NULOOK",
  robots: { index: false, follow: false },
};

/** 관리자 로그인 — 재고현황 · 홍보계정 · 광고 인사이트는 로그인해야 볼 수 있습니다. */
export default function AdminLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <LoginForm />
    </main>
  );
}
