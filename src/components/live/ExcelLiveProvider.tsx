"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { ExcelKind, Snapshot } from "@/lib/excel/store";
import type { InventoryItem, SampleItem } from "@/lib/excel/types";

/** 연결 방식: 실시간(SSE) / 3초 자동 조회 / 실시간 꺼짐(배포 환경) */
export type LiveMode = "connecting" | "live" | "polling" | "static";

export type LastUpdate = {
  kind: ExcelKind;
  at: number;
  added: number;
  changed: number;
  removed: number;
};

type Snapshots = { inventory?: Snapshot<"inventory">; samples?: Snapshot<"samples"> };

type LiveContextValue = {
  inventory?: Snapshot<"inventory">;
  samples?: Snapshot<"samples">;
  mode: LiveMode;
  lastUpdate: LastUpdate | null;
  dismissUpdate: () => void;
  /** 방금 추가·수정된 행인지 (2초간 true) */
  isHighlighted: (kind: ExcelKind, key: string) => boolean;
  /** 새 구매 문의가 들어올 때마다 1씩 증가 (문의 목록 다시 불러오기용) */
  ordersVersion: number;
  /** 바이어 오더 요청이 들어오거나 바뀔 때마다 1씩 증가 (관리자 화면용) */
  buyerOrdersVersion: number;
  /** 보는 사람: 관리자 / 바이어 링크 / 손님. 확인 전에는 null */
  role: ViewerRole | null;
  /** 관리자 로그인 여부. 확인 전에는 null */
  isAdmin: boolean | null;
};

export type ViewerRole = "admin" | "buyer" | "guest";

const LiveContext = createContext<LiveContextValue | null>(null);

const HIGHLIGHT_MS = 2000;
const POLL_MS = 3000;

export const itemKey = {
  inventory: (item: InventoryItem) => item.code,
  samples: (item: SampleItem) => item.id,
};

function keyOf(kind: ExcelKind, item: InventoryItem | SampleItem) {
  return kind === "inventory"
    ? itemKey.inventory(item as InventoryItem)
    : itemKey.samples(item as SampleItem);
}

/** 이전/새 데이터를 비교해 추가·수정·삭제된 행을 찾습니다. */
function diff(kind: ExcelKind, prev: Snapshot | undefined, next: Snapshot) {
  const before = new Map<string, string>();
  for (const item of prev?.data?.items ?? []) before.set(keyOf(kind, item), JSON.stringify(item));
  const touched: string[] = [];
  let added = 0;
  let changed = 0;
  const seen = new Set<string>();
  for (const item of next.data?.items ?? []) {
    const key = keyOf(kind, item);
    seen.add(key);
    const old = before.get(key);
    if (old === undefined) {
      added++;
      touched.push(key);
    } else if (old !== JSON.stringify(item)) {
      changed++;
      touched.push(key);
    }
  }
  let removed = 0;
  for (const key of before.keys()) if (!seen.has(key)) removed++;
  return { touched, added, changed, removed };
}

