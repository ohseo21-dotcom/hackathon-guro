import path from "node:path";
import { nulookConfig } from "@/nulook.config";
import { syncImages } from "./images";
import { readInventory } from "./inventory";
import { readSamples } from "./samples";
import { ExcelSourceError, resolveDataDir } from "./source";
import type { ExcelResult, InventoryItem, SampleItem } from "./types";

/**
 * 엑셀 데이터 저장소 (서버 메모리)
 * - 처음 요청 때 엑셀을 읽고, 이후에는 chokidar로 파일 저장을 감지해 다시 읽습니다.
 * - 읽기에 실패하면 마지막 정상 데이터를 그대로 두고 오류만 기록합니다.
 * - 바뀔 때마다 구독자(SSE 연결)에게 알립니다.
 */

export type ExcelKind = "inventory" | "samples";
export type ExcelErrorKind = ExcelSourceError["kind"] | "unknown";

type DataOf<K extends ExcelKind> = K extends "inventory"
  ? ExcelResult<InventoryItem>
  : ExcelResult<SampleItem>;

export type Snapshot<K extends ExcelKind = ExcelKind> = {
  kind: K;
  /** 마지막으로 정상적으로 읽은 데이터. 한 번도 못 읽었으면 null */
  data: DataOf<K> | null;
  /** 가장 최근 읽기의 오류. 성공하면 null로 돌아갑니다. */
  error: string | null;
  /** 오류 종류 (화면 안내 문구 선택용) */
  errorKind: ExcelErrorKind | null;
  errorAt: string | null;
  /** 데이터가 바뀔 때마다 1씩 증가 */
  version: number;
};

export type StoreEvent =
  | { type: "update"; snapshot: Snapshot }
  /** 새 구매 문의가 저장됨 */
  | { type: "orders"; count: number }
  /** 바이어 오더 요청이 새로 들어오거나 상태가 바뀜 */
  | { type: "buyerOrders"; count: number };
type Listener = (event: StoreEvent) => void;

/** Vercel 같은 서버리스 환경에서는 파일이 바뀌지 않고 감시도 유지되지 않으므로 끕니다. */
export const LIVE_WATCH_ENABLED = !process.env.VERCEL;

const READERS = {
  inventory: readInventory,
  samples: readSamples,
} satisfies Record<ExcelKind, () => Promise<unknown>>;

const FILE_TO_KIND: Record<string, ExcelKind> = {
  [nulookConfig.inventory.file.toLowerCase()]: "inventory",
  [nulookConfig.samples.file.toLowerCase()]: "samples",
};

const SAVE_SETTLE_MS = 500; // 저장 직후 파일이 잠겨 있을 수 있어 기다리는 시간
const RETRY_DELAY_MS = 1000;
const MAX_ATTEMPTS = 5;

type StoreState = {
  snapshots: { [K in ExcelKind]: Snapshot<K> };
  listeners: Set<Listener>;
  loading: Partial<Record<ExcelKind, Promise<void>>>;
  timers: Partial<Record<ExcelKind, ReturnType<typeof setTimeout>>>;
  watcherStarted: boolean;
};

