import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { nulookConfig } from "@/nulook.config";
import { ExcelSourceError } from "./source";

type Cell = string | number | boolean | Date | null;

/** 헤더 비교용: 공백과 괄호 안 단위를 지웁니다. 예) "단가(원)" → "단가" */
function normalizeHeader(value: Cell): string {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .replace(/\(.*?\)/g, "");
}

/**
 * 시트를 헤더 행 기준으로 읽어, 각 행을 "열 이름 → 값" 형태로 돌려줍니다.
 * 열 순서가 바뀌거나 중간에 열이 추가돼도 헤더 이름으로 찾기 때문에 동작합니다.
 */
export function readTable<K extends string>(
  sheet: XLSX.WorkSheet,
  fileName: string,
  columns: Record<K, { header: string; required: boolean }>,
) {
  const rows = XLSX.utils.sheet_to_json<Cell[]>(sheet, {
    header: 1,
    raw: true, // 수식 칸은 엑셀이 저장해 둔 계산값을 읽습니다.
    defval: null,
    blankrows: true,
  });

  const headerIndex = nulookConfig.headerRow - 1;
  const headerRow = (rows[headerIndex] ?? []).map(normalizeHeader);

  const indexOf = {} as Record<K, number>;
  const missing: string[] = [];
  for (const key of Object.keys(columns) as K[]) {
    const { header, required } = columns[key];
    const idx = headerRow.indexOf(normalizeHeader(header));
    indexOf[key] = idx;
    if (idx === -1 && required) missing.push(header);
  }
  if (missing.length > 0) {
    throw new ExcelSourceError(
      "bad-format",
      `${fileName} ${nulookConfig.headerRow}행(헤더)에서 필요한 열을 찾지 못했습니다: ${missing.join(", ")}. ` +
        `열 제목이 바뀌지 않았는지, 헤더가 ${nulookConfig.headerRow}행에 있는지 확인해 주세요.`,
    );
  }

  return rows.slice(headerIndex + 1).map((row, i) => ({
    /** 엑셀에서 보이는 행 번호 */
    excelRow: headerIndex + 2 + i,
    get: (key: K): Cell => (indexOf[key] === -1 ? null : (row[indexOf[key]] ?? null)),
  }));
}

export function toText(value: Cell): string {
  if (value === null) return "";
  if (value instanceof Date) return formatDate(value) ?? "";
  return String(value).trim();
}

/** 숫자 칸 읽기. 비어 있으면 null. "1,000" 같은 글자도 숫자로 바꿉니다. */
export function toNumber(value: Cell): number | null {
  if (value === null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const n = Number(String(value).replace(/[,\s원%]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function formatDate(value: Cell): string | null {
  if (value === null || value === "") return null;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value).trim();
}

/** 엑셀의 '이미지파일' 경로를 웹 경로로 바꿉니다. 사진 파일이 실제로 없으면 null. */
export function toImageUrl(imageFile: string, dataDir: string): string | null {
  if (!imageFile) return null;
  const rel = imageFile.replace(/\\/g, "/").replace(/^\.?\//, "");
  if (!fs.existsSync(path.join(/* turbopackIgnore: true */ dataDir, rel))) return null;
  return "/" + rel.split("/").map(encodeURIComponent).join("/");
}
