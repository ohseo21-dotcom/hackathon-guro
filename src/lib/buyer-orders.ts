import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { broadcast, getSnapshot } from "./excel/store";
import type { InventoryItem, SizeKey } from "./excel/types";
import { underMoq } from "./stock-catalog";

/**
 * 바이어 오더 요청 (재고 카탈로그 /stock 에서 컬러·사이즈별 수량을 적어 보냄)
 * - data/buyer-orders.json 에 저장합니다 (git 제외). 엑셀에는 쓰지 않습니다.
 * - 저장 시점의 엑셀 재고로 수량을 다시 확인합니다.
 */

export type BuyerOrderLine = {
  code: string; // 품번 (상품×컬러)
  styleName: string;
  color: string;
  /** S/M/L/XL. FREE 사이즈 상품은 "FREE" */
  size: SizeKey | "FREE";
  qty: number;
};

export type BuyerOrderStatus = "new" | "done";

export type BuyerOrder = {
  id: string; // 예: B-20261209-0001
  createdAt: string;
  /** 바이어 링크 ID (관리자가 테스트로 보내면 "admin") */
  buyerId: string;
  /** 바이어 링크 이름 (관리자가 만든 이름) */
  buyerName: string;
  /** 바이어가 적은 회사·담당자 */
  company: string;
  contact: string;
  memo: string;
  lines: BuyerOrderLine[];
  totalQty: number;
  status: BuyerOrderStatus;
  doneAt: string | null;
};

export type BuyerOrderInput = { company?: unknown; contact?: unknown; memo?: unknown; lines?: unknown };

/** Vercel 같은 서버리스 환경에서는 파일을 저장할 수 없어 받지 않습니다. */
export const BUYER_ORDERS_ENABLED = !process.env.VERCEL;

