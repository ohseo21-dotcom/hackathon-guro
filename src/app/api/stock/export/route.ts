import { connection, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { recordExport } from "@/lib/buyer-activity";
import { snapshotFor, adminOnly } from "@/lib/excel/respond";
import { getSnapshot } from "@/lib/excel/store";
import type { InventoryItem } from "@/lib/excel/types";
import { colorLabel, groupStyles, SIZES } from "@/lib/stock-catalog";
import { getViewer } from "@/lib/viewer";

/**
 * GET /api/stock/export[?category=티셔츠] — 라인시트 엑셀 받기
 * 바이어 링크·관리자만. 바이어는 자기 공개 범위의 수량만 (단가·재고금액·보관위치 없음).
 */
export async function GET(request: Request) {
  await connection();
  const viewer = await getViewer(request);
  if (viewer.role === "guest") return adminOnly();

  // 관리자도 바이어에게 보내는 것과 같은 모양(수량만)으로 만듭니다.
  const raw = await getSnapshot("inventory");
  const snap = snapshotFor(raw, viewer.role === "admin" ? { role: "buyer", buyerId: "admin", buyerName: "", categories: null, expiresAt: null } : viewer);
  if (!snap?.data) {
    return NextResponse.json({ ok: false, error: "재고 데이터를 아직 읽지 못했습니다." }, { status: 503 });
  }

  const category = new URL(request.url).searchParams.get("category")?.trim() || "";
  const items = (snap.data.items as InventoryItem[]).filter((i) => !category || i.category === category);
  const styles = groupStyles(items).sort(
    (a, b) => a.category.localeCompare(b.category, "ko") || a.name.localeCompare(b.name, "ko"),
  );

  const readAt = new Date(snap.data.readAt);
  const stamp = readAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
  const rows: (string | number | null)[][] = [
    [`NULOOK 라인시트${category ? ` · ${category}` : ""}`],
    [`재고 기준: ${stamp} · 수량은 바뀔 수 있습니다`],
    [],
    ["카테고리", "상품", "소재", "품번", "컬러", ...SIZES, "FREE", "합계", "MOQ", "입고예정일", "상품설명"],
  ];
  for (const s of styles) {
    for (const v of s.variants) {
      rows.push([
        s.category,
        s.name,
        s.material,
        v.code,
        colorLabel(v.color),
        ...SIZES.map((size) => (v.isFreeSize ? null : (v.sizes[size] ?? 0))),
        v.isFreeSize ? (v.sizes.S ?? 0) : null,
        v.totalQty,
        v.moq,
        v.incomingDate,
        v.description || null,
      ]);
    }
  }
  const total = styles.reduce((sum, s) => sum + s.totalQty, 0);
  rows.push([], ["", "", "", "", "합계", ...SIZES.map(() => null), null, total]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = [{ wch: 10 }, { wch: 26 }, { wch: 22 }, { wch: 12 }, { wch: 14 }, ...SIZES.map(() => ({ wch: 7 })), { wch: 7 }, { wch: 8 }, { wch: 7 }, { wch: 12 }, { wch: 40 }];
  sheet["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + Math.max(1, rows.length - 6), c: 13 } }) };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "라인시트");
  const buffer: Buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" });

  if (viewer.role === "buyer") await recordExport(viewer.buyerId).catch(() => {});

  const ymd = new Date(readAt.getTime() + 9 * 3_600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const fileName = `NULOOK_linesheet_${ymd}${category ? `_${category}` : ""}.xlsx`;
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="NULOOK_linesheet_${ymd}.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
