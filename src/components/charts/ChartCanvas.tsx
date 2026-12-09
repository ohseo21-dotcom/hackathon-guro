"use client";

import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ChartType,
} from "chart.js";
import { useEffect, useRef } from "react";

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Filler,
);

/** 차트 공통 스타일: 옅은 격자·축, 사이트 글꼴 */
export const CHART_TEXT = "#52525b"; // zinc-600
export const CHART_GRID = "#ececec";
export const SIM_COLOR = "#2e6bb0"; // 시뮬레이션 (검증 통과: 밝기·채도·대비)
export const REAL_COLOR = "#b4513f"; // 실제 데이터 (위 남색과 색각이상 구분 ΔE 17.5)
export const FUNNEL_RAMP = ["#9db3cf", "#56769e", "#1f3a5f"]; // 퍼널 단계 (단일 색상, 밝음→진함)

/**
 * Chart.js 캔버스. 처음 한 번 차트를 만들고, 이후에는 데이터만 바꿔 다시 그립니다.
 * (몇 초마다 숫자가 늘어나도 차트가 깜빡이지 않게)
 */
export function ChartCanvas<T extends ChartType>({
  config,
  height = 260,
  label,
}: {
  config: ChartConfiguration<T>;
  height?: number;
  /** 화면 읽기 프로그램용 설명 */
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart<T> | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = CHART_TEXT;
    chartRef.current = new Chart(canvasRef.current, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
    // 차트 종류가 바뀔 때만 새로 만듭니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.type]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.data = config.data;
    if (config.options) chart.options = config.options;
    chart.update("none");
  }, [config]);

  return (
    <div style={{ height }} className="relative">
      <canvas ref={canvasRef} role="img" aria-label={label} />
    </div>
  );
}
