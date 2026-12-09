"use client";

import { useEffect, useState } from "react";

/**
 * 몇 초마다 바뀌는 현재 시각. 서버와 브라우저 시각 차이로 화면이 어긋나지 않도록
 * 첫 렌더에서는 null이고, 브라우저에서만 값을 채웁니다.
 */
export function useNow(intervalMs: number): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** 12480 → "1.2만", 980 → "980" (SNS식 짧은 숫자) */
export function shortCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}천`;
  return String(Math.floor(n));
}
