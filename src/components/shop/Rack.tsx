"use client";

import Image from "next/image";

export type RackItem = { key: string; imageUrl: string; label: string; onClick?: () => void };

/**
 * 옷걸이 봉에 옷이 걸린 장면 (참고 디자인의 첫 화면)
 * 사진 배경색(#F4F3F0)과 같은 배경 위에 그려서 사진 경계가 보이지 않게 합니다.
 */
export function Rack({ items }: { items: RackItem[] }) {
  return (
    <div className="relative">
      {/* 봉 */}
      <div className="absolute inset-x-0 top-[14px] z-10 mx-2 h-[5px] rounded-full bg-gradient-to-b from-zinc-500 to-zinc-800 shadow-sm sm:mx-6" />
      <ul className="relative flex snap-x justify-start gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:justify-center sm:gap-2">
        {items.map((item, i) => (
          <li key={item.key} className="flex shrink-0 snap-center flex-col items-center">
            <button
              type="button"
              onClick={item.onClick}
              disabled={!item.onClick}
              aria-label={item.label}
              title={item.label}
              className="group flex flex-col items-center"
            >
              <Hanger />
              <Image
                src={item.imageUrl}
                alt=""
                width={200}
                height={200}
                unoptimized
                loading="eager"
                // 옷마다 살짝 다르게 기울여 실제로 걸린 느낌을 줍니다.
                style={{ rotate: `${[-1.5, 1, -0.5, 1.5, -1, 0.5][i % 6]}deg` }}
                className="-mt-6 h-28 w-28 sm:-mt-8 origin-top object-contain transition-transform duration-500 group-hover:!rotate-0 group-hover:-translate-y-1 sm:h-40 sm:w-40"
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 옷걸이 (고리 + 어깨) */
function Hanger() {
  return (
    <svg width="64" height="34" viewBox="0 0 64 34" aria-hidden className="relative z-20 text-zinc-700">
      <path
        d="M32 2c-3 0-5 2-5 4.5S29 10 31 11l1 1.5M32 12.5 6 30h52L32 12.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
