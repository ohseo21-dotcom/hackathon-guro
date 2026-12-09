import { nulookConfig } from "@/nulook.config";
import type { RealStats } from "./analytics";
import type { Simulation } from "./simulation";

const KST = 9 * 3_600_000;
const kst = (ms: number) => new Date(ms + KST).toISOString().slice(0, 16).replace("T", " ");
const hourKey = (ms: number) => new Date(ms + KST).toISOString().slice(0, 13);

function cell(v: string | number) {
  const s = typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : v;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 광고 인사이트 CSV (엑셀에서 한글이 깨지지 않도록 BOM 포함) */
export function buildInsightsCsv(sim: Simulation, real: RealStats | null): string {
  const f = Math.floor;
  const rows: (string | number)[][] = [];
  rows.push(["NULOOK 광고 인사이트 보고서"]);
  rows.push(["※ '시뮬레이션' 값은 데모용 가상 데이터입니다. '실제' 값만 사이트에서 기록한 수치입니다."]);
  rows.push(["생성 시각(KST)", kst(sim.now)]);
  rows.push(["캠페인 기간(KST)", `${kst(sim.start)} ~ ${kst(sim.end)} (${nulookConfig.campaign.durationHours}시간)`]);
  rows.push([]);

  rows.push(["[요약]", "값", "구분"]);
  const t = sim.totals;
  rows.push(["노출수", f(t.impressions), "시뮬레이션"]);
  rows.push(["도달", f(t.reach), "시뮬레이션"]);
  rows.push(["클릭수", f(t.clicks), "시뮬레이션"]);
  rows.push(["CTR(%)", +(t.ctr * 100).toFixed(2), "시뮬레이션"]);
  rows.push(["프로필 방문", f(t.profileVisits), "시뮬레이션"]);
  rows.push(["사이트 유입", f(t.siteVisits), "시뮬레이션"]);
  rows.push(["구매 문의 수", f(t.inquiries), "시뮬레이션"]);
  if (real?.enabled) {
    rows.push(["/sale 방문 수", real.saleVisits, "실제"]);
    rows.push(["홍보계정 유입 수", real.promoVisits, "실제"]);
    rows.push(["구매 문의 수", real.inquiries, "실제"]);
    rows.push(["홍보계정 경유 구매 문의 수", real.promoInquiries, "실제"]);
  }
  rows.push([]);

  rows.push(["[시간대별]", "노출수", "클릭수", "프로필 방문", "사이트 유입", "구매 문의", "실제 /sale 방문", "실제 홍보 유입"]);
  for (const h of sim.hourly) {
    const r = real?.hourly[hourKey(h.at)];
    rows.push([
      h.label + (h.partial ? " (진행 중)" : ""),
      f(h.impressions),
      f(h.clicks),
      f(h.profileVisits),
      f(h.siteVisits),
      +h.inquiries.toFixed(2),
      r?.saleVisits ?? 0,
      r?.promoVisits ?? 0,
    ]);
  }
  rows.push([]);

  rows.push(["[게시물별]", "문구", "노출수", "도달", "클릭수", "CTR(%)", "사이트 유입", "구매 문의", "좋아요", "실제 홍보 유입", "실제 구매 문의"]);
  for (const p of sim.posts) {
    rows.push([
      `게시물 ${p.post}`,
      nulookConfig.promo.posts[p.post - 1]?.headline.replace(/\n/g, " ") ?? "",
      f(p.impressions),
      f(p.reach),
      f(p.clicks),
      +(p.ctr * 100).toFixed(2),
      f(p.siteVisits),
      +p.inquiries.toFixed(2),
      f(p.likes),
      real?.byPost[p.post] ?? 0,
      real?.inquiriesByPost[p.post] ?? 0,
    ]);
  }

  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function downloadCsv(csv: string, now: number) {
  const stamp = new Date(now + KST).toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "_");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `nulook_광고인사이트_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
