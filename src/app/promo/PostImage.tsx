"use client";

import Image from "next/image";
import type { SampleItem } from "@/lib/excel/types";
import { won } from "@/lib/format";

/** 광고 게시물 이미지: 샘플 사진 + 큰 문구 + 가격 태그 (엑셀 데이터로 자동 구성) */
export function PostImage({
  headline,
  samples,
  compact = false,
  eager = false,
}: {
  headline: string;
  samples: SampleItem[];
  /** 프로필 격자용 작은 버전 */
  compact?: boolean;
  /** 첫 화면에 보이는 이미지는 바로 불러오기 (LCP) */
  eager?: boolean;
}) {
  const withImage = samples.filter((s) => s.imageUrl);
  const maxPercent = samples.length ? Math.round(Math.max(...samples.map((s) => s.discountRate)) * 100) : 0;
  const minPrice = samples.length ? Math.min(...samples.map((s) => s.salePrice)) : 0;
  const size = withImage.length >= 3 ? "w-[38%]" : withImage.length === 2 ? "w-[50%]" : "w-[72%]";

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-paper">
      {/* 사진 */}
      <div className="absolute inset-x-0 bottom-[6%] flex items-end justify-center">
        {withImage.map((s, i) => (
          <Image
            key={s.id}
            src={s.imageUrl!}
            alt=""
            width={200}
            height={200}
            unoptimized
            loading={eager ? "eager" : "lazy"}
            className={`${size} object-contain ${withImage.length > 1 ? (i % 2 ? "-ml-[6%] translate-y-[4%]" : "-ml-[6%] first:ml-0") : ""}`}
          />
        ))}
      </div>

      {/* 문구 */}
      <p
        className={`absolute top-[6%] left-[6%] font-extrabold leading-[1.05] whitespace-pre-line text-zinc-900 ${
          compact ? "text-[11px] sm:text-sm" : "text-2xl sm:text-3xl"
        }`}
      >
        {headline}
      </p>

      {/* 가격 태그 */}
      {samples.length > 0 && !compact && (
        <div className="absolute top-[6%] right-[6%] flex h-16 w-16 flex-col items-center justify-center rounded-full bg-brick text-white shadow sm:h-20 sm:w-20">
          <span className="text-[10px] sm:text-xs">최대</span>
          <span className="text-lg leading-none font-extrabold sm:text-2xl">{maxPercent}%</span>
        </div>
      )}
      {samples.length > 0 && !compact && (
        <p className="absolute bottom-[4%] left-[6%] rounded-sm bg-white/90 px-2 py-0.5 text-xs font-semibold text-zinc-800">
          {won(minPrice)}부터
        </p>
      )}
      <p className={`absolute right-[5%] bottom-[4%] font-bold tracking-[0.25em] text-zinc-400 ${compact ? "text-[7px]" : "text-[10px]"}`}>
        NULOOK
      </p>
    </div>
  );
}
