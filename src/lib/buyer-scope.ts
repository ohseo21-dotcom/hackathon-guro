/**
 * 바이어 링크 유효기간 계산 (서버·화면 공용 — 파일 접근 없음)
 * expiresAt "YYYY-MM-DD" = 그 날짜(한국 시간)가 끝날 때까지 사용 가능
 */

const DAY = 86_400_000;
const KST = 9 * 3_600_000;

/** 그 날짜가 끝나는 시각 (한국 시간 23:59:59.999) */
export function expiryEnd(expiresAt: string): number {
  return Date.parse(`${expiresAt}T23:59:59.999+09:00`);
}

/** 유효기간이 지났는가 */
export function isExpired(buyer: { expiresAt?: string | null }, now = Date.now()): boolean {
  if (!buyer.expiresAt) return false;
  const end = expiryEnd(buyer.expiresAt);
  return Number.isFinite(end) && now > end;
}

/** 오늘(한국 시간)부터 n일 뒤 날짜 "YYYY-MM-DD" */
export function kstDatePlus(days: number, now = Date.now()): string {
  return new Date(now + KST + days * DAY).toISOString().slice(0, 10);
}

/** 남은 날수 (오늘이 마지막 날이면 0, 지났으면 음수) */
export function daysLeft(expiresAt: string, now = Date.now()): number {
  return Math.floor((expiryEnd(expiresAt) - now) / DAY);
}
