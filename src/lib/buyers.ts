import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { createSignedLink, safeEqual, verifySignedLink } from "./admin-auth";
import { isExpired } from "./buyer-scope";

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
  /** 이 바이어에게 보여 줄 카테고리. null(또는 없음) = 전체 */
  categories?: string[] | null;
  /** 이 날짜(한국 시간)까지 사용 가능. "YYYY-MM-DD". null(또는 없음) = 기한 없음 */
  expiresAt?: string | null;
};

/** 링크 설정 (공개 범위·유효기간) */
export type BuyerSettings = { categories: string[] | null; expiresAt: string | null };

/** 화면·API에서 받은 설정 값을 검사합니다. 빠진 값은 undefined(바꾸지 않음). */
export function parseBuyerSettings(input: { categories?: unknown; expiresAt?: unknown }): Partial<BuyerSettings> {
  const out: Partial<BuyerSettings> = {};
  if (input.categories !== undefined) {
    if (input.categories === null) out.categories = null;
    else if (Array.isArray(input.categories) && input.categories.every((c) => typeof c === "string")) {
      const list = [...new Set((input.categories as string[]).map((c) => c.trim()).filter(Boolean))].slice(0, 50);
      out.categories = list.length ? list : null;
    } else throw new BuyerError("공개 카테고리 형식이 올바르지 않습니다.");
  }
  if (input.expiresAt !== undefined) {
    if (input.expiresAt === null || input.expiresAt === "") out.expiresAt = null;
    else if (typeof input.expiresAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.expiresAt) && !Number.isNaN(Date.parse(input.expiresAt)))
      out.expiresAt = input.expiresAt;
    else throw new BuyerError("유효기간은 YYYY-MM-DD 형식의 날짜여야 합니다.");
  }
  return out;
}

/**
 * 바이어에게 보내는 링크의 사이트 주소.
 * Vercel은 배포마다 따로 생기는 주소(프로젝트-abc123-팀.vercel.app)를 Vercel 로그인으로 잠가 두므로,
 * 관리자가 어느 주소에서 링크를 만들든 대표 주소로 만듭니다.
 * 1) 환경변수 SITE_URL (직접 정한 도메인)  2) Vercel 대표 주소  3) 없으면 null (지금 연 주소 사용)
 */
export function publicSiteOrigin(): string | null {
  const custom = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (custom && /^https?:\/\/[^\s/]+$/i.test(custom)) return custom;
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production && /^[a-z0-9.-]+$/i.test(production)) return `https://${production}`;
  return null;
}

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

export function createBuyer(nameInput: unknown, settingsInput: { categories?: unknown; expiresAt?: unknown } = {}): Promise<Buyer> {
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 40) : "";
  if (!name) return Promise.reject(new BuyerError("바이어(거래처) 이름을 입력해 주세요."));
  let settings: Partial<BuyerSettings>;
  try {
    settings = parseBuyerSettings(settingsInput);
  } catch (error) {
    return Promise.reject(error);
  }
  return update((buyers) => {
    const buyer: Buyer = {
      id: randomBytes(6).toString("hex"),
      name,
      token: randomBytes(18).toString("base64url"),
      createdAt: new Date().toISOString(),
      revokedAt: null,
      lastSeenAt: null,
      visits: 0,
      categories: settings.categories ?? null,
      expiresAt: settings.expiresAt ?? null,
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

/** 공개 범위·유효기간 바꾸기 */
export function setBuyerSettings(id: string, settings: Partial<BuyerSettings>): Promise<Buyer> {
  return update((buyers) => {
    const buyer = buyers.find((b) => b.id === id);
    if (!buyer) throw new BuyerError("바이어 링크를 찾을 수 없습니다.", 404);
    if (settings.categories !== undefined) buyer.categories = settings.categories;
    if (settings.expiresAt !== undefined) buyer.expiresAt = settings.expiresAt;
    console.log(`[바이어 링크] 설정 변경: ${buyer.name}`);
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

const usable = (buyer: Buyer | undefined): Buyer | null =>
  buyer && !buyer.revokedAt && !isExpired(buyer) ? buyer : null;

// ── 서명 링크 (배포 환경용: 저장 없이 링크 안에 이름·범위·기한을 담음) ──

/** 서명 링크의 최대 유효기간 */
export const SIGNED_LINK_MAX_DAYS = 365;

type SignedContent = { n: string; c: string[] | null; e: string; t: number; r: string };

/** 서명 링크 내용(base64url) → 바이어. 내용이 이상하면 null */
function buyerFromSigned(body: string): Buyer | null {
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SignedContent;
    if (typeof c.n !== "string" || typeof c.e !== "string") return null;
    return {
      id: `s~${body}`,
      name: c.n,
      token: "",
      createdAt: new Date(c.t).toISOString(),
      revokedAt: null,
      lastSeenAt: null,
      visits: 0,
      categories: Array.isArray(c.c) && c.c.length ? c.c : null,
      expiresAt: c.e,
    };
  } catch {
    return null;
  }
}

/**
 * 서명 링크 만들기 — 파일에 저장하지 않습니다. 목록에 남지 않고 하나씩 차단할 수 없으므로 유효기간이 꼭 필요합니다.
 * (모두 막으려면 관리자 비밀번호를 바꿉니다)
 */
export function createSignedBuyer(nameInput: unknown, settingsInput: { categories?: unknown; expiresAt?: unknown } = {}): Buyer {
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 40) : "";
  if (!name) throw new BuyerError("바이어(거래처) 이름을 입력해 주세요.");
  const settings = parseBuyerSettings(settingsInput);
  if (!settings.expiresAt) throw new BuyerError("배포 사이트에서 만드는 링크는 유효기간을 꼭 정해야 합니다.");
  const maxEnd = Date.now() + (SIGNED_LINK_MAX_DAYS + 1) * 86_400_000;
  if (Date.parse(settings.expiresAt) > maxEnd) throw new BuyerError(`유효기간은 ${SIGNED_LINK_MAX_DAYS}일 안으로 정해 주세요.`);
  if (isExpired({ expiresAt: settings.expiresAt })) throw new BuyerError("이미 지난 날짜입니다. 오늘 이후로 정해 주세요.");
  const content: SignedContent = {
    n: name,
    c: settings.categories ?? null,
    e: settings.expiresAt,
    t: Date.now(),
    r: randomBytes(4).toString("base64url"), // 같은 내용이어도 링크가 겹치지 않게
  };
  const token = createSignedLink(content);
  const buyer = buyerFromSigned(token.split("~")[1])!;
  console.log(`[바이어 링크] 서명 링크 생성: ${name} (~${settings.expiresAt})`);
  return { ...buyer, token };
}

/** 링크로 들어온 바이어 찾기 (차단·만료된 링크는 null) */
export async function findBuyerByToken(token: string): Promise<Buyer | null> {
  if (!token || token.length < 16) return null;
  if (token.startsWith("s~")) {
    const body = verifySignedLink(token);
    return body ? usable(buyerFromSigned(body) ?? undefined) : null;
  }
  return usable((await readBuyers()).find((b) => safeEqual(b.token, token)));
}

/** 쿠키에 적힌 바이어가 아직 유효하면 그 바이어 (차단·만료·삭제되면 null) */
export async function getActiveBuyer(id: string): Promise<Buyer | null> {
  // 서명 링크: 쿠키 자체가 서명되어 있으므로 ID 안의 내용을 그대로 씁니다 (기한은 다시 확인).
  if (id.startsWith("s~")) return usable(buyerFromSigned(id.slice(2)) ?? undefined);
  return usable((await readBuyers()).find((b) => b.id === id));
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
