import type { ReactNode } from "react";

/** 수치 옆 구분 표시: "시뮬레이션"(회색) / "실제"(벽돌색) */
export function DataTag({ children, real }: { children: ReactNode; real?: boolean }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
        real ? "bg-brick text-white" : "bg-zinc-200 text-zinc-700"
      }`}
    >
      {children}
    </span>
  );
}
