"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Session = { admin: boolean; configured: boolean };

/** 로그인 후 돌아갈 주소 (사이트 안 경로만) */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/inventory";
}

export function LoginForm() {
  const [session, setSession] = useState<Session | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: Session) => setSession(s))
      .catch(() => setSession({ admin: false, configured: true }));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = await res.json();
      if (!body.ok) {
        setError(body.error ?? "로그인하지 못했습니다.");
        return;
      }
      // 실시간 연결도 관리자 권한으로 다시 맺도록 새로 불러옵니다.
      window.location.href = nextPath();
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-xl border border-zinc-200 p-6">
      <p className="text-[10px] tracking-[0.3em] text-zinc-400">NULOOK ADMIN</p>
      <h1 className="mt-1 text-xl font-bold">관리자 로그인</h1>
      <p className="mt-1 text-sm text-zinc-500">재고현황 · 홍보계정 · 광고 인사이트는 회사 직원만 볼 수 있습니다.</p>

      {session?.admin ? (
        <div className="mt-6 space-y-3 text-sm">
          <p>이미 로그인되어 있습니다.</p>
          <Link href="/inventory" className="inline-block font-medium text-navy hover:underline">
            재고현황으로 가기 →
          </Link>
        </div>
      ) : session && !session.configured ? (
        <div role="alert" className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">관리자 비밀번호가 아직 설정되지 않았어요.</p>
          <p className="mt-1">
            프로젝트 폴더의 <code className="rounded bg-white px-1">.env.local</code> 파일(배포는 Vercel 환경변수)에{" "}
            <code className="rounded bg-white px-1">ADMIN_PASSWORD=비밀번호</code>를 넣고 서버를 다시 켜 주세요.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block text-sm">
            <span className="text-zinc-600">비밀번호</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-zinc-300 px-3 focus:border-navy focus:outline-none"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || !password}
            className="h-11 w-full rounded-full bg-zinc-900 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50"
          >
            {busy ? "확인 중…" : "로그인"}
          </button>
        </form>
      )}
    </div>
  );
}