export class BuyerOrderError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const MAX_LINES = 300;
const SIZE_KEYS: SizeKey[] = ["S", "M", "L", "XL"];
const file = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.buyerOrdersFile);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function readBuyerOrders(): Promise<BuyerOrder[]> {
  try {
    const parsed = JSON.parse(await fs.promises.readFile(file(), "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new BuyerOrderError(`바이어 오더 파일(${nulookConfig.buyerOrdersFile})을 읽을 수 없습니다: ${String(error)}`, 500);
  }
}

// 동시에 저장해도 서로 덮어쓰지 않도록 한 줄로 세웁니다.
let queue: Promise<unknown> = Promise.resolve();

function write<T>(change: (orders: BuyerOrder[]) => T): Promise<T> {
  const run = queue.then(async () => {
    const orders = await readBuyerOrders();
    const result = change(orders);
    const target = file();
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(orders, null, 2), "utf8");
    await fs.promises.rename(tmp, target);
    broadcast({ type: "buyerOrders", count: orders.length });
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

/** 재고에서 그 사이즈의 현재 수량 */
function stockOf(item: InventoryItem, size: BuyerOrderLine["size"]): number | null {
  if (item.isFreeSize) return size === "FREE" ? (item.sizes.S ?? 0) : null;
  return size === "FREE" ? null : (item.sizes[size] ?? null);
}

/**
 * 입력 검사 후 저장합니다.
 * @param allowed 이 바이어가 볼 수 있는 품목인지 (바이어별 공개 범위)
 */
export async function createBuyerOrder(
  input: BuyerOrderInput,
  who: { buyerId: string; buyerName: string },
  allowed: (item: InventoryItem) => boolean = () => true,
): Promise<BuyerOrder> {
  if (!BUYER_ORDERS_ENABLED) {
    throw new BuyerOrderError("이 사이트(배포 환경)에서는 오더 요청을 저장할 수 없습니다. 담당자에게 직접 연락해 주세요.", 503);
  }
  const company = text(input.company, 40);
  const contact = text(input.contact, 60);
  const memo = text(input.memo, 1000);
  if (!company) throw new BuyerOrderError("회사(거래처) 이름을 입력해 주세요.");
  if (!contact) throw new BuyerOrderError("연락받을 전화번호나 이메일을 입력해 주세요.");
  if (!Array.isArray(input.lines) || input.lines.length === 0) throw new BuyerOrderError("오더할 수량을 하나 이상 입력해 주세요.");
  if (input.lines.length > MAX_LINES) throw new BuyerOrderError(`한 번에 ${MAX_LINES}줄까지 보낼 수 있습니다.`);

  const snap = await getSnapshot("inventory");
  if (!snap.data) throw new BuyerOrderError("지금은 재고를 확인할 수 없어 요청을 받을 수 없습니다. 잠시 후 다시 시도해 주세요.", 503);
  const byCode = new Map(snap.data.items.map((it) => [it.code, it]));

  // 같은 품번·사이즈가 여러 번 오면 합칩니다.
  const merged = new Map<string, BuyerOrderLine>();
  const problems: string[] = [];
  for (const raw of input.lines as Record<string, unknown>[]) {
    const code = text(raw?.code, 40);
    const size = text(raw?.size, 4).toUpperCase() as BuyerOrderLine["size"];
    const qty = Number(raw?.qty);
    const item = byCode.get(code);
    if (!item || !allowed(item)) {
      problems.push(`${code || "(빈 품번)"}: 찾을 수 없는 상품입니다.`);
      continue;
    }
    if (!(SIZE_KEYS as string[]).includes(size) && size !== "FREE") {
      problems.push(`${code}: 사이즈(${size})가 올바르지 않습니다.`);
      continue;
    }
    if (!Number.isInteger(qty) || qty < 1) {
      problems.push(`${code} ${size}: 수량은 1 이상의 정수로 입력해 주세요.`);
      continue;
    }
    const key = `${code}|${size}`;
    const prev = merged.get(key);
    merged.set(key, { code, styleName: item.name, color: item.color, size, qty: (prev?.qty ?? 0) + qty });
  }
  for (const line of merged.values()) {
    const item = byCode.get(line.code)!;
    const stock = stockOf(item, line.size);
    if (stock === null) problems.push(`${line.code}: ${line.size} 사이즈가 없는 상품입니다.`);
    else if (line.qty > stock) problems.push(`${line.styleName} ${line.color} ${line.size}: 재고(${stock}장)보다 많습니다.`);
  }
  // MOQ: 품번(컬러)마다 사이즈 합계가 최소 수량 이상이어야 합니다.
  const perCode = new Map<string, number>();
  for (const line of merged.values()) perCode.set(line.code, (perCode.get(line.code) ?? 0) + line.qty);
  for (const [code, qty] of perCode) {
    const item = byCode.get(code)!;
    if (underMoq(item, qty)) problems.push(`${item.name} ${item.color}: 최소 ${item.moq}장부터 오더할 수 있습니다 (지금 ${qty}장).`);
  }
  if (problems.length > 0) throw new BuyerOrderError(problems.slice(0, 5).join("\n"), 409);

  const lines = [...merged.values()].sort(
    (a, b) => a.code.localeCompare(b.code, "en", { numeric: true }) || sizeRank(a.size) - sizeRank(b.size),
  );

  return write((orders) => {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const seq = orders.filter((o) => o.id.startsWith(`B-${ymd}-`)).length + 1;
    const order: BuyerOrder = {
      id: `B-${ymd}-${String(seq).padStart(4, "0")}`,
      createdAt: now.toISOString(),
      buyerId: who.buyerId,
      buyerName: who.buyerName,
      company,
      contact,
      memo,
      lines,
      totalQty: lines.reduce((sum, l) => sum + l.qty, 0),
      status: "new",
      doneAt: null,
    };
    orders.push(order);
    console.log(`[바이어 오더] ${order.id} ${who.buyerName} · ${lines.length}줄 ${order.totalQty}장`);
    return order;
  });
}

export function setBuyerOrderStatus(id: string, status: BuyerOrderStatus): Promise<BuyerOrder> {
  if (!BUYER_ORDERS_ENABLED) return Promise.reject(new BuyerOrderError("배포 환경에서는 바꿀 수 없습니다.", 503));
  return write((orders) => {
    const order = orders.find((o) => o.id === id);
    if (!order) throw new BuyerOrderError("오더 요청을 찾을 수 없습니다.", 404);
    order.status = status;
    order.doneAt = status === "done" ? new Date().toISOString() : null;
    return order;
  });
}

const sizeRank = (s: BuyerOrderLine["size"]) => ["S", "M", "L", "XL", "FREE"].indexOf(s);
