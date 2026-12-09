"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { daysLeft, isExpired, kstDatePlus } from "@/lib/buyer-scope";
import type { BuyerActivity } from "@/lib/buyer-activity";
import type { BuyerOrder } from "@/lib/buyer-orders";
import type { Buyer } from "@/lib/buyers";

type State =
  { status: "loading" } | { status: "ok"; editable: boolean; buyers: Buyer[] } | { status: "error"; message: string };

/** 공개 범위·유효기간 입력값. categories 빈 배열 = 전체, expiresAt "" = 기한 없음 */
type Scope = { categories: string[]; expiresAt: string };

const EMPTY_SCOPE: Scope = { categories: [], expiresAt: "" };

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("ko-KR", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "-";


const scopeOf = (b: Buyer): Scope => ({
  categories: b.categories ?? [],
  expiresAt: b.expiresAt ?? "",
});

const scopeBody = (s: Scope) => ({
  categories: s.categories.length ? s.categories : null,
  expiresAt: s.expiresAt || null,
});

function expiryText(b: Buyer) {
  if (!b.expiresAt) return "기한 없음";
  const d = daysLeft(b.expiresAt);
  if (d < 0) return `${b.expiresAt} 만료`;
  return `${b.expiresAt}까지 (${d === 0 ? "오늘까지" : `${d}일 남음`})`;
}

/** 바이어 한 명의 관심 기록: 많이 본 상품 순 */
function Interest({ activity, orders }: { activity: BuyerActivity | undefined; orders: number }) {
  const [open, setOpen] = useState(false);
  const styles = Object.values(activity?.styles ?? {}).sort(
    (a, b) => b.views - a.views || b.lastAt.localeCompare(a.lastAt),
  );
  const exports = activity?.exports ?? 0;
  if (styles.length === 0 && exports === 0 && orders === 0) {
    return <p className="mt-1 text-xs text-zinc-400">아직 열어 본 상품이 없어요.</p>;
  }
  const shown = open ? styles : styles.slice(0, 3);
  return (
    <div className="mt-2 rounded-md bg-zinc-50 p-2.5 text-xs">
      <p className="text-zinc-600">
        관심 상품 <b className="text-zinc-900">{styles.length}</b>개{exports > 0 && <> · 라인시트 엑셀 {exports}회</>}
        {orders > 0 && <> · 오더 요청 {orders}건</>}
      </p>
      {shown.length > 0 && (
        <ol className="mt-1.5 space-y-1">
          {shown.map((s) => (
            <li key={s.styleId} className="flex items-baseline gap-2">
              <a
                href={`/stock?style=${encodeURIComponent(s.styleId)}`}
                className="min-w-0 truncate font-medium text-zinc-900 hover:underline"
              >
                {s.name}
              </a>
              <span className="shrink-0 text-zinc-500">{s.category}</span>
              <span className="ml-auto shrink-0 tabular-nums text-navy">{s.views}회</span>
              <span className="w-20 shrink-0 text-right text-zinc-400">{when(s.lastAt)}</span>
            </li>
          ))}
        </ol>
      )}
      {styles.length > 3 && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1.5 text-navy hover:underline">
          {open ? "접기" : `${styles.length - 3}개 더 보기`}
        </button>
      )}
    </div>
  );
}

