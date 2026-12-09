"use client";

import type { ChartConfiguration } from "chart.js";
import { useEffect, useMemo, useState } from "react";
import {
  CHART_GRID,
  ChartCanvas,
  FUNNEL_RAMP,
  REAL_COLOR,
  SIM_COLOR,
} from "@/components/charts/ChartCanvas";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import type { RealStats } from "@/lib/analytics";
import { num } from "@/lib/format";
import { buildInsightsCsv, downloadCsv } from "@/lib/insights-report";
import { simulate, type HourPoint, type PostStat, type Simulation } from "@/lib/simulation";
import { useNow } from "@/lib/useNow";
import { nulookConfig } from "@/nulook.config";

const REFRESH_MS = 3000; // 시뮬레이션 수치가 늘어나는 주기
const KST = 9 * 3_600_000;
const kstText = (ms: number) => {
  const d = new Date(ms + KST);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
const hourKey = (ms: number) => new Date(ms + KST).toISOString().slice(0, 13);

type TrendMetric = "impressions" | "clicks" | "siteVisits" | "inquiries";
const TREND_LABEL: Record<TrendMetric, string> = {
  impressions: "노출수",
  clicks: "클릭수",
  siteVisits: "사이트 유입",
  inquiries: "구매 문의",
};
type PostMetric = "clicks" | "impressions" | "ctr" | "siteVisits";
const POST_LABEL: Record<PostMetric, string> = {
  clicks: "클릭수",
  impressions: "노출수",
  ctr: "CTR",
  siteVisits: "사이트 유입",
};

/** 공통 차트 옵션: 축 하나, 옅은 격자, 숫자는 천 단위 콤마 */
function baseOptions(percent = false): ChartConfiguration["options"] {
  const fmt = (v: number) => (percent ? `${(v * 100).toFixed(1)}%` : Math.round(v).toLocaleString("ko-KR"));
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#18181b",
        padding: 10,
        callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(Number(c.raw))}` },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
      y: {
        beginAtZero: true,
        grid: { color: CHART_GRID },
        border: { display: false },
        ticks: { callback: (v) => fmt(Number(v)) },
      },
    },
  };
}

export function InsightsView() {
  const now = useNow(REFRESH_MS);
  const sim = useMemo(() => (now === null ? null : simulate(now)), [now]);
  const real = useRealStats();

  const [trend, setTrend] = useState<TrendMetric>("impressions");
  const [postMetric, setPostMetric] = useState<PostMetric>("clicks");

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
      <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900" role="note">
        ※ 데모용 시뮬레이션 데이터입니다. <span className="font-normal">‘실제’ 라벨이 붙은 수치만 이 사이트에서 실제로 기록한 값입니다.</span>
      </p>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">광고 인사이트</h1>
          <p className="mt-1 text-sm text-zinc-500">
            @{nulookConfig.promo.account} 광고 캠페인 · {nulookConfig.campaign.durationHours}시간
            {sim && ` · ${kstText(sim.start)} ~ ${kstText(sim.end)}`}
          </p>
        </div>
        <button
          type="button"
          disabled={!sim}
          onClick={() => sim && downloadCsv(buildInsightsCsv(sim, real), sim.now)}
          className="h-10 rounded-md bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-dark disabled:opacity-50"
        >
          보고서 다운로드 (CSV)
        </button>
      </div>

      {!sim ? (
        <p className="mt-10 text-center text-zinc-500">인사이트를 계산하는 중…</p>
      ) : (
        <>
          <CampaignProgress sim={sim} />
          <Kpis sim={sim} />
          <RealSection real={real} />

          {/* 1. 시간대별 추이 */}
          <Panel
            title={`시간대별 ${TREND_LABEL[trend]}`}
            subtitle="시뮬레이션 · 광고 시작 직후 급증, 밤 시간대 감소, 점점 완만"
            right={<Segmented value={trend} onChange={setTrend} labels={TREND_LABEL} />}
          >
            <ChartCanvas label={`시간대별 ${TREND_LABEL[trend]} 선 그래프`} config={trendConfig(sim.hourly, trend)} />
            <HourlyTable hourly={sim.hourly} real={real} />
          </Panel>

          <Panel
            title="실제 /sale 방문 수 (시간대별)"
            subtitle="실제 · 이 사이트에서 기록한 방문 (같은 세션은 유입 경로별 1회)"
            real
          >
            {real && !real.enabled ? (
              <NotRecorded />
            ) : (
              <ChartCanvas label="시간대별 실제 /sale 방문 수 막대 그래프" height={180} config={realHourlyConfig(sim.hourly, real)} />
            )}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* 2. 게시물별 성과 */}
            <Panel
              title={`게시물별 ${POST_LABEL[postMetric]}`}
              subtitle="시뮬레이션 · 게시물 번호는 홍보계정 피드 순서"
              right={<Segmented value={postMetric} onChange={setPostMetric} labels={POST_LABEL} />}
            >
              <ChartCanvas label={`게시물별 ${POST_LABEL[postMetric]} 막대 그래프`} config={postConfig(sim.posts, postMetric)} />
              <PostTable posts={sim.posts} real={real} />
            </Panel>

            {/* 3. 전환 퍼널 */}
            <Panel title="유입 → 문의 전환 퍼널" subtitle="시뮬레이션 · 광고 클릭부터 구매 문의까지">
              <Funnel sim={sim} real={real} />
            </Panel>
          </div>
        </>
      )}
    </main>
  );
}

/** 실제 데이터: 5초마다, 그리고 새 구매 문의가 들어오면 바로 다시 불러옵니다. */
function useRealStats(): RealStats | null {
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

function CampaignProgress({ sim }: { sim: Simulation }) {
  const label = sim.status === "before" ? "시작 전" : sim.status === "ended" ? "종료" : "진행 중";
  return (
    <div className="mt-5 flex items-center gap-3 text-sm">
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
          sim.status === "running" ? "bg-green-100 text-green-800" : "bg-zinc-100 text-zinc-600"
        }`}
      >
        {sim.status === "running" && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-green-600 align-middle" />}
        {label}
      </span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
        <div className="h-full rounded-full bg-navy" style={{ width: `${sim.progress * 100}%` }} />
      </div>
      <span className="text-xs text-zinc-500 tabular-nums">{Math.round(sim.progress * 100)}%</span>
    </div>
  );
}

