"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useExcelLive } from "@/components/live/ExcelLiveProvider";
import { ExcelProblem } from "@/components/live/ExcelProblem";
import type { SampleItem } from "@/lib/excel/types";
import { num } from "@/lib/format";
import { simulate } from "@/lib/simulation";
import { shortCount, useNow } from "@/lib/useNow";
import { nulookConfig } from "@/nulook.config";
import { PostImage } from "./PostImage";

const { promo } = nulookConfig;
const postHref = (n: number) => `/sale?utm_source=promo&post=${n}`;

function Avatar({ size }: { size: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-brick via-amber-500 to-navy p-[2px]"
    >
      <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-zinc-900 text-white">
        <span style={{ fontSize: size / 6.5 }} className="font-extrabold tracking-widest">
          NULOOK
        </span>
      </span>
    </span>
  );
}

const ago = (ms: number) => {
  const h = Math.floor(ms / 3_600_000);
  return h >= 24 ? `${Math.floor(h / 24)}일 전` : h >= 1 ? `${h}시간 전` : "방금 전";
};

/** 가상 홍보 계정 (인스타그램 스타일, 실제 SNS와 연결되지 않음) */
export function PromoView() {
  const { samples } = useExcelLive();
  const now = useNow(4000);
  const sim = useMemo(() => (now === null ? null : simulate(now)), [now]);

  const byId = useMemo(() => new Map((samples?.data?.items ?? []).map((s) => [s.id, s])), [samples]);
  const posts = promo.posts.map((p, i) => ({
    n: i + 1,
    ...p,
    samples: p.sampleIds.map((id) => byId.get(id)).filter((s): s is SampleItem => !!s),
  }));

  return (
    <main className="mx-auto w-full max-w-xl flex-1 pb-16">
      <p className="bg-zinc-100 px-4 py-2 text-center text-xs text-zinc-500">
        ※ 데모용 가상 홍보 계정입니다. 실제 SNS와 연결되어 있지 않습니다.
      </p>
      {samples && !samples.data && (
        <div className="px-4 pt-4">
          <ExcelProblem snapshot={samples} />
        </div>
      )}

      {/* 프로필 */}
      <section className="px-4 pt-6" aria-label="계정 프로필">
        <div className="flex items-center gap-6">
          <Avatar size={84} />
          <div className="flex flex-1 justify-around text-center">
            {[
              ["게시물", String(posts.length)],
              ["팔로워", sim ? shortCount(sim.followers) : "–"],
              ["팔로잉", String(promo.following)],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-lg font-bold tabular-nums">{value}</p>
                <p className="text-xs text-zinc-600">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <h1 className="mt-3 text-sm font-semibold">
          @{promo.account} <span className="font-normal text-zinc-500">· {promo.displayName}</span>
        </h1>
        <div className="mt-1 space-y-0.5 text-sm">
          {promo.bio.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <Link href="/sale?utm_source=promo" className="font-semibold text-navy">
            nulook.kr/sale
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled className="h-8 rounded-lg bg-navy text-sm font-semibold text-white opacity-90">
            팔로우
          </button>
          <Link
            href="/sale?utm_source=promo"
            className="flex h-8 items-center justify-center rounded-lg bg-zinc-100 text-sm font-semibold hover:bg-zinc-200"
          >
            샘플세일 바로가기
          </Link>
        </div>
      </section>

      {/* 게시물 격자 */}
      <section className="mt-6 border-t border-zinc-200 pt-0.5" aria-label="게시물 목록">
        <ul className="grid grid-cols-3 gap-0.5">
          {posts.map((p) => (
            <li key={p.n}>
              <a href={`#post-${p.n}`} aria-label={`게시물 ${p.n} 보기`} className="block hover:opacity-90">
                <PostImage headline={p.headline} samples={p.samples} compact eager={p.n <= 3} />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* 피드 */}
      <section className="mt-8 space-y-8" aria-label="광고 게시물 피드">
        {posts.map((p) => {
          const stat = sim?.posts[p.n - 1];
          const postedAgo = sim ? ago(Math.max(0, sim.now - sim.start - (p.n - 1) * 60_000)) : "";
          return (
            <article key={p.n} id={`post-${p.n}`} className="scroll-mt-4 border-y border-zinc-200 sm:rounded-lg sm:border">
              <header className="flex items-center gap-2.5 px-3 py-2.5">
                <Avatar size={32} />
                <div className="leading-tight">
                  <p className="text-sm font-semibold">{promo.account}</p>
                  <p className="text-[11px] text-zinc-500">광고 · 게시물 {p.n}</p>
                </div>
              </header>

              <Link href={postHref(p.n)} aria-label={`게시물 ${p.n}: 샘플세일 바로가기`}>
                <PostImage headline={p.headline} samples={p.samples} eager={p.n === 1} />
              </Link>

              {/* 광고 바로가기 띠 */}
              <Link
                href={postHref(p.n)}
                className="flex items-center justify-between bg-brick px-3 py-2.5 text-sm font-semibold text-white hover:bg-brick/90"
              >
                샘플세일 바로가기 <span aria-hidden>›</span>
              </Link>

              <div className="px-3 pt-2.5 pb-3">
                <div className="flex gap-4 text-zinc-800" aria-hidden>
                  <Icon d="M12 21s-7-4.4-9.3-9C1 8.3 3.3 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.7 0 6 3.8 4.3 7.5C19 16.6 12 21 12 21Z" />
                  <Icon d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12Z" />
                  <Icon d="m22 3-9.5 9.5M22 3l-6.5 18-3-8.5L4 9.5 22 3Z" />
                  <span className="ml-auto">
                    <Icon d="M6 3h12v18l-6-4.5L6 21V3Z" />
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold tabular-nums">좋아요 {stat ? num(Math.floor(stat.likes)) : "–"}개</p>
                <p className="mt-1 text-sm">
                  <span className="font-semibold">{promo.account}</span> {p.caption}
                </p>
                <p className="mt-1 text-sm text-navy">#누룩샘플세일 #샘플세일 #nulook</p>
                {stat && stat.comments >= 1 && (
                  <p className="mt-1 text-sm text-zinc-500">댓글 {num(Math.floor(stat.comments))}개 모두 보기</p>
                )}
                <p className="mt-1 text-[11px] text-zinc-400">{postedAgo}</p>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} />
    </svg>
  );
}
