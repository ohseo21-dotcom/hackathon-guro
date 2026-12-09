import { NextResponse } from "next/server";
import { viewerSeesCategory, type Viewer } from "../viewer";
import type { Snapshot } from "./store";

const PUBLIC_ERROR = "정보를 잠시 불러올 수 없습니다.";

/**
 * 관리자가 아닌 사람(손님·바이어)에게 보낼 때 내부 정보를 뺍니다.
 * - 공통: 서버의 엑셀 파일 경로, 행 번호가 담긴 경고, 오류 상세 문구, 보관 위치
 * - 재고: 단가, 재고금액도 뺍니다 (바이어에게는 수량만)
 */
export function publicSnapshot<S extends Snapshot>(snap: S): S {
  return {
    ...snap,
    data: snap.data
      ? {
          ...snap.data,
          items: snap.data.items.map((item) =>
            "stockValue" in item
              ? { ...item, location: "", unitPrice: null, stockValue: null }
              : { ...item, location: "" },
          ),
          file: "",
          warnings: [],
        }
      : null,
    error: snap.error ? PUBLIC_ERROR : null,
  };
}

/** 보는 사람에 맞춘 데이터. 재고는 손님에게 아예 보내지 않습니다(null). */
export function snapshotFor(snap: Snapshot, viewer: Viewer): Snapshot | null {
  if (viewer.role === "admin") return snap;
  if (snap.kind === "inventory" && viewer.role === "guest") return null;
  const pub = publicSnapshot(snap);
  // 바이어별 공개 범위: 허용된 카테고리의 재고만 보냅니다.
  if (snap.kind === "inventory" && viewer.role === "buyer" && viewer.categories && pub.data) {
    const items = (pub.data.items as { category: string }[]).filter((i) => viewerSeesCategory(viewer, i.category));
    return { ...pub, data: { ...pub.data, items, count: items.length } } as Snapshot;
  }
  return pub;
}

/**
 * 저장소 데이터를 API 응답으로 바꿉니다.
 * - 데이터가 있으면 200. 최근 읽기가 실패했다면 stale: true와 오류 문구를 함께 담습니다.
 * - 한 번도 못 읽었으면 안내 문구를 담아 503.
 * - 관리자가 아니면 내부 정보를 뺀 버전을 보냅니다.
 */
export function snapshotResponse(raw: Snapshot, viewer: Viewer) {
  const snap = snapshotFor(raw, viewer);
  if (!snap) return adminOnly();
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

/** 권한이 없는 API에 접근했을 때 */
export function adminOnly() {
  return NextResponse.json({ ok: false, error: "관리자 로그인이 필요합니다." }, { status: 401 });
}
