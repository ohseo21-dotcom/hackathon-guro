"use client";

import { useEffect } from "react";
import { clock } from "@/lib/format";
import { ExcelProblem } from "./ExcelProblem";
import { nulookFiles } from "./labels";
import { useExcelLive } from "./ExcelLiveProvider";

const AUTO_HIDE_MS = 8000;

/**
 * 화면 상단 알림
 * - "방금 엑셀에서 업데이트됨 (시각)" — 엑셀이 저장되어 새 데이터를 받았을 때
 * - 엑셀 읽기 실패 안내 — 마지막 정상 데이터를 보여주는 중일 때
 * 관리자 로그인 상태에서만 보입니다.
 */
export function LiveNotice() {
  const { lastUpdate, dismissUpdate, inventory, samples, isAdmin } = useExcelLive();

  useEffect(() => {
    if (!lastUpdate) return;
    const timer = setTimeout(dismissUpdate, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [lastUpdate, dismissUpdate]);

  // 엑셀 파일 이름·오류·변경 내역은 회사 내부 정보라 관리자에게만 보여줍니다.
  if (!isAdmin) return null;

  const errors = [inventory, samples].filter((s): s is NonNullable<typeof s> => !!s?.error && !!s.data);

  return (
    <div className="sticky top-0 z-50">
      {/* 데이터를 한 번도 못 읽은 경우는 각 페이지 본문에서 크게 안내합니다. */}
      {errors.map((snap) => (
        <ExcelProblem key={snap.kind} snapshot={snap} variant="bar" />
      ))}

      {lastUpdate && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-b border-yellow-300 bg-yellow-100 px-4 py-2 text-sm text-yellow-900"
        >
          <span>
            <strong>
              방금 엑셀에서 업데이트됨 ({clock(lastUpdate.at)})
            </strong>
            <span className="ml-2 text-yellow-800">
              {nulookFiles[lastUpdate.kind]} · 추가 {lastUpdate.added} · 수정 {lastUpdate.changed} ·
              삭제 {lastUpdate.removed}
            </span>
          </span>
          <button
            type="button"
            onClick={dismissUpdate}
            className="rounded px-2 text-yellow-900 hover:bg-yellow-200"
            aria-label="알림 닫기"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
