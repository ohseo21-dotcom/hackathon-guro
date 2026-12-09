import { connection } from "next/server";
import { readSamples } from "@/lib/excel/samples";
import { excelResponse } from "@/lib/excel/respond";

// GET /api/samples — sample_sale.xlsx '샘플세일' 시트를 JSON으로
export async function GET() {
  await connection(); // 빌드 시점이 아니라 요청마다 엑셀을 읽습니다.
  return excelResponse(readSamples);
}