// 개발 중 코드가 다시 로드돼도 감시자와 데이터가 하나만 유지되도록 전역에 둡니다.
const g = globalThis as unknown as { __nulookExcelStore?: StoreState };
const state: StoreState = (g.__nulookExcelStore ??= {
  snapshots: {
    inventory: { kind: "inventory", data: null, error: null, errorKind: null, errorAt: null, version: 0 },
    samples: { kind: "samples", data: null, error: null, errorKind: null, errorAt: null, version: 0 },
  },
  listeners: new Set(),
  loading: {},
  timers: {},
  watcherStarted: false,
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const time = () => new Date().toTimeString().slice(0, 8); // 13:00:54

function errorMessage(error: unknown) {
  return error instanceof ExcelSourceError
    ? error.message
    : `엑셀을 읽는 중 예상하지 못한 오류가 발생했습니다: ${String(error)}`;
}

function emit(kind: ExcelKind) {
  broadcast({ type: "update", snapshot: state.snapshots[kind] });
}

/** 연결된 모든 화면(SSE)에 이벤트를 보냅니다. */
export function broadcast(event: StoreEvent) {
  for (const listener of state.listeners) {
    try {
      listener(event);
    } catch {
      // 끊어진 연결 등은 무시
    }
  }
}

/** 엑셀을 읽어 저장소를 갱신합니다. 실패하면 재시도하고, 끝내 실패하면 마지막 정상 데이터를 유지합니다. */
async function load(kind: ExcelKind, attempts: number) {
  const fileName = nulookConfig[kind].file;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const data = await READERS[kind]();
      const snap = state.snapshots[kind] as Snapshot;
      snap.data = data;
      snap.error = null;
      snap.errorKind = null;
      snap.errorAt = null;
      snap.version++;
      console.log(`[업데이트] ${fileName} ${data.count}건 (${time()})`);
      for (const w of data.warnings) console.warn(`  ⚠ ${w}`);
      emit(kind);
      return;
    } catch (error) {
      lastError = error;
      // 파일이 없거나 형식이 틀린 건 기다려도 안 바뀌지만, 저장 중이면 잠깐 뒤 다시 읽으면 됩니다.
      if (attempt < attempts) await sleep(RETRY_DELAY_MS);
    }
  }

  const snap = state.snapshots[kind];
  snap.error = errorMessage(lastError);
  snap.errorKind = lastError instanceof ExcelSourceError ? lastError.kind : "unknown";
  snap.errorAt = new Date().toISOString();
  snap.version++;
  console.error(
    `[오류] ${fileName} 읽기 실패 (${time()}) — ` +
      (snap.data ? `마지막 정상 데이터(${snap.data.count}건)를 계속 보여줍니다.` : "보여줄 데이터가 없습니다.") +
      `\n  ${snap.error}`,
  );
  emit(kind);
}

function scheduleReload(kind: ExcelKind) {
  clearTimeout(state.timers[kind]);
  state.timers[kind] = setTimeout(() => {
    state.loading[kind] = load(kind, MAX_ATTEMPTS).finally(() => {
      state.loading[kind] = undefined;
    });
  }, SAVE_SETTLE_MS);
}

async function startWatcher() {
  if (state.watcherStarted || !LIVE_WATCH_ENABLED) return;
  state.watcherStarted = true;

  const dir = resolveDataDir();
  // chokidar는 감시가 필요할 때만 불러옵니다 (배포 환경에서는 불러오지 않음).
  const { watch } = await import("chokidar");
  const watcher = watch(dir, {
    ignoreInitial: true,
    ignored: (p, stats) => {
      const name = path.basename(p);
      if (name.startsWith("~$")) return true; // 엑셀이 열려 있을 때 생기는 임시파일
      if (stats?.isFile()) return !/\.(xlsx|png|jpe?g|webp)$/i.test(name);
      return false;
    },
  });

  let imageTimer: ReturnType<typeof setTimeout> | undefined;
  watcher.on("all", (event, filePath) => {
    const name = path.basename(filePath).toLowerCase();
    const kind = FILE_TO_KIND[name];
    if (kind) {
      scheduleReload(kind);
    } else if (/\.(png|jpe?g|webp)$/i.test(name)) {
      // 사진이 추가·변경되면 public/images로 다시 복사하고, 사진 표시 여부를 갱신합니다.
      clearTimeout(imageTimer);
      imageTimer = setTimeout(() => {
        const copied = syncImages();
        if (copied > 0) console.log(`[사진] ${copied}개 복사 (${time()})`);
        scheduleReload("inventory");
        scheduleReload("samples");
      }, SAVE_SETTLE_MS);
    }
    void event;
  });
  watcher.on("error", (error) => console.error("[감시 오류]", error));
  console.log(`[엑셀 감시 시작] ${dir}`);
}

/** 현재 데이터. 처음이면 엑셀을 읽고 감시를 시작합니다. */
export async function getSnapshot<K extends ExcelKind>(kind: K): Promise<Snapshot<K>> {
  void startWatcher();
  const snap = state.snapshots[kind];
  // 아직 한 번도 못 읽었으면 지금 읽습니다. (실패 상태라면 3초에 한 번까지만 다시 시도)
  const neverLoaded = snap.data === null;
  const retryable =
    snap.version === 0 || (snap.errorAt !== null && Date.now() - Date.parse(snap.errorAt) > 3000);
  if (neverLoaded && retryable) {
    state.loading[kind] ??= load(kind, 1).finally(() => {
      state.loading[kind] = undefined;
    });
  }
  if (neverLoaded && state.loading[kind]) await state.loading[kind];
  return snap;
}

export async function getAllSnapshots() {
  const [inventory, samples] = await Promise.all([
    getSnapshot("inventory"),
    getSnapshot("samples"),
  ]);
  return { inventory, samples };
}

export function subscribe(listener: Listener) {
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}
