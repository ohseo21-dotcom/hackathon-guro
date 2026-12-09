import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { safeEqual } from "./admin-auth";

/**
 * 바이어 링크 (재고 카탈로그 /stock 접속용)
 * - 바이어마다 링크를 따로 만들어 전달합니다. 링크를 연 사람만 카탈로그를 볼 수 있습니다.
 * - 링크를 차단하면 그 바이어는 바로 볼 수 없게 됩니다. (다른 바이어는 그대로)
 * - 로컬: data/buyers.json 에 저장 (git 제외)
 * - Vercel: 파일을 저장할 수 없어 환경변수 BUYER_LINKS="거래처A:토큰,거래처B:토큰" 으로만 읽습니다.
 */

export type Buyer = {
  id: string;
  name: string;
  /** 링크에 들어가는 비밀 값 */
  token: string;
  createdAt: string;
  revokedAt: string | null;
  lastSeenAt: string | null;
  visits: number;
};

/** 파일에 저장할 수 있는 환경인가 (Vercel에서는 불가) */
export const BUYERS_EDITABLE = !process.env.VERCEL;

export class BuyerError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

const file = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.buyersFile);

function fromEnv(): Buyer[] {
  const raw = process.env.BUYER_LINKS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair, i) => {
      const at = pair.lastIndexOf(":");
      const name = pair.slice(0, at).trim() || `바이어 ${i + 1}`;
      const token = pair.slice(at + 1).trim();
      return { id: `env-${i + 1}`, name, token, createdAt: "", revokedAt: null, lastSeenAt: null, visits: 0 };
    })
    .filter((b) => b.token.length >= 16);
}

// 매 요청마다 파일을 읽지 않도록, 파일 수정 시각이 같으면 메모리 값을 씁니다.
let cache: { mtimeMs: number; buyers: Buyer[] } | null = null;

export async function readBuyers(): Promise<Buyer[]> {
  if (!BUYERS_EDITABLE) return fromEnv();
  try {
    const stat = await fs.promises.stat(file());
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.buyers;
    const parsed = JSON.parse(await fs.promises.readFile(file(), "utf8"));
    const buyers: Buyer[] = Array.isArray(parsed) ? parsed : [];
    cache = { mtimeMs: stat.mtimeMs, buyers };
    return buyers;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fromEnv();
    throw new BuyerError(`바이어 링크 파일(${nulookConfig.buyersFile})을 읽을 수 없습니다: ${String(error)}`, 500);
  }
}

// 동시에 저장해도 서로 덮어쓰지 않도록 한 줄로 세웁니다.
let queue: Promise<unknown> = Promise.resolve();

function update<T>(change: (buyers: Buyer[]) => T): Promise<T> {
  if (!BUYERS_EDITABLE) {
    return Promise.reject(
      new BuyerError("배포 환경에서는 바이어 링크를 만들거나 바꿀 수 없습니다. 환경변수 BUYER_LINKS를 사용해 주세요.", 503),
    );
  }
  const run = queue.then(async () => {
    const buyers = [...(await readBuyers())];
    const result = change(buyers);
    const target = file();
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(buyers, null, 2), "utf8");
    await fs.promises.rename(tmp, target);
    cache = null;
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

export function createBuyer(nameInput: unknown): Promise<Buyer> {
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 40) : "";
  if (!name) return Promise.reject(new BuyerError("바이어(거래처) 이름을 입력해 주세요."));
  return update((buyers) => {
    const buyer: Buyer = {
      id: randomBytes(6).toString("hex"),
      name,
      token: randomBytes(18).toString("base64url"),
      createdAt: new Date().toISOString(),
      revokedAt: null,
      lastSeenAt: null,
      visits: 0,
    };
    buyers.push(buyer);
    console.log(`[바이어 링크] 생성: ${name}`);
    return buyer;
  });
}

/** 링크 차단(revoke: true) 또는 다시 허용(false) */
export function setBuyerRevoked(id: string, revoke: boolean): Promise<Buyer> {
  return update((buyers) => {
    const buyer = buyers.find((b) => b.id === id);
    if (!buyer) throw new BuyerError("바이어 링크를 찾을 수 없습니다.", 404);
    buyer.revokedAt = revoke ? new Date().toISOString() : null;
    console.log(`[바이어 링크] ${revoke ? "차단" : "다시 허용"}: ${buyer.name}`);
    return buyer;
  });
}

export function deleteBuyer(id: string): Promise<void> {
  return update((buyers) => {
    const i = buyers.findIndex((b) => b.id === id);
    if (i === -1) throw new BuyerError("바이어 링크를 찾을 수 없습니다.", 404);
    console.log(`[바이어 링크] 삭제: ${buyers[i].name}`);
    buyers.splice(i, 1);
  });
}

/** 링크로 들어온 바이어 찾기 (차단된 링크는 null) */
export async function findBuyerByToken(token: string): Promise<Buyer | null> {
  if (!token || token.length < 16) return null;
  const buyer = (await readBuyers()).find((b) => safeEqual(b.token, token));
  return buyer && !buyer.revokedAt ? buyer : null;
}

/** 쿠키에 적힌 바이어가 아직 유효하면 그 바이어 (차단·삭제되면 null) */
export async function getActiveBuyer(id: string): Promise<Buyer | null> {
  const buyer = (await readBuyers()).find((b) => b.id === id);
  return buyer && !buyer.revokedAt ? buyer : null;
}

export async function isActiveBuyer(id: string): Promise<boolean> {
  return (await getActiveBuyer(id)) !== null;
}

/** 마지막 접속 기록 (실패해도 무시) */
export function touchBuyer(id: string): void {
  if (!BUYERS_EDITABLE) return;
  update((buyers) => {
    const buyer = buyers.find((b) => b.id === id);
    if (buyer) {
      buyer.lastSeenAt = new Date().toISOString();
      buyer.visits++;
    }
  }).catch(() => {});
}
