"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Buyer } from "@/lib/buyers";

type State =
  | { status: "loading" }
  | { status: "ok"; editable: boolean; buyers: Buyer[] }
  | { status: "error"; message: string };

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    : "-";

const linkOf = (b: Buyer) => `${window.location.origin}/b/${b.token}`;

/**
 * 바이어 링크 관리 — 재고 카탈로그(/stock)를 볼 수 있는 링크를 바이어별로 만들고 차단합니다.
 * 링크를 받은 사람만 카탈로그에 들어갈 수 있습니다. (단가·재고금액·보관위치는 바이어에게 보이지 않음)
 */
export function BuyerLinksPanel() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await (await fetch("/api/admin/buyers", { cache: "no-store" })).json();
      setState(body.ok ? { status: "ok", editable: body.editable, buyers: body.buyers } : { status: "error", message: body.error });
    } catch {
      setState({ status: "error", message: "바이어 링크 목록을 불러오지 못했습니다." });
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
        body: JSON.stringify({ name }),
      });
      const body = await res.json();
      if (!body.ok) {
        setMessage(body.error);
        return;
      }
      setName("");
      await load();
      await copy(body.buyer);
      setMessage(`'${body.buyer.name}' 링크를 만들고 복사했어요. 바이어에게 전달해 주세요.`);
    } finally {
      setBusy(false);
    }
  };

  const act = async (b: Buyer, action: "revoke" | "restore" | "delete") => {
    if (action === "delete" && !window.confirm(`'${b.name}' 링크를 삭제할까요? 이 링크로는 더 이상 들어올 수 없습니다.`)) return;
    const res = await fetch(`/api/admin/buyers/${encodeURIComponent(b.id)}`, {
      method: action === "delete" ? "DELETE" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: action === "delete" ? undefined : JSON.stringify({ revoked: action === "revoke" }),
    });
    const body = await res.json().catch(() => ({ ok: false, error: "처리하지 못했습니다." }));
    setMessage(body.ok ? null : body.error);
    await load();
  };

  if (state.status === "loading") return <p className="mt-10 text-center text-zinc-500">바이어 링크를 불러오는 중…</p>;
  if (state.status === "error")
    return <p className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{state.message}</p>;

  return (
    <section className="mt-6 space-y-5" aria-label="바이어 링크 관리">
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700">
        <p className="font-semibold text-zinc-900">바이어에게 재고 카탈로그 보여주기</p>
        <p className="mt-1">
          바이어마다 링크를 따로 만들어 전달하세요. 링크를 연 사람만 <b>재고 카탈로그</b>(컬러·사이즈별 수량)를 볼 수 있고,
          단가·재고금액·보관위치는 보이지 않습니다. 거래가 끝나면 그 바이어의 링크만 <b>차단</b>하면 됩니다.
        </p>
      </div>

      {state.editable ? (
        <form onSubmit={create} className="flex flex-wrap gap-2">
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
        </form>
      ) : (
        <p className="rounded-lg border border-zinc-200 p-4 text-sm text-zinc-600">
          배포 환경에서는 여기서 링크를 만들 수 없습니다. 환경변수 <code>BUYER_LINKS</code>에 등록된 링크만 보입니다.
        </p>
      )}

      {message && (
        <p role="status" className="text-sm text-navy">
          {message}
        </p>
      )}

      {state.buyers.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">아직 만든 바이어 링크가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          {state.buyers.map((b) => {
            const revoked = !!b.revokedAt;
            return (
              <li key={b.id} className={`flex flex-wrap items-center gap-3 p-4 ${revoked ? "bg-zinc-50" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {b.name}
                    {revoked ? (
                      <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[11px] text-zinc-600">차단됨</span>
                    ) : (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">사용 중</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    만든 날 {when(b.createdAt)} · 마지막 접속 {when(b.lastSeenAt)} · 접속 {b.visits}회
                  </p>
                  {!revoked && (
                    <p className="mt-1 truncate font-mono text-xs text-zinc-400 select-all">{linkOf(b)}</p>
                  )}
                </div>
                <div className="flex gap-2 text-sm">
                  {!revoked && (
                    <button type="button" onClick={() => copy(b)} className="rounded-md border border-zinc-300 px-3 py-1.5 hover:border-zinc-900">
                      {copiedId === b.id ? "복사됨 ✓" : "링크 복사"}
                    </button>
                  )}
                  {state.editable && (
                    <>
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
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
