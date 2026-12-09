import { nulookConfig } from "@/nulook.config";
import { loadSheet } from "./source";
import { formatDate, readTable, toImageUrl, toNumber, toText } from "./table";
import type { ExcelResult, SampleItem, SampleStatus } from "./types";

const COLUMNS = {
  id: { header: "샘플번호", required: true },
  name: { header: "아이템명", required: true },
  category: { header: "카테고리", required: true },
  material: { header: "소재", required: false },
  color: { header: "색상", required: true },
  size: { header: "사이즈", required: true },
  qty: { header: "수량", required: true },
  listPrice: { header: "정가(원)", required: true },
  discountRate: { header: "할인율", required: true },
  salePrice: { header: "세일가(원)", required: true },
  status: { header: "판매상태", required: true },
  location: { header: "보관장소", required: false },
  imageFile: { header: "이미지파일", required: true },
  registeredAt: { header: "등록일", required: false },
} as const;

const STATUSES: SampleStatus[] = ["판매중", "예약중", "품절"];

export async function readSamples(): Promise<ExcelResult<SampleItem>> {
  const { file: fileName, sheet: sheetName } = nulookConfig.samples;
  const { sheet, file, fileModifiedAt, dataDir } = await loadSheet(fileName, sheetName);
  const rows = readTable(sheet, fileName, COLUMNS);

  const items: SampleItem[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const id = toText(row.get("id"));
    const name = toText(row.get("name"));
    // 빈 행과 품명 없는 안내문 행("판매상태 값: ...")은 건너뜁니다.
    if (!id || id === "합계" || !name) continue;
    if (seen.has(id)) {
      warnings.push(`${row.excelRow}행 ${id}: 샘플번호가 중복되어 이 행은 건너뛰었습니다. 번호를 고유하게 바꿔 주세요.`);
      continue;
    }
    seen.add(id);

    const qty = toNumber(row.get("qty")) ?? 0;
    const listPrice = toNumber(row.get("listPrice")) ?? 0;

    // 할인율은 0.5 = 50%. 누군가 50처럼 퍼센트 숫자로 입력해도 0.5로 바꿉니다.
    let discountRate = toNumber(row.get("discountRate")) ?? 0;
    if (discountRate > 1) discountRate = discountRate / 100;

    // 세일가는 엑셀 수식입니다. 저장된 계산값이 없으면 직접 계산합니다.
    const salePrice =
      toNumber(row.get("salePrice")) ?? Math.round(listPrice * (1 - discountRate));

    const rawStatus = toText(row.get("status"));
    let status: SampleStatus;
    if ((STATUSES as string[]).includes(rawStatus)) {
      status = rawStatus as SampleStatus;
    } else {
      status = qty <= 0 ? "품절" : "판매중";
      warnings.push(
        `${row.excelRow}행 ${id}: 판매상태 '${rawStatus}'는 알 수 없는 값이라 '${status}'(으)로 처리했습니다. (판매중/예약중/품절 중 하나로 입력)`,
      );
    }

    const imageFile = toText(row.get("imageFile"));
    const imageUrl = toImageUrl(imageFile, dataDir);
    if (imageFile && !imageUrl) {
      warnings.push(`${row.excelRow}행 ${id}: 사진 파일을 찾을 수 없습니다 (${imageFile}).`);
    }

    items.push({
      id,
      name,
      category: toText(row.get("category")),
      material: toText(row.get("material")),
      color: toText(row.get("color")),
      size: toText(row.get("size")),
      qty,
      listPrice,
      discountRate,
      salePrice,
      status,
      location: toText(row.get("location")),
      imageFile,
      imageUrl,
      registeredAt: formatDate(row.get("registeredAt")),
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