/** 공개 카테고리 + 유효기간 고르기 (만들 때·고칠 때 같이 씀) */
function ScopeFields({
  value,
  onChange,
  categories,
  requireExpiry = false,
}: {
  value: Scope;
  onChange: (s: Scope) => void;
  categories: string[];
  /** 배포 사이트(서명 링크)는 유효기간이 꼭 있어야 합니다 */
  requireExpiry?: boolean;
}) {
  const all = value.categories.length === 0;
  // 엑셀에서 카테고리가 사라졌어도 저장된 값은 보이게 합니다.
  const options = [...new Set([...categories, ...value.categories])];
  const toggle = (c: string) =>
    onChange({
      ...value,
      categories: value.categories.includes(c) ? value.categories.filter((x) => x !== c) : [...value.categories, c],
    });
  const presets: [string, string][] = [
    ...(requireExpiry ? [] : ([["기한 없음", ""]] as [string, string][])),
    ["7일", kstDatePlus(7)],
    ["30일", kstDatePlus(30)],
    ["90일", kstDatePlus(90)],
  ];

  return (
    <div className="space-y-3 text-sm">
      <fieldset>
        <legend className="font-medium text-zinc-800">보여 줄 카테고리</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...value, categories: [] })}
            aria-pressed={all}
            className={`rounded-full border px-3 py-1 ${all ? "border-navy bg-navy text-white" : "border-zinc-300 hover:border-navy"}`}
          >
            전체
          </button>
          {options.map((c) => {
            const on = value.categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggle(c)}
                aria-pressed={on}
                className={`rounded-full border px-3 py-1 ${on ? "border-navy bg-navy-light text-navy" : "border-zinc-300 hover:border-navy"}`}
              >
                {on ? "✓ " : ""}
                {c}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {all
            ? "모든 카테고리를 볼 수 있어요."
            : `${value.categories.join(", ")}만 볼 수 있어요. 오더 요청도 이 카테고리만 받습니다.`}
        </p>
      </fieldset>

      <fieldset>
        <legend className="font-medium text-zinc-800">유효기간</legend>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {presets.map(([label, date]) => {
            const on = value.expiresAt === date;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onChange({ ...value, expiresAt: date })}
                aria-pressed={on}
                className={`rounded-full border px-3 py-1 ${on ? "border-navy bg-navy text-white" : "border-zinc-300 hover:border-navy"}`}
              >
                {label}
              </button>
            );
          })}
          <label className="flex items-center gap-1.5 text-xs text-zinc-600">
            직접:
            <input
              type="date"
              value={value.expiresAt}
              min={kstDatePlus(0)}
              max={requireExpiry ? kstDatePlus(365) : undefined}
              required={requireExpiry}
              onChange={(e) => onChange({ ...value, expiresAt: e.target.value })}
              className="h-8 rounded-md border border-zinc-300 px-2 text-sm"
            />
          </label>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {!value.expiresAt
            ? requireExpiry
              ? "유효기간을 골라 주세요."
              : "직접 차단하기 전까지 계속 쓸 수 있어요."
            : daysLeft(value.expiresAt) < 0
              ? "이미 지난 날짜예요. 이대로 저장하면 링크가 닫힌 상태로 남아요."
              : `${value.expiresAt} 하루가 끝나면 링크가 자동으로 닫혀요.`}
        </p>
      </fieldset>
    </div>
  );
}

/** 배포 사이트에서 만든 서명 링크는 서버에 남지 않아, 만든 관리자의 브라우저에만 기록해 둡니다. */
type SignedRecord = {
  name: string;
  link: string;
  categories: string[] | null;
  expiresAt: string;
  createdAt: string;
};
const SIGNED_KEY = "nulook:signed-buyer-links";