function Kpis({ sim }: { sim: Simulation }) {
  const t = sim.totals;
  const items: [string, string][] = [
    ["노출수", num(Math.floor(t.impressions))],
    ["도달", num(Math.floor(t.reach))],
    ["클릭수", num(Math.floor(t.clicks))],
    ["CTR", pct(t.ctr)],
    ["프로필 방문", num(Math.floor(t.profileVisits))],
    ["사이트 유입", num(Math.floor(t.siteVisits))],
    ["구매 문의 수", num(Math.floor(t.inquiries))],
  ];
  return (
    <section className="mt-5" aria-label="캠페인 지표 (시뮬레이션)">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-700">
        캠페인 지표 <Tag>시뮬레이션</Tag>
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-zinc-200 p-3">
            <p className="text-xs text-zinc-500">{label}</p>
            <p className="mt-1 text-lg font-bold text-navy tabular-nums">{value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function RealSection({ real }: { real: RealStats | null }) {
  return (
    <section className="mt-5" aria-label="실제 사이트 데이터">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-700">
        사이트 기록 <Tag real>실제</Tag>
      </h2>
      {real && !real.enabled ? (
        <NotRecorded />
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["/sale 방문 수", real?.saleVisits],
            ["홍보계정 유입 수", real?.promoVisits],
            ["구매 문의 수", real?.inquiries],
            ["홍보계정 경유 문의", real?.promoInquiries],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-lg border border-brick/30 bg-brick-light/50 p-3">
              <p className="text-xs text-zinc-600">{label}</p>
              <p className="mt-1 text-lg font-bold text-brick tabular-nums">
                {value === undefined ? "–" : num(value as number)}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function NotRecorded() {
  return (
    <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-600">
      이 사이트(배포 환경)에서는 실제 방문·문의를 기록하지 않습니다. 로컬 실행(npm run dev)에서 확인해 주세요.
    </p>
  );
}

function trendConfig(hourly: HourPoint[], metric: TrendMetric): ChartConfiguration<"line"> {
  return {
    type: "line",
    data: {
      labels: hourly.map((h) => (h.partial ? `${h.label}*` : h.label)),
      datasets: [
        {
          label: TREND_LABEL[metric],
          data: hourly.map((h) => +h[metric].toFixed(metric === "inquiries" ? 2 : 0)),
          borderColor: SIM_COLOR,
          backgroundColor: `${SIM_COLOR}1a`,
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHitRadius: 12,
        },
      ],
    },
    options: baseOptions() as ChartConfiguration<"line">["options"],
  };
}

function realHourlyConfig(hourly: HourPoint[], real: RealStats | null): ChartConfiguration<"bar"> {
  return {
    type: "bar",
    data: {
      labels: hourly.map((h) => h.label),
      datasets: [
        {
          label: "실제 /sale 방문",
          data: hourly.map((h) => real?.hourly[hourKey(h.at)]?.saleVisits ?? 0),
          backgroundColor: REAL_COLOR,
          borderRadius: 4,
          maxBarThickness: 14,
        },
      ],
    },
    options: {
      ...(baseOptions() as ChartConfiguration<"bar">["options"]),
      scales: {
        x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
        y: { beginAtZero: true, grid: { color: CHART_GRID }, border: { display: false }, ticks: { precision: 0 } },
      },
    },
  };
}

function postConfig(posts: PostStat[], metric: PostMetric): ChartConfiguration<"bar"> {
  return {
    type: "bar",
    data: {
      labels: posts.map((p) => `게시물 ${p.post}`),
      datasets: [
        {
          label: POST_LABEL[metric],
          data: posts.map((p) => (metric === "ctr" ? p.ctr : Math.round(p[metric]))),
          backgroundColor: SIM_COLOR,
          borderRadius: 4,
          maxBarThickness: 40,
        },
      ],
    },
    options: baseOptions(metric === "ctr") as ChartConfiguration<"bar">["options"],
  };
}

function Funnel({ sim, real }: { sim: Simulation; real: RealStats | null }) {
  const t = sim.totals;
  const stages = [
    { label: "광고 클릭", value: t.clicks },
    { label: "사이트 유입", value: t.siteVisits },
    { label: "구매 문의", value: t.inquiries },
  ];
  const config: ChartConfiguration<"bar"> = {
    type: "bar",
    data: {
      labels: stages.map((s) => s.label),
      datasets: [
        {
          label: "인원",
          data: stages.map((s) => Math.round(s.value)),
          backgroundColor: FUNNEL_RAMP,
          borderRadius: 4,
          barPercentage: 0.75,
        },
      ],
    },
    options: {
      ...(baseOptions() as ChartConfiguration<"bar">["options"]),
      indexAxis: "y",
      interaction: { mode: "nearest", intersect: true, axis: "y" },
      scales: {
        x: { beginAtZero: true, grid: { color: CHART_GRID }, border: { display: false } },
        y: { grid: { display: false } },
      },
    },
  };
  const realRate = real && real.promoVisits > 0 ? real.promoInquiries / real.promoVisits : null;

  return (
    <>
      <ChartCanvas label="광고 클릭에서 구매 문의까지 전환 퍼널" height={200} config={config} />
      <ol className="mt-3 space-y-1.5 text-sm">
        {stages.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: FUNNEL_RAMP[i] }} aria-hidden />
            <span className="w-20 text-zinc-600">{s.label}</span>
            <span className="font-semibold tabular-nums">{num(Math.floor(s.value))}</span>
            {i > 0 && (
              <span className="text-xs text-zinc-500">
                ← 전 단계의 {pct(stages[i - 1].value > 0 ? s.value / stages[i - 1].value : 0)}
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 rounded-md bg-brick-light/60 p-2.5 text-sm">
        <Tag real>실제</Tag>{" "}
        {real?.enabled === false
          ? "배포 환경에서는 기록하지 않습니다."
          : real
            ? `홍보계정 유입 ${num(real.promoVisits)}명 → 구매 문의 ${num(real.promoInquiries)}건${realRate !== null ? ` (전환 ${pct(realRate)})` : ""}`
            : "불러오는 중…"}
      </p>
    </>
  );
}

function HourlyTable({ hourly, real }: { hourly: HourPoint[]; real: RealStats | null }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-navy">표로 보기 ({hourly.length}개 시간대)</summary>
      <div className="mt-2 max-h-72 overflow-auto rounded border border-zinc-200">
        <table className="w-full text-right text-xs tabular-nums">
          <thead className="sticky top-0 bg-zinc-50 text-zinc-600">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">시간(KST)</th>
              <th className="px-2 py-1.5 font-medium">노출수</th>
              <th className="px-2 py-1.5 font-medium">클릭수</th>
              <th className="px-2 py-1.5 font-medium">사이트 유입</th>
              <th className="px-2 py-1.5 font-medium">구매 문의</th>
              <th className="px-2 py-1.5 font-medium text-brick">실제 방문</th>
            </tr>
          </thead>
          <tbody>
            {[...hourly].reverse().map((h) => (
              <tr key={h.at} className="border-t border-zinc-100">
                <td className="px-2 py-1 text-left">{h.label}{h.partial && " (진행 중)"}</td>
                <td className="px-2 py-1">{num(Math.floor(h.impressions))}</td>
                <td className="px-2 py-1">{num(Math.floor(h.clicks))}</td>
                <td className="px-2 py-1">{num(Math.floor(h.siteVisits))}</td>
                <td className="px-2 py-1">{h.inquiries.toFixed(1)}</td>
                <td className="px-2 py-1 text-brick">{real?.hourly[hourKey(h.at)]?.saleVisits ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-zinc-400">* 표시는 아직 진행 중인 시간대입니다.</p>
    </details>
  );
}

function PostTable({ posts, real }: { posts: PostStat[]; real: RealStats | null }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-right text-xs tabular-nums">
        <thead className="text-zinc-500">
          <tr className="border-b border-zinc-200">
            <th className="py-1.5 text-left font-medium">게시물</th>
            <th className="py-1.5 font-medium">노출</th>
            <th className="py-1.5 font-medium">클릭</th>
            <th className="py-1.5 font-medium">CTR</th>
            <th className="py-1.5 font-medium text-brick">실제 유입</th>
            <th className="py-1.5 font-medium text-brick">실제 문의</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((p) => (
            <tr key={p.post} className="border-b border-zinc-100">
              <td className="py-1.5 text-left">
                {p.post}. {nulookConfig.promo.posts[p.post - 1]?.headline.split("\n")[0]}
              </td>
              <td className="py-1.5">{num(Math.floor(p.impressions))}</td>
              <td className="py-1.5">{num(Math.floor(p.clicks))}</td>
              <td className="py-1.5">{pct(p.ctr)}</td>
              <td className="py-1.5 font-semibold text-brick">{real?.enabled ? (real.byPost[p.post] ?? 0) : "–"}</td>
              <td className="py-1.5 font-semibold text-brick">{real?.enabled ? (real.inquiriesByPost[p.post] ?? 0) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  right,
  real,
  children,
}: {
  title: string;
  subtitle: string;
  right?: React.ReactNode;
  real?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`mt-6 rounded-xl border p-4 sm:p-5 ${real ? "border-brick/30" : "border-zinc-200"}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-zinc-900">{title}</h2>
          <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Segmented<K extends string>({
  value,
  onChange,
  labels,
}: {
  value: K;
  onChange: (k: K) => void;
  labels: Record<K, string>;
}) {
  return (
    <div className="flex rounded-md bg-zinc-100 p-0.5 text-xs" role="group">
      {(Object.keys(labels) as K[]).map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={k === value}
          onClick={() => onChange(k)}
          className={`rounded px-2.5 py-1.5 whitespace-nowrap ${k === value ? "bg-white font-semibold text-navy shadow-sm" : "text-zinc-600"}`}
        >
          {labels[k]}
        </button>
      ))}
    </div>
  );
}

function Tag({ children, real }: { children: React.ReactNode; real?: boolean }) {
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