export function ExcelLiveProvider({ children }: { children: ReactNode }) {
  const [snapshots, setSnapshots] = useState<Snapshots>({});
  const [mode, setMode] = useState<LiveMode>("connecting");
  const [lastUpdate, setLastUpdate] = useState<LastUpdate | null>(null);
  const [highlights, setHighlights] = useState<Record<string, number>>({});
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [buyerOrdersVersion, setBuyerOrdersVersion] = useState(0);
  const [role, setRoleState] = useState<ViewerRole | null>(null);
  const roleRef = useRef<ViewerRole>("guest");
  const setRole = useCallback((next: ViewerRole) => {
    roleRef.current = next;
    setRoleState(next);
  }, []);
  const snapshotsRef = useRef<Snapshots>({});

  /** 새 데이터를 받았을 때: 비교 → 강조·알림 → 저장 */
  const apply = useCallback((next: Snapshot, isInitial: boolean) => {
    const kind = next.kind;
    const prev = snapshotsRef.current[kind];
    snapshotsRef.current = { ...snapshotsRef.current, [kind]: next };
    setSnapshots(snapshotsRef.current);

    // 첫 데이터이거나, 읽기에 실패해 데이터가 그대로인 경우는 강조하지 않습니다.
    if (isInitial || !prev?.data || !next.data || prev.data.readAt === next.data.readAt) return;

    const { touched, added, changed, removed } = diff(kind, prev, next);
    setLastUpdate({ kind, at: Date.now(), added, changed, removed });
    if (touched.length > 0) {
      const until = Date.now() + HIGHLIGHT_MS;
      setHighlights((h) => {
        const copy = { ...h };
        for (const key of touched) copy[`${kind}:${key}`] = until;
        return copy;
      });
    }
  }, []);

  // 강조가 끝난 행 정리
  useEffect(() => {
    const keys = Object.keys(highlights);
    if (keys.length === 0) return;
    const nextExpiry = Math.min(...Object.values(highlights));
    const timer = setTimeout(
      () => {
        const now = Date.now();
        setHighlights((h) => Object.fromEntries(Object.entries(h).filter(([, t]) => t > now)));
      },
      Math.max(0, nextExpiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [highlights]);

  useEffect(() => {
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let received = false;
    let closed = false;

    /** SSE가 안 되면 3초마다 API를 조회합니다. */
    const startPolling = () => {
      if (pollTimer || closed) return;
      setMode("polling");
      const poll = async () => {
        // 재고는 관리자와 바이어 링크만 받을 수 있습니다.
        const kinds = roleRef.current === "guest" ? (["samples"] as const) : (["inventory", "samples"] as const);
        for (const kind of kinds) {
          try {
            const res = await fetch(`/api/${kind}`, { cache: "no-store" });
            const body = await res.json();
            const prev = snapshotsRef.current[kind];
            const next: Snapshot = body.ok
              ? {
                  kind,
                  data: body,
                  error: body.error ?? null,
                  errorKind: body.errorKind ?? null,
                  errorAt: null,
                  version: body.version,
                }
              : { kind, data: prev?.data ?? null, error: body.error, errorKind: body.errorKind ?? "unknown", errorAt: null, version: -1 };
            if (
              prev?.data?.readAt !== next.data?.readAt ||
              prev?.error !== next.error ||
              !prev
            ) {
              apply(next, !prev);
            }
          } catch {
            // 서버가 잠깐 꺼져 있으면 다음 주기에 다시 시도
          }
        }
      };
      void (async () => {
        try {
          const session = await (await fetch("/api/admin/session", { cache: "no-store" })).json();
          setRole(session.role === "admin" || session.role === "buyer" ? session.role : "guest");
        } catch {
          setRole("guest");
        }
        void poll();
      })();
      pollTimer = setInterval(poll, POLL_MS);
    };

    const es = new EventSource("/api/events");
    es.addEventListener("snapshot", (e) => {
      const body = JSON.parse((e as MessageEvent).data) as {
        live: boolean;
        role: ViewerRole;
        /** 관리자와 바이어 링크에게만 옵니다 */
        inventory?: Snapshot<"inventory">;
        samples: Snapshot<"samples">;
      };
      const first = !received;
      received = true;
      setRole(body.role);
      // 재연결로 다시 받은 snapshot은 그 사이 바뀐 내용을 강조하기 위해 update처럼 비교합니다.
      if (body.inventory) {
        apply(body.inventory, first && !snapshotsRef.current.inventory);
      } else if (snapshotsRef.current.inventory) {
        // 바이어 링크가 차단되는 등 권한이 없어지면 갖고 있던 재고 데이터도 지웁니다.
        const { inventory: _removed, ...rest } = snapshotsRef.current; // eslint-disable-line @typescript-eslint/no-unused-vars
        snapshotsRef.current = rest;
        setSnapshots(rest);
      }
      apply(body.samples, first && !snapshotsRef.current.samples);
      if (body.live) {
        setMode("live");
      } else {
        es.close(); // 배포 환경: 실시간 감시 없음
        setMode("static");
      }
    });
    es.addEventListener("update", (e) => {
      apply(JSON.parse((e as MessageEvent).data) as Snapshot, false);
    });
    es.addEventListener("orders", () => setOrdersVersion((v) => v + 1));
    es.addEventListener("buyerOrders", () => setBuyerOrdersVersion((v) => v + 1));
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED || !received) {
        // 한 번도 연결되지 않았거나 완전히 끊긴 경우 → 자동 조회로 대신합니다.
        es.close();
        startPolling();
      }
      // 그 외(일시적 끊김)에는 EventSource가 스스로 다시 연결합니다.
    };

    return () => {
      closed = true;
      es.close();
      clearInterval(pollTimer);
    };
  }, [apply, setRole]);

  const isHighlighted = useCallback(
    (kind: ExcelKind, key: string) => (highlights[`${kind}:${key}`] ?? 0) > Date.now(),
    [highlights],
  );

  const value = useMemo<LiveContextValue>(
    () => ({
      inventory: snapshots.inventory,
      samples: snapshots.samples,
      mode,
      lastUpdate,
      dismissUpdate: () => setLastUpdate(null),
      isHighlighted,
      ordersVersion,
      buyerOrdersVersion,
      role,
      isAdmin: role === null ? null : role === "admin",
    }),
    [snapshots, mode, lastUpdate, isHighlighted, ordersVersion, buyerOrdersVersion, role],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useExcelLive() {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useExcelLive는 ExcelLiveProvider 안에서만 쓸 수 있습니다.");
  return ctx;
}
