"use client";

import { useExcelLive } from "./ExcelLiveProvider";
import { liveModeLabel } from "./labels";

const DOT: Record<string, string> = {
  connecting: "bg-zinc-400",
  live: "bg-green-500",
  polling: "bg-amber-500",
  static: "bg-zinc-400",
};

/** 엑셀 연동 상태 표시 (● 실시간 연결됨) */
export function LiveStatus() {
  const { mode } = useExcelLive();
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600">
      <span className={`h-2 w-2 rounded-full ${DOT[mode]}`} aria-hidden />
      {liveModeLabel[mode]}
    </span>
  );
}
