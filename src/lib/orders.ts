import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { broadcast, getSnapshot } from "./excel/store";

/** 구매 문의 1건 (결제 없음, data/orders.json에 저장. 엑셀에는 쓰지 않습니다.) */
export type Order = {
  id: string; // 문의번호 (예: Q-20261209-0001)
  createdAt: string; // ISO
  sampleId: string;
  sampleName: string;
  color: string;
  size: string;
  salePrice: number; // 문의 시점 세일가
  qty: number;
  name: string;
  phone: string;
  memo: string;
  /** 어디서 들어왔는지 (예: promo 게시물 3) */
  source: string | null;
};

export type OrderInput = {
  sampleId: unknown;
  qty: unknown;
  name: unknown;
  phone: unknown;
  memo?: unknown;
  source?: unknown;
};

/** Vercel 같은 서버리스 환경에서는 파일을 저장할 수 없어 구매 문의를 받지 않습니다. */
export const ORDERS_ENABLED = !process.env.VERCEL;

export class OrderError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const file = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.ordersFile);

export async function readOrders(): Promise<Order[]> {
  try {
    const text = await fs.promises.readFile(file(), "utf8");
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new OrderError(`구매 문의 파일(${nulookConfig.ordersFile})을 읽을 수 없습니다: ${String(error)}`, 500);
  }
}

// 동시에 두 건이 들어와도 서로 덮어쓰지 않도록 저장을 한 줄로 세웁니다.
let queue: Promise<unknown> = Promise.resolve();

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** 입력을 검사하고 문의를 저장합니다. */
export async function createOrder(input: OrderInput): Promise<Order> {
  if (!ORDERS_ENABLED) {
    throw new OrderError("이 사이트(배포 환경)에서는 구매 문의를 저장할 수 없습니다. 로컬 실행(npm run dev)에서 이용해 주세요.", 503);
  }
  if (Date.now() > Date.parse(nulookConfig.sale.endsAt)) {
    throw new OrderError("샘플 세일이 종료되어 구매 문의를 받지 않습니다.", 409);
  }

  const sampleId = text(input.sampleId, 50);
  const name = text(input.name, 30);
  const phone = text(input.phone, 20).replace(/[\s-]/g, "");
  const memo = text(input.memo, 500);
  const qty = Number(input.qty);
  const source = text(input.source, 50) || null;

  if (!name) throw new OrderError("이름을 입력해 주세요.");
  if (!/^0\d{8,10}$/.test(phone)) throw new OrderError("연락처를 휴대폰 번호 형식(예: 010-1234-5678)으로 입력해 주세요.");
  if (!Number.isInteger(qty) || qty < 1) throw new OrderError("수량은 1개 이상으로 입력해 주세요.");

  // 문의 시점의 엑셀 데이터로 상품 상태와 남은 수량을 확인합니다.
  const snap = await getSnapshot("samples");
  const sample = snap.data?.items.find((s) => s.id === sampleId);
  if (!sample) throw new OrderError("상품을 찾을 수 없습니다. 페이지를 새로고침해 주세요.", 404);
  if (sample.status === "품절" || sample.qty <= 0) throw new OrderError("품절된 상품입니다.", 409);
  if (qty > sample.qty) throw new OrderError(`남은 수량(${sample.qty}개)보다 많이 문의할 수 없습니다.`);

  const run = queue.then(async () => {
    const orders = await readOrders();
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    const todayCount = orders.filter((o) => o.id.startsWith(`Q-${ymd}-`)).length;
    const order: Order = {
      id: `Q-${ymd}-${String(todayCount + 1).padStart(4, "0")}`,
      createdAt: now.toISOString(),
      sampleId: sample.id,
      sampleName: sample.name,
      color: sample.color,
      size: sample.size,
      salePrice: sample.salePrice,
      qty,
      name,
      phone: phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3"),
      memo,
      source,
    };
    orders.push(order);

    // 임시 파일에 쓴 뒤 이름을 바꿔서, 저장 중에 꺼져도 파일이 깨지지 않게 합니다.
    const target = file();
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(orders, null, 2), "utf8");
    await fs.promises.rename(tmp, target);

    console.log(`[구매 문의] ${order.id} ${order.sampleId} ${order.qty}개 (총 ${orders.length}건)`);
    broadcast({ type: "orders", count: orders.length });
    return order;
  });
  queue = run.catch(() => {});
  return run;
}
