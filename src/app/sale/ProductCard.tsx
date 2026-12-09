"use client";

import Image from "next/image";
import type { SampleItem } from "@/lib/excel/types";
import { won } from "@/lib/format";
import { isSoldOut, LOW_LEFT } from "@/lib/sale";

export function ProductCard({
  item,
  highlighted,
  onOpen,
  eager = false,
}: {
  item: SampleItem;
  /** 첫 줄 상품은 바로 불러옵니다 (화면에 처음 보이는 사진) */
  eager?: boolean;
  highlighted: boolean;
  onOpen: () => void;
}) {
  const soldOut = isSoldOut(item);
  const reserved = item.status === "예약중";
  const percent = Math.round(item.discountRate * 100);

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`group block w-full rounded-lg text-left transition-shadow duration-700 ${
          highlighted ? "ring-4 ring-yellow-300" : ""
        }`}
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-paper">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={`${item.name} ${item.color}`}
              width={200}
              height={200}
              unoptimized
              loading={eager ? "eager" : "lazy"}
              className={`absolute inset-0 m-auto h-[85%] w-[85%] object-contain transition-transform duration-500 group-hover:scale-105 ${
                soldOut ? "opacity-40 grayscale" : ""
              }`}
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-xs text-zinc-400">사진 준비 중</span>
          )}

          {/* 뱃지 */}
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {!soldOut && percent > 0 && (
              <span className="rounded-sm bg-brick px-1.5 py-0.5 text-xs font-bold text-white">{percent}%</span>
            )}
            {reserved && !soldOut && (
              <span className="rounded-sm bg-zinc-900 px-1.5 py-0.5 text-[11px] font-medium text-white">예약중</span>
            )}
          </div>
          {soldOut && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="border-y border-zinc-900 px-3 py-1 text-sm font-bold tracking-[0.3em] text-zinc-900">
                SOLD OUT
              </span>
            </span>
          )}
        </div>

        <div className={`mt-2.5 space-y-0.5 px-0.5 ${soldOut ? "opacity-50" : ""}`}>
          <p className="truncate text-sm font-medium text-zinc-900">{item.name}</p>
          <p className="text-xs text-zinc-500">
            {item.color} / {item.size}
          </p>
          <p className="pt-1 text-xs text-zinc-400 line-through">{won(item.listPrice)}</p>
          <p className="flex items-baseline gap-1.5">
            {percent > 0 && <span className="text-sm font-bold text-brick">{percent}%</span>}
            <span className="text-base font-bold text-zinc-900">{won(item.salePrice)}</span>
          </p>
          {!soldOut &&
            (item.qty <= LOW_LEFT ? (
              <p className="text-xs font-bold text-brick">단 {item.qty}개 남음</p>
            ) : (
              <p className="text-xs text-zinc-500">남은 수량 {item.qty}개</p>
            ))}
        </div>
      </button>
    </li>
  );
}