function readSigned(): SignedRecord[] {
  try {
    const v = JSON.parse(localStorage.getItem(SIGNED_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * 바이어 링크 관리 — 재고 카탈로그(/stock)를 볼 수 있는 링크를 바이어별로 만들고 차단합니다.
 * 링크마다 보여 줄 카테고리와 유효기간을 정할 수 있습니다.
 * (단가·재고금액·보관위치는 바이어에게 보이지 않음)
 */
export function BuyerLinksPanel() {
  const { inventory } = useExcelLive();
  const categories = useMemo(
    () => [...new Set((inventory?.data?.items ?? []).map((i) => i.category))].filter(Boolean),
    [inventory],
  );

  const [state, setState] = useState<State>({ status: "loading" });
  const [name, setName] = useState("");
  const [newScope, setNewScope] = useState<Scope>(EMPTY_SCOPE);
  const [showNewScope, setShowNewScope] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; scope: Scope } | null>(null);
  const [activity, setActivity] = useState<Record<string, BuyerActivity>>({});
  const [orderCounts, setOrderCounts] = useState<Record<string, number>>({});
  const [signed, setSigned] = useState<SignedRecord[]>([]);

  useEffect(() => {
    setSigned(readSigned()); // eslint-disable-line react-hooks/set-state-in-effect -- 브라우저 저장소는 화면에서만 읽을 수 있음
  }, []);
  const saveSigned = (list: SignedRecord[]) => {
    setSigned(list);
    try {
      localStorage.setItem(SIGNED_KEY, JSON.stringify(list.slice(0, 200)));
    } catch {
      // 저장 못 해도 링크는 이미 복사됨
    }
  };
  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((id) => (id === key ? null : id)), 2000);
    } catch {
      setMessage("복사하지 못했습니다. 링크를 직접 선택해서 복사해 주세요.");
    }
  };

  // 링크에 쓸 사이트 주소: 서버가 알려 준 대표 주소 (없으면 지금 연 주소)
  const [publicOrigin, setPublicOrigin] = useState<string | null>(null);
  const origin = () => publicOrigin ?? window.location.origin;
  const linkOf = (b: Buyer) => `${origin()}/b/${b.token}`;
  /** 예전에 다른 주소로 기록된 링크도 대표 주소로 바꿔 보여 줍니다. */
  const withOrigin = (link: string) => {
    try {
      return `${origin()}${new URL(link).pathname}`;
    } catch {
      return link;
    }
  };

  const load = useCallback(async () => {
    try {
      const body = await (await fetch("/api/admin/buyers", { cache: "no-store" })).json();
      if (body.ok) setPublicOrigin(body.publicOrigin ?? null);
      setState(
        body.ok
          ? { status: "ok", editable: body.editable, buyers: body.buyers }
          : { status: "error", message: body.error },
      );
      // 관심 기록·오더 건수 (없어도 목록은 보여 줍니다)
      const [act, ord] = await Promise.all([
        fetch("/api/admin/buyer-activity", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => null),
        fetch("/api/buyer-orders", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => null),
      ]);
      if (act?.ok) setActivity(act.activity);
      if (ord?.ok) {
        const counts: Record<string, number> = {};
        for (const o of ord.orders as BuyerOrder[]) counts[o.buyerId] = (counts[o.buyerId] ?? 0) + 1;
        setOrderCounts(counts);
      }
    } catch {
      setState({
        status: "error",
        message: "바이어 링크 목록을 불러오지 못했습니다.",
      });
    }
  }, []);

  useEffect(() => {
    void load(); // eslint-disable-line react-hooks/set-state-in-effect -- 처음 한 번 서버에서 목록을 불러옵니다
  }, [load]);

  const copy = async (b: Buyer) => {
    try {
      await navigator.clipboard.writeText(linkOf(b));
      setCopiedId(b.id);
      setTimeout(() => setCopiedId((id) => (id === b.id ? null : id)), 2000);
    } catch {
      setMessage("복사하지 못했습니다. 링크를 직접 선택해서 복사해 주세요.");
    }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/buyers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...scopeBody(formScope) }),
      });
      const body = await res.json();
      if (!body.ok) {
        setMessage(body.error);
        return;
      }
      if (state.status === "ok" && !state.editable) {
        const b = body.buyer as Buyer;
        saveSigned([
          {
            name: b.name,
            link: linkOf(b),
            categories: b.categories ?? null,
            expiresAt: b.expiresAt ?? "",
            createdAt: b.createdAt,
          },
          ...signed,
        ]);
      }
      setName("");
      setNewScope(EMPTY_SCOPE);
      setShowNewScope(false);
      await load();
      await copy(body.buyer);
      setMessage(`'${body.buyer.name}' 링크를 만들고 복사했어요. 바이어에게 전달해 주세요.`);
    } finally {
      setBusy(false);
    }
  };

  const saveScope = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/buyers/${encodeURIComponent(editing.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scopeBody(editing.scope)),
      });
      const body = await res.json().catch(() => ({ ok: false, error: "저장하지 못했습니다." }));
      setMessage(
        body.ok ? `'${body.buyer.name}' 설정을 저장했어요. 바이어 화면은 새로 고침하면 바뀝니다.` : body.error,
      );
      if (body.ok) setEditing(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const act = async (b: Buyer, action: "revoke" | "restore" | "delete") => {
    if (
      action === "delete" &&
      !window.confirm(`'${b.name}' 링크를 삭제할까요? 이 링크로는 더 이상 들어올 수 없습니다.`)
    )
      return;
    const res = await fetch(`/api/admin/buyers/${encodeURIComponent(b.id)}`, {
      method: action === "delete" ? "DELETE" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: action === "delete" ? undefined : JSON.stringify({ revoked: action === "revoke" }),
    });
    const body = await res.json().catch(() => ({ ok: false, error: "처리하지 못했습니다." }));
    setMessage(body.ok ? null : body.error);
    await load();
  };

  const signedMode = state.status === "ok" && !state.editable;
  // 배포 사이트는 유효기간이 꼭 필요해서 기본 30일로 시작합니다.
  const formScope = signedMode && !newScope.expiresAt ? { ...newScope, expiresAt: kstDatePlus(30) } : newScope;

  if (state.status === "loading") return <p className="mt-10 text-center text-zinc-500">바이어 링크를 불러오는 중…</p>;
  if (state.status === "error")
    return <p className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{state.message}</p>;

  return (
    <section className="mt-6 space-y-5" aria-label="바이어 링크 관리">
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700">
        <p className="font-semibold text-zinc-900">바이어에게 재고 카탈로그 보여주기</p>
        <p className="mt-1">
          바이어마다 링크를 따로 만들어 전달하세요. 링크를 연 사람만 <b>재고 카탈로그</b>(컬러·사이즈별 수량)를 볼 수
          있고, 단가·재고금액·보관위치는 보이지 않습니다. 링크마다 <b>보여 줄 카테고리</b>와 <b>유효기간</b>을 정할 수
          있고, 거래가 끝나면 그 바이어의 링크만 <b>차단</b>하면 됩니다. 바이어가 <b>열어 본 상품</b>도 링크마다 보여
          드려요.
        </p>
      </div>

      {signedMode && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">배포 사이트에서 만드는 링크</p>
          <p className="mt-1">
            링크 안에 이름·카테고리·유효기간이 담겨 있어 저장 공간 없이 동작합니다. 대신 서버에 목록이 남지 않아{" "}
            <b>링크 하나만 골라 차단할 수는 없고</b>, 유효기간이 끝나면 자동으로 닫힙니다(최대 1년). 급하게 모든 링크를
            막으려면 Vercel의 <code>ADMIN_PASSWORD</code>를 바꾸고 다시 배포하세요.
          </p>
        </div>
      )}

      <form onSubmit={create} className="space-y-3 rounded-lg border border-zinc-200 p-4">
        <div className="flex flex-wrap gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="바이어(거래처) 이름 예: ABC트레이딩 김과장"
            aria-label="바이어 이름"
            maxLength={40}
            className="h-10 min-w-0 flex-1 rounded-md border border-zinc-300 px-3 text-sm sm:max-w-sm"
          />
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="h-10 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-navy-dark disabled:opacity-50"
          >
            {busy ? "만드는 중…" : "링크 만들기"}
          </button>
        </div>
        {signedMode || showNewScope ? (
          <ScopeFields value={formScope} onChange={setNewScope} categories={categories} requireExpiry={signedMode} />
        ) : (
          <button type="button" onClick={() => setShowNewScope(true)} className="text-sm text-navy hover:underline">
            + 카테고리·유효기간 정하기 <span className="text-zinc-500">(정하지 않으면 전체 · 기한 없음)</span>
          </button>
        )}
      </form>

      {message && (
        <p role="status" className="text-sm text-navy">
          {message}
        </p>
      )}

      {signedMode && signed.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-zinc-800">
            이 브라우저에서 만든 링크{" "}
            <span className="font-normal text-zinc-500">· 다른 컴퓨터에서는 보이지 않아요</span>
          </p>
          <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
            {signed.map((r, i) => {
              const expired = isExpired(r);
              const key = `signed-${i}`;
              return (
                <li key={key} className={`flex flex-wrap items-center gap-3 p-4 ${expired ? "bg-zinc-50" : ""}`}>
                  <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                    <p className="flex items-center gap-2 font-medium">
                      {r.name}
                      {expired ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800">기간 만료</span>
                      ) : (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                          사용 중
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-600">
                      공개: {r.categories?.length ? r.categories.join(", ") : "전체 카테고리"} · 기한:{" "}
                      {expiryText({ expiresAt: r.expiresAt } as Buyer)} · 만든 날 {when(r.createdAt)}
                    </p>
                    {!expired && <p className="mt-1 truncate font-mono text-xs text-zinc-400 select-all">{withOrigin(r.link)}</p>}
                  </div>
                  <div className="flex gap-2 text-sm">
                    {!expired && (
                      <button
                        type="button"
                        onClick={() => copyText(key, withOrigin(r.link))}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 hover:border-zinc-900"
                      >
                        {copiedId === key ? "복사됨 ✓" : "링크 복사"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => saveSigned(signed.filter((_, j) => j !== i))}
                      className="rounded-md px-2 py-1.5 text-zinc-500 hover:bg-zinc-100"
                      title="이 목록에서만 지웁니다. 링크는 유효기간까지 계속 열립니다."
                    >
                      목록에서 지우기
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {state.buyers.length === 0 ? (
        signedMode ? null : (
          <p className="py-8 text-center text-sm text-zinc-500">아직 만든 바이어 링크가 없습니다.</p>
        )
      ) : (
        <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {state.buyers.map((b) => {
            const revoked = !!b.revokedAt;
            const expired = !revoked && isExpired(b);
            const usable = !revoked && !expired;
            const isEditing = editing?.id === b.id;
            return (
              <li key={b.id} className={`p-4 ${usable ? "" : "bg-zinc-50"}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                    <p className="flex items-center gap-2 font-medium">
                      {b.name}
                      {revoked ? (
                        <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[11px] text-zinc-600">차단됨</span>
                      ) : expired ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800">기간 만료</span>
                      ) : (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                          사용 중
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-600">
                      공개: {b.categories?.length ? b.categories.join(", ") : "전체 카테고리"} · 기한: {expiryText(b)}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      만든 날 {when(b.createdAt)} · 마지막 접속 {when(b.lastSeenAt)} · 접속 {b.visits}회
                    </p>
                    {usable && <p className="mt-1 truncate font-mono text-xs text-zinc-400 select-all">{linkOf(b)}</p>}
                    {expired && (
                      <p className="mt-1 text-xs text-amber-800">유효기간을 늘리면 같은 링크를 다시 쓸 수 있어요.</p>
                    )}
                    <Interest activity={activity[b.id]} orders={orderCounts[b.id] ?? 0} />
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    {usable && (
                      <button
                        type="button"
                        onClick={() => copy(b)}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 hover:border-zinc-900"
                      >
                        {copiedId === b.id ? "복사됨 ✓" : "링크 복사"}
                      </button>
                    )}
                    {state.editable && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditing(isEditing ? null : { id: b.id, scope: scopeOf(b) })}
                          aria-expanded={isEditing}
                          className="rounded-md border border-zinc-300 px-3 py-1.5 hover:border-zinc-900"
                        >
                          설정
                        </button>
                        <button
                          type="button"
                          onClick={() => act(b, revoked ? "restore" : "revoke")}
                          className="rounded-md border border-zinc-300 px-3 py-1.5 hover:border-zinc-900"
                        >
                          {revoked ? "다시 허용" : "차단"}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(b, "delete")}
                          className="rounded-md px-2 py-1.5 text-red-700 hover:bg-red-50"
                        >
                          삭제
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {isEditing && editing && (
                  <div className="mt-3 rounded-lg border border-zinc-200 bg-white p-4">
                    <ScopeFields
                      value={editing.scope}
                      onChange={(scope) => setEditing({ id: b.id, scope })}
                      categories={categories}
                    />
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={saveScope}
                        className="h-9 rounded-md bg-navy px-4 text-sm font-medium text-white hover:bg-navy-dark disabled:opacity-50"
                      >
                        저장
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className="h-9 px-3 text-sm text-zinc-600">
                        취소
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
