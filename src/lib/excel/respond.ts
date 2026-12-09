import { NextResponse } from "next/server";
import type { Snapshot } from "./store";

const PUBLIC_ERROR = "상품 정보를 잠시 불러올 수 없습니다.";

/**
 * 손님(로그인하지 않은 사람)에게 보낼 때는 내부 정보를 뺍니다.
 * - 서버의 엑셀 파일 경로, 행 번호가 담긴 경고, 오류 상세 문구, 상품 보관 위치
 */
export function publicSnapshot<S extends Snapshot>(snap: S): S {
  return {
    ...snap,
    data: snap.data
      ? {
          ...snap.data,
          items: snap.data.items.map((item) => ({ ...item, location: "" })),
          file: "",
          warnings: [],
        }
      : null,
    error: snap.error ? PUBLIC_ERROR : null,
  };
}

/**
 * 저장소 데이터를 API 응답으로 바꿉니다.
 * - 데이터가 있으면 200. 최근 읽기가 실패했다면 stale: true와 오류 문구를 함께 담습니다.
 * - 한 번도 못 읽었으면 안내 문구를 담아 503.
 * - admin이 아니면 내부 정보를 뺀 버전을 보냅니다.
 */
export function snapshotResponse(raw: Snapshot, { admin }: { admin: boolean }) {
  const snap = admin ? raw : publicSnapshot(raw);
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

/** 로그인이 필요한 API에 손님이 접근했을 때 */
export function adminOnly() {
  return NextResponse.json({ ok: false, error: "관리자 로그인이 필요합니다." }, { status: 401 });
}
