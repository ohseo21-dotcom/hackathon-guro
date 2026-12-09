"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * 공통 모달 (브라우저 기본 <dialog> 사용: Esc로 닫기, 포커스 가두기 지원)
 * 바깥 어두운 영역을 클릭해도 닫힙니다.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** md: 사진 크게 보기 등 / lg: 상품 상세처럼 두 칸 구성 */
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // 바깥(배경) 클릭
      }}
      className={`m-auto w-[calc(100%-2rem)] ${size === "lg" ? "max-w-3xl" : "max-w-lg"} overflow-hidden rounded-xl p-0 shadow-xl backdrop:bg-black/60`}
    >
      {open && (
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="absolute top-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-lg text-zinc-700 shadow hover:bg-white"
          >
            ✕
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
