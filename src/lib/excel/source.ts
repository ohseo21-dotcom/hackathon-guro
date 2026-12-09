import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { nulookConfig } from "@/nulook.config";

/** 엑셀을 찾을 수 없거나 형식이 틀렸을 때 화면에 그대로 보여줄 수 있는 에러 */
export class ExcelSourceError extends Error {
  constructor(
    public readonly kind: "missing-file" | "missing-sheet" | "bad-format" | "read-failed",
    message: string,
  ) {
    super(message);
    this.name = "ExcelSourceError";
  }
}

/**
 * 설정의 dataDir에서 엑셀이 실제로 있는 폴더를 찾습니다.
 * 압축을 풀면 `nulook_homepage_data/nulook_homepage_data/`처럼 한 번 더 들어가는 경우가 있어서
 * 지정한 폴더 → 같은 이름의 하위 폴더 → 나머지 하위 폴더 순서로 찾습니다.
 *
 * `turbopackIgnore` 표시: 경로가 설정값으로 정해져 빌드 도구가 분석하지 못하고 프로젝트 전체를
 * 배포 파일에 넣으려 하기 때문에 붙였습니다. 엑셀·사진은 next.config.ts의
 * outputFileTracingIncludes로 따로 포함합니다.
 */
export function resolveDataDir(): string {
  const base = path.resolve(/* turbopackIgnore: true */ process.cwd(), nulookConfig.dataDir);
  const hasExcel = (dir: string) =>
    fs.existsSync(path.join(/* turbopackIgnore: true */ dir, nulookConfig.inventory.file)) ||
    fs.existsSync(path.join(/* turbopackIgnore: true */ dir, nulookConfig.samples.file));

  const candidates = [base, path.join(/* turbopackIgnore: true */ base, path.basename(base))];
  if (fs.existsSync(/* turbopackIgnore: true */ base)) {
    for (const entry of fs.readdirSync(/* turbopackIgnore: true */ base, { withFileTypes: true })) {
      if (entry.isDirectory()) candidates.push(path.join(/* turbopackIgnore: true */ base, entry.name));
    }
  }
  return candidates.find(hasExcel) ?? base;
}

/** 엑셀 파일을 읽어 시트를 돌려줍니다. */
export async function loadSheet(fileName: string, sheetName: string) {
  const dataDir = resolveDataDir();
  const file = path.join(/* turbopackIgnore: true */ dataDir, fileName);

  let buffer: Buffer;
  let stat: fs.Stats;
  try {
    [buffer, stat] = await Promise.all([fs.promises.readFile(file), fs.promises.stat(file)]);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new ExcelSourceError(
        "missing-file",
        `엑셀 파일을 찾을 수 없습니다: ${fileName} (찾은 위치: ${dataDir}). ` +
          `src/nulook.config.ts의 dataDir 설정과 파일 이름을 확인해 주세요.`,
      );
    }
    throw new ExcelSourceError(
      "read-failed",
      `엑셀 파일을 열 수 없습니다: ${fileName} (${code ?? String(error)}). ` +
        `엑셀에서 저장 중이거나 다른 프로그램이 사용 중일 수 있습니다.`,
    );
  }

  // .xlsx는 zip 파일이라 "PK"로 시작합니다. 아니면 손상됐거나 엑셀 저장이 덜 끝난 상태입니다.
  // (SheetJS는 아무 텍스트나 CSV로 읽어 버리기 때문에 여기서 먼저 확인합니다.)
  if (/\.xlsx$/i.test(fileName) && buffer.subarray(0, 2).toString("latin1") !== "PK") {
    throw new ExcelSourceError(
      "bad-format",
      `${fileName}이(가) 올바른 엑셀(.xlsx) 파일이 아닙니다. 파일이 손상되었거나 저장이 아직 끝나지 않았을 수 있습니다.`,
    );
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  } catch (error) {
    throw new ExcelSourceError(
      "bad-format",
      `${fileName}을(를) 엑셀 파일로 읽을 수 없습니다. 파일이 손상되었거나 엑셀(.xlsx) 형식이 아닐 수 있습니다. (${String(error)})`,
    );
  }

  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new ExcelSourceError(
      "missing-sheet",
      `${fileName}에 '${sheetName}' 시트가 없습니다. (있는 시트: ${workbook.SheetNames.join(", ")})`,
    );
  }

  return { sheet, file, fileModifiedAt: stat.mtime.toISOString(), dataDir };
}
