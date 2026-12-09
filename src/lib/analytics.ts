import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { readOrders } from "./orders";

/**
 * 실제 사이트 데이터 집계 (광고 인사이트의 "실제" 수치)
 * - /sale 방문 수, 홍보계정(promo) 유입 수: data/analytics.json (개인정보 없이 시간대별 숫자만)
 * - 실제 구매 문의 수: data/orders.json
 */

/** Vercel 같은 서버리스 환경에서는 파일을 저장할 수 없어 집계하지 않습니다. */
export const ANALYTICS_ENABLED = !process.env.VERCEL;

type HourBucket = { saleVisits: number; promoVisits: number };
type AnalyticsFile = {
  saleVisits: number;
  promoVisits: number;
  /** 게시물 번호별 promo 유입 */
  byPost: Record<string, number>;
  /** 한국 시간 "YYYY-MM-DDTHH" → 방문 수 */
  hourly: Record<string, HourBucket>;
};

export type RealStats = AnalyticsFile & {
  enabled: boolean;
  inquiries: number;
  promoInquiries: number;
  inquiriesByPost: Record<string, number>;
};

const EMPTY: AnalyticsFile = { saleVisits: 0, promoVisits: 0, byPost: {}, hourly: {} };
const file = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.analyticsFile);

async function readFile(): Promise<AnalyticsFile> {
  try {
    const parsed = JSON.parse(await fs.promises.readFile(file(), "utf8"));
    return { ...EMPTY, ...parsed };
  } catch {
    return structuredClone(EMPTY); // 파일이 없거나 깨졌으면 0부터
  }
}

function kstHourKey(now: number) {
  return new Date(now + 9 * 3_600_000).toISOString().slice(0, 13); // "2026-12-09T13"
}

let queue: Promise<unknown> = Promise.resolve();

/** /sale 방문 1회 기록 */
export function recordSaleVisit(source: string | null, post: number | null) {
  const run = queue.then(async () => {
    const data = await readFile();
    const key = kstHourKey(Date.now());
    const bucket = (data.hourly[key] ??= { saleVisits: 0, promoVisits: 0 });
    data.saleVisits++;
    bucket.saleVisits++;
    if (source === "promo") {
      data.promoVisits++;
      bucket.promoVisits++;
      if (post !== null) data.byPost[post] = (data.byPost[post] ?? 0) + 1;
    }
    const target = file();
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(`${target}.tmp`, JSON.stringify(data, null, 2), "utf8");
    await fs.promises.rename(`${target}.tmp`, target);
  });
  queue = run.catch(() => {});
  return run;
}

export async function readRealStats(): Promise<RealStats> {
  if (!ANALYTICS_ENABLED) {
    return { ...EMPTY, enabled: false, inquiries: 0, promoInquiries: 0, inquiriesByPost: {} };
  }
  const [data, orders] = await Promise.all([readFile(), readOrders().catch(() => [])]);
  const inquiriesByPost: Record<string, number> = {};
  let promoInquiries = 0;
  for (const o of orders) {
    const [utm, post] = (o.source ?? "").split(":");
    if (utm !== "promo") continue;
    promoInquiries++;
    if (post) inquiriesByPost[post] = (inquiriesByPost[post] ?? 0) + 1;
  }
  return { ...data, enabled: true, inquiries: orders.length, promoInquiries, inquiriesByPost };
}
