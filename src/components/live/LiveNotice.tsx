"use client";

import { useEffect } from "react";
import { nulookFiles } from "./labels";
import { useExcelLive } from "./ExcelLiveProvider";

const AUTO_HIDE_MS = 8000;

/**
 * 화면 상단 알림
 * - "방금 엑셀에서 업데이트됨 (시각)" — 엑셀이 저장되어 새 데이터를 받았을 때
 * - 엑셀 읽기 실패 안내 — 마지막 정상 데이터를 보여주는 중일 때
 */
export function LiveNotice() {
  const { lastUpdate, dismissUpdate, inventory, samples } = useExcelLive();

  useEffect(() => {
    if (!lastUpdate) return;
    const timer = setTimeout(dismissUpdate, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [lastUpdate, dismissUpdate]);

  const errors = [inventory, samples].filter((s) => s?.error);

  return (
    <div className="sticky top-0 z-50">
      {errors.map((s) => (
        <div
          key={s!.kind}
          role="alert"
          className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800"
        >
          <strong>{nulookFiles[s!.kind]}을(를) 읽지 못했습니다.</strong>{" "}
          {s!.data
            ? `마지막 정상 데이터(${s!.data.count}건, ${new Date(s!.data.readAt).toLocaleTimeString("ko-KR")})를 보여주고 있습니다.`
            : "보여줄 데이터가 없습니다."}
          <div className="mt-0.5 text-xs text-red-700">{s!.error}</div>
        </div>
      ))}

      {lastUpdate && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-b border-yellow-300 bg-yellow-100 px-4 py-2 text-sm text-yellow-900"
        >
          <span>
            <strong>
              방금 엑셀에서 업데이트됨 ({new Date(lastUpdate.at).toLocaleTimeString("ko-KR")})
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
