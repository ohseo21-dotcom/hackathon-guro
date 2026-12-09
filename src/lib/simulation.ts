import { nulookConfig } from "@/nulook.config";

/**
 * 광고 인사이트 시뮬레이션 (데모용 가상 데이터)
 *
 * 값은 "지금 시각"만으로 계산되는 결정적 함수라서, 새로고침해도 숫자가 튀지 않고
 * 시간이 흐르는 만큼만 조금씩 늘어납니다. 패턴:
 * - 광고 시작 직후 급증 → 점점 완만 (지수 감소)
 * - 밤(0~6시) 감소, 저녁(19~22시) 증가 (한국 시간 기준)
 */

const HOUR = 3_600_000;
const KST = 9 * HOUR;

/** 한국 시간 시간대별 활동 비율 (0시~23시) */
const DIURNAL = [
  0.35, 0.22, 0.15, 0.12, 0.12, 0.18, 0.35, 0.6, 0.8, 0.9, 0.95, 1.0, 1.15, 1.05, 0.95, 0.95, 1.0, 1.05,
  1.15, 1.25, 1.35, 1.4, 1.2, 0.7,
];

/** 게시물 6개의 노출 비중과 클릭률 배수 */
const POST_WEIGHT = [0.22, 0.19, 0.18, 0.16, 0.14, 0.11];
const POST_CTR = [1.15, 1.0, 0.9, 1.25, 0.85, 0.95];

/** 고정 시드 난수 (같은 시간대는 항상 같은 값) */
function noise(i: number) {
  let t = (i + 1) * 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function campaignWindow(now: number) {
  const { startsAt, durationHours } = nulookConfig.campaign;
  let start: number;
  if (startsAt === "auto") {
    // 한국 시간 기준 '어제 오전 9시'
    const kstMidnight = Math.floor((now + KST) / (24 * HOUR)) * 24 * HOUR - KST;
    start = kstMidnight - 24 * HOUR + 9 * HOUR;
  } else {
    start = Date.parse(startsAt);
  }
  return { start, end: start + durationHours * HOUR, durationHours };
}

export type HourPoint = {
  /** 이 시간대 시작 시각 (ms) */
  at: number;
  /** 한국 시간 라벨 (예: "12/09 21시") */
  label: string;
  impressions: number;
  clicks: number;
  profileVisits: number;
  siteVisits: number;
  inquiries: number;
  /** 진행 중인 시간대면 true (값이 아직 늘어나는 중) */
  partial: boolean;
};

export type Totals = {
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number; // 0~1
  profileVisits: number;
  siteVisits: number;
  inquiries: number;
};

export type PostStat = Totals & { post: number; likes: number; comments: number; saves: number };

export type Simulation = {
  start: number;
  end: number;
  now: number;
  status: "before" | "running" | "ended";
  /** 진행률 0~1 */
  progress: number;
  hourly: HourPoint[];
  totals: Totals;
  posts: PostStat[];
  followers: number;
};

function hourLabel(at: number) {
  const d = new Date(at + KST);
  return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}시`;
}

function hourStats(i: number, start: number, fraction: number) {
  const at = start + i * HOUR;
  const hod = new Date(at + KST).getUTCHours();
  const launch = i === 0 ? 1.6 : i === 1 ? 1.3 : i === 2 ? 1.1 : 1; // 시작 직후 급증
  const decay = 0.3 + 0.7 * Math.exp(-i / 16); // 점점 완만
  const impressions =
    nulookConfig.campaign.peakImpressionsPerHour * launch * decay * DIURNAL[hod] * (0.9 + 0.2 * noise(i)) * fraction;
  const ctr = (0.018 - 0.006 * Math.min(1, i / 72)) * (0.92 + 0.16 * noise(i + 1000)); // 피로도로 클릭률 하락
  const clicks = impressions * ctr;
  const siteVisits = clicks * 0.74; // 클릭 후 실제 사이트 도착
  return {
    at,
    label: hourLabel(at),
    impressions,
    clicks,
    profileVisits: impressions * 0.006,
    siteVisits,
    inquiries: siteVisits * 0.028,
    partial: fraction < 1,
  };
}

export function simulate(now: number): Simulation {
  const { start, end, durationHours } = campaignWindow(now);
  const elapsedHours = Math.min(Math.max((now - start) / HOUR, 0), durationHours);
  const status = now < start ? "before" : now >= end ? "ended" : "running";

  const hourly: HourPoint[] = [];
  const full = Math.floor(elapsedHours);
  for (let i = 0; i < full; i++) hourly.push(hourStats(i, start, 1));
  const frac = elapsedHours - full;
  if (frac > 0 && full < durationHours) hourly.push(hourStats(full, start, frac));

  const sum = (k: keyof Omit<HourPoint, "at" | "label" | "partial">) => hourly.reduce((s, h) => s + h[k], 0);
  const impressions = sum("impressions");
  const clicks = sum("clicks");
  const progress = elapsedHours / durationHours;
  const totals: Totals = {
    impressions,
    // 도달(순 사용자)은 같은 사람에게 반복 노출될수록 노출수 대비 비율이 낮아집니다.
    reach: impressions * (0.82 - 0.27 * progress),
    clicks,
    ctr: impressions > 0 ? clicks / impressions : 0,
    profileVisits: sum("profileVisits"),
    siteVisits: sum("siteVisits"),
    inquiries: sum("inquiries"),
  };

  const ctrMix = POST_WEIGHT.reduce((s, w, i) => s + w * POST_CTR[i], 0);
  const posts: PostStat[] = POST_WEIGHT.map((w, i) => {
    const share = (w * POST_CTR[i]) / ctrMix; // 클릭 계열 비중
    const p = {
      impressions: totals.impressions * w,
      reach: totals.reach * w,
      clicks: totals.clicks * share,
      profileVisits: totals.profileVisits * w,
      siteVisits: totals.siteVisits * share,
      inquiries: totals.inquiries * share,
    };
    return {
      post: i + 1,
      ...p,
      ctr: p.impressions > 0 ? p.clicks / p.impressions : 0,
      likes: p.impressions * 0.034 * POST_CTR[i],
      comments: p.impressions * 0.0021 * POST_CTR[i],
      saves: p.impressions * 0.004,
    };
  });

  return {
    start,
    end,
    now,
    status,
    progress,
    hourly,
    totals,
    posts,
    followers: nulookConfig.promo.baseFollowers + Math.floor(totals.profileVisits * 0.06),
  };
}
