import { NextResponse } from "next/server";
import { ExcelSourceError } from "./source";

/** 엑셀 읽기 결과를 API 응답으로 바꿉니다. 실패하면 안내 문구를 담아 503으로 응답합니다. */
export async function excelResponse<T>(read: () => Promise<T>) {
  try {
    return NextResponse.json({ ok: true, ...(await read()) });
  } catch (error) {
    const message =
      error instanceof ExcelSourceError
        ? error.message
        : `엑셀을 읽는 중 예상하지 못한 오류가 발생했습니다: ${String(error)}`;
    console.error("[엑셀 오류]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 503 });
  }
}
