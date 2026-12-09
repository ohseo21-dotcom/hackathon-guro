"use client";

import { useEffect, useState } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import type { RealStats } from "./analytics";

/** 실제 사이트 기록(/api/insights): 5초마다, 그리고 새 구매 문의가 들어오면 바로 다시 불러옵니다. */
export function useRealStats(): RealStats | null {
  const { ordersVersion } = useExcelLive();
  const [real, setReal] = useState<RealStats | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const body = await (await fetch("/api/insights", { cache: "no-store" })).json();
        if (!cancelled && body.ok) setReal(body);
      } catch {
        // 다음 주기에 다시 시도
      }
    };
    void load();
    const timer = setInterval(load, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [ordersVersion]);
  return real;
}
