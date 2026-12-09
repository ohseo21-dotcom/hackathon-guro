"use client";

import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

/** 세일 종료 카운트다운. 종료 시각은 src/nulook.config.ts의 sale.endsAt */
export function Countdown({ endsAt }: { endsAt: string }) {
  // 서버와 브라우저 시각이 달라 생기는 화면 불일치를 피하려고, 브라우저에서만 계산합니다.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const end = Date.parse(endsAt);
  if (now !== null && now >= end) {
    return <p className="text-sm font-semibold text-brick">세일이 종료되었습니다. 다음 세일을 기다려 주세요.</p>;
  }

  const p = parts(now === null ? 0 : end - now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const cells: [string, string][] = [
    [String(p.days), "DAYS"],
    [pad(p.hours), "HRS"],
    [pad(p.minutes), "MIN"],
    [pad(p.seconds), "SEC"],
  ];
  return (
    <div className="flex items-center gap-2" role="timer" aria-label="세일 종료까지 남은 시간">
      <span className="mr-1 text-xs tracking-widest text-zinc-500">ENDS IN</span>
      {cells.map(([value, label]) => (
        <span key={label} className="flex min-w-12 flex-col items-center rounded-md bg-white px-2 py-1.5 shadow-sm">
          <span className="font-mono text-lg font-bold tabular-nums text-zinc-900">
            {now === null ? "--" : value}
          </span>
          <span className="text-[9px] tracking-widest text-zinc-400">{label}</span>
        </span>
      ))}
    </div>
  );
}
