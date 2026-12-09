import { NextResponse } from "next/server";
import type { Snapshot } from "./store";

/**
 * 저장소 데이터를 API 응답으로 바꿉니다.
 * - 데이터가 있으면 200. 최근 읽기가 실패했다면 stale: true와 오류 문구를 함께 담습니다.
 * - 한 번도 못 읽었으면 안내 문구를 담아 503.
 */
export function snapshotResponse(snap: Snapshot) {
  if (!snap.data) {
    return NextResponse.json(
      { ok: false, error: snap.error ?? "엑셀을 아직 읽지 못했습니다.", errorKind: snap.errorKind },
      { status: 503 },
    );
  }
  return NextResponse.json({
    ok: true,
    ...snap.data,
    stale: snap.error !== null,
    error: snap.error,
    errorKind: snap.errorKind,
    version: snap.version,
  });
}
