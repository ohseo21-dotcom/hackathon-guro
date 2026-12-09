import { nulookConfig } from "@/nulook.config";
import { loadSheet } from "./source";
import { formatDate, readTable, toImageUrl, toNumber, toText } from "./table";
import type { ExcelResult, InventoryItem, SizeKey } from "./types";

const COLUMNS = {
  code: { header: "품번", required: true },
  name: { header: "품명", required: true },
  category: { header: "카테고리", required: true },
  material: { header: "소재", required: false },
  color: { header: "색상", required: true },
  S: { header: "S", required: true },
  M: { header: "M", required: true },
  L: { header: "L", required: true },
  XL: { header: "XL", required: true },
  totalQty: { header: "합계수량", required: true },
  unitPrice: { header: "단가(원)", required: true },
  stockValue: { header: "재고금액(원)", required: true },
  location: { header: "보관위치", required: true },
  imageFile: { header: "이미지파일", required: true },
  updatedAt: { header: "최종수정일", required: false },
  // 아래 열은 없어도 됩니다. 엑셀에 열을 추가하면 재고 카탈로그·라인시트에 나옵니다.
  moq: { header: "MOQ", required: false },
  incomingDate: { header: "입고예정일", required: false },
  description: { header: "상품설명", required: false },
} as const;

const SIZE_KEYS: SizeKey[] = ["S", "M", "L", "XL"];

export async function readInventory(): Promise<ExcelResult<InventoryItem>> {
  const { file: fileName, sheet: sheetName } = nulookConfig.inventory;
  const { sheet, file, fileModifiedAt, dataDir } = await loadSheet(fileName, sheetName);
  const rows = readTable(sheet, fileName, COLUMNS);

  const items: InventoryItem[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const code = toText(row.get("code"));
    const name = toText(row.get("name"));
    // 빈 행, '합계' 행, 품명 없는 안내문 행("* 볼캡·양말은 ...")은 건너뜁니다.
    if (!code || code === "합계" || !name) continue;
    if (seen.has(code)) {
      warnings.push(`${row.excelRow}행 ${code}: 품번이 중복되어 이 행은 건너뛰었습니다. 품번을 고유하게 바꿔 주세요.`);
      continue;
    }
    seen.add(code);

    const sizes = Object.fromEntries(
      SIZE_KEYS.map((k) => [k, toNumber(row.get(k))]),
    ) as Record<SizeKey, number | null>;
    const sizeSum = SIZE_KEYS.reduce((sum, k) => sum + (sizes[k] ?? 0), 0);
    const color = toText(row.get("color"));

    // 합계수량·재고금액은 엑셀 수식입니다. 저장된 계산값이 없으면(수식 미계산) 직접 계산합니다.
    const totalQty = toNumber(row.get("totalQty")) ?? sizeSum;
    const unitPrice = toNumber(row.get("unitPrice"));
    const stockValue =
      toNumber(row.get("stockValue")) ?? (unitPrice !== null ? unitPrice * totalQty : null);

    if (totalQty !== sizeSum) {
      warnings.push(
        `${row.excelRow}행 ${code}: 합계수량(${totalQty})이 사이즈별 수량의 합(${sizeSum})과 다릅니다.`,
      );
    }

    const imageFile = toText(row.get("imageFile"));
    const imageUrl = toImageUrl(imageFile, dataDir);
    if (imageFile && !imageUrl) {
      warnings.push(`${row.excelRow}행 ${code}: 사진 파일을 찾을 수 없습니다 (${imageFile}).`);
    }

    let moq = toNumber(row.get("moq"));
    if (moq !== null && (!Number.isInteger(moq) || moq < 1)) {
      warnings.push(`${row.excelRow}행 ${code}: MOQ(${row.get("moq")})는 1 이상의 정수여야 합니다. 이 값은 무시합니다.`);
      moq = null;
    }

    items.push({
      code,
      name,
      category: toText(row.get("category")),
      material: toText(row.get("material")),
      color,
      sizes,
      // 볼캡·양말 등 FREE 사이즈는 S 칸에만 수량이 있습니다.
      isFreeSize: /FREE/i.test(color) || (sizes.M === null && sizes.L === null && sizes.XL === null),
      totalQty,
      unitPrice,
      stockValue,
      location: toText(row.get("location")),
      imageFile,
      imageUrl,
      updatedAt: formatDate(row.get("updatedAt")),
      moq,
      incomingDate: formatDate(row.get("incomingDate")),
      description: toText(row.get("description")).slice(0, 500),
    });
  }

  return {
    items,
    count: items.length,
    file,
    readAt: new Date().toISOString(),
    fileModifiedAt,
    warnings,
  };
}
