import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * 관리자 로그인 (회사 내부 화면 보호)
 * - 비밀번호는 환경변수 ADMIN_PASSWORD 에만 둡니다. (.env.local / Vercel 환경변수)
 * - 로그인하면 서명된 쿠키를 줍니다. 쿠키에는 만료 시각과 서명만 들어 있고 비밀번호는 들어 있지 않습니다.
 * - 비밀번호를 바꾸면 서명 키도 바뀌어 기존 로그인은 모두 풀립니다.
 * - ADMIN_PASSWORD가 없으면 아무도 로그인할 수 없습니다. (내부 화면이 잠긴 상태가 기본)
 */

export const ADMIN_COOKIE = "nulook_admin";
export const SESSION_HOURS = 12;

/** 로그인이 필요한 화면 (proxy.ts의 matcher와 같게 유지) */
export const ADMIN_PAGES = ["/inventory", "/promo", "/insights", "/live"] as const;

function password(): string | null {
  const pw = process.env.ADMIN_PASSWORD?.trim();
  return pw ? pw : null;
}

export const adminConfigured = () => password() !== null;

function signingKey(pw: string) {
  return createHash("sha256").update(`nulook-admin:${pw}`).digest();
}

function sign(payload: string, pw: string) {
  return createHmac("sha256", signingKey(pw)).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  // 길이가 달라도 같은 시간이 걸리도록 해시끼리 비교합니다.
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: unknown): boolean {
  const pw = password();
  return pw !== null && typeof input === "string" && safeEqual(input, pw);
}

/** 새 로그인 쿠키 값: "만료시각.서명" */
export function createSessionToken(now = Date.now()): string {
  const pw = password();
  if (!pw) throw new Error("ADMIN_PASSWORD가 설정되지 않았습니다.");
  const expires = String(now + SESSION_HOURS * 3_600_000);
  return `${expires}.${sign(expires, pw)}`;
}

export function verifySessionToken(token: string | undefined | null, now = Date.now()): boolean {
  const pw = password();
  if (!pw || !token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expires = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!/^\d+$/.test(expires) || Number(expires) < now) return false;
  return safeEqual(signature, sign(expires, pw));
}

function cookieFrom(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

/** API에서 사용: 이 요청이 관리자 로그인 상태인가 */
export function isAdminRequest(request: Request): boolean {
  return verifySessionToken(cookieFrom(request.headers.get("cookie"), ADMIN_COOKIE));
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_HOURS * 3600,
};

/** 로그인 후 돌아갈 주소: 사이트 안 경로만 허용 (다른 사이트로 보내는 것을 막음) */
export function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : "/inventory";
}
