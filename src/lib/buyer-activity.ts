import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";

/**
 * 바이어 관심 기록 — 어떤 바이어가 어떤 상품(스타일)을 몇 번 열어 봤는지, 라인시트를 받았는지.
 * - data/buyer-activity.json 에 바이어별로 모아 저장합니다 (git 제외).
 * - 같은 상품을 짧은 시간에 여러 번 열면 한 번으로 셉니다.
 * - Vercel 같은 서버리스 환경에서는 저장하지 않습니다.
 */

export type StyleInterest = {
  styleId: string;
  name: string;
  category: string;
  views: number;
  firstAt: string;
  lastAt: string;
};

export type BuyerActivity = {
  /** 스타일 ID → 관심 기록 */
  styles: Record<string, StyleInterest>;
  /** 라인시트 엑셀 받은 횟수 */
  exports: number;
  lastExportAt: string | null;
};

type ActivityFile = Record<string, BuyerActivity>;

export const BUYER_ACTIVITY_ENABLED = !process.env.VERCEL;

/** 같은 바이어가 같은 상품을 이 시간 안에 다시 열면 세지 않습니다. */
const REPEAT_MS = 10 * 60_000;
const MAX_STYLES_PER_BUYER = 500;

const file = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.buyerActivityFile);

export async function readBuyerActivity(): Promise<ActivityFile> {
  try {
    const parsed = JSON.parse(await fs.promises.readFile(file(), "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    console.warn(`[바이어 관심] ${nulookConfig.buyerActivityFile}을 읽지 못했습니다:`, String(error));
    return {};
  }
}

let queue: Promise<unknown> = Promise.resolve();

function update(change: (all: ActivityFile) => boolean): Promise<void> {
  if (!BUYER_ACTIVITY_ENABLED) return Promise.resolve();
  const run = queue.then(async () => {
    const all = await readBuyerActivity();
    if (!change(all)) return; // 바뀐 것이 없으면 저장하지 않음
    const target = file();
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(all, null, 2), "utf8");
    await fs.promises.rename(tmp, target);
  });
  queue = run.catch(() => {});
  return run;
}

const blank = (): BuyerActivity => ({ styles: {}, exports: 0, lastExportAt: null });

/** 상품 상세를 열었을 때 */
export function recordStyleView(buyerId: string, style: { id: string; name: string; category: string }): Promise<void> {
  return update((all) => {
    const now = new Date();
    const a = (all[buyerId] ??= blank());
    const prev = a.styles[style.id];
    if (prev && now.getTime() - Date.parse(prev.lastAt) < REPEAT_MS) return false;
    if (!prev && Object.keys(a.styles).length >= MAX_STYLES_PER_BUYER) return false;
    a.styles[style.id] = {
      styleId: style.id,
      name: style.name,
      category: style.category,
      views: (prev?.views ?? 0) + 1,
      firstAt: prev?.firstAt ?? now.toISOString(),
      lastAt: now.toISOString(),
    };
    return true;
  });
}

/** 라인시트 엑셀을 받았을 때 */
export function recordExport(buyerId: string): Promise<void> {
  return update((all) => {
    const a = (all[buyerId] ??= blank());
    a.exports++;
    a.lastExportAt = new Date().toISOString();
    return true;
  });
}

/** 바이어 링크를 지울 때 기록도 지웁니다. */
export function forgetBuyerActivity(buyerId: string): Promise<void> {
  return update((all) => {
    if (!(buyerId in all)) return false;
    delete all[buyerId];
    return true;
  });
}
