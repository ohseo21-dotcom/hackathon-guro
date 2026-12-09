import type { InventoryItem, SizeKey } from "./excel/types";

/**
 * 재고 카탈로그(/stock): 엑셀의 행(품번 = 상품×컬러)을 상품(스타일) 단위로 묶습니다.
 * 같은 카테고리·같은 품명이면 같은 상품으로 봅니다. (예: 오가닉 코튼 반팔 티셔츠 → 화이트/블랙/그레이/네이비)
 */
export type StyleGroup = {
  /** 주소에 쓰는 값: 품번 앞부분 (NK-TS-01 → NK-TS) */
  id: string;
  name: string;
  category: string;
  material: string;
  isFreeSize: boolean;
  /** 컬러별 행 (품번 순) */
  variants: InventoryItem[];
  totalQty: number;
  /** 재고가 있는 컬러 수 */
  colorsInStock: number;
  /** 0장인 사이즈가 하나라도 있는가 */
  hasGaps: boolean;
  cover: InventoryItem;
  updatedAt: string | null;
  /** 상품 설명 (컬러 행 중 처음 적힌 것) */
  description: string;
  /** 모든 컬러의 MOQ가 같으면 그 값, 컬러마다 다르거나 없으면 null (컬러별 값은 variants[].moq) */
  moq: number | null;
  /** MOQ가 적힌 컬러가 하나라도 있는가 */
  hasMoq: boolean;
  /** 입고 예정일이 적힌 컬러가 하나라도 있는가 */
  hasIncoming: boolean;
};

export const SIZES: SizeKey[] = ["S", "M", "L", "XL"];

/** "블랙 (FREE)" → "블랙" */
export const colorLabel = (color: string) => color.replace(/\s*\(FREE\)\s*$/i, "").trim();

const stylePrefix = (code: string) => code.replace(/-\d+$/, "") || code;

export function groupStyles(items: InventoryItem[]): StyleGroup[] {
  const groups = new Map<string, InventoryItem[]>();
  for (const it of items) {
    const key = `${it.category}|${it.name}`;
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }

  const used = new Set<string>();
  const styles: StyleGroup[] = [];
  for (const variants of groups.values()) {
    variants.sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
    const first = variants[0];
    let id = stylePrefix(first.code);
    for (let n = 2; used.has(id); n++) id = `${stylePrefix(first.code)}~${n}`;
    used.add(id);

    const isFreeSize = variants.every((v) => v.isFreeSize);
    const sizeValues = (v: InventoryItem) => (v.isFreeSize ? [v.sizes.S ?? 0] : SIZES.map((s) => v.sizes[s] ?? 0));
    const withImage = variants.filter((v) => v.imageUrl);
    styles.push({
      id,
      name: first.name,
      category: first.category,
      material: first.material,
      isFreeSize,
      variants,
      totalQty: variants.reduce((sum, v) => sum + v.totalQty, 0),
      colorsInStock: variants.filter((v) => v.totalQty > 0).length,
      hasGaps: variants.some((v) => sizeValues(v).some((q) => q <= 0)),
      // 대표 사진: 재고가 가장 많은 컬러
      cover: [...(withImage.length ? withImage : variants)].sort((a, b) => b.totalQty - a.totalQty)[0],
      updatedAt: variants.map((v) => v.updatedAt).filter((d): d is string => !!d).sort().at(-1) ?? null,
      description: variants.find((v) => v.description)?.description ?? "",
      moq: new Set(variants.map((v) => v.moq)).size === 1 ? first.moq : null,
      hasMoq: variants.some((v) => v.moq !== null),
      hasIncoming: variants.some((v) => !!v.incomingDate),
    });
  }
  return styles;
}

/** 배너에 걸 대표 상품: 카테고리가 겹치지 않게, 재고가 많은 순으로 n개 */
export function featuredStyles(styles: StyleGroup[], n: number): StyleGroup[] {
  const sorted = [...styles].filter((s) => s.totalQty > 0 && s.cover.imageUrl).sort((a, b) => b.totalQty - a.totalQty);
  const picks: StyleGroup[] = [];
  const cats = new Set<string>();
  for (const s of sorted) {
    if (picks.length >= n) break;
    if (!cats.has(s.category)) {
      picks.push(s);
      cats.add(s.category);
    }
  }
  for (const s of sorted) {
    if (picks.length >= n) break;
    if (!picks.includes(s)) picks.push(s);
  }
  return picks;
}

/** 컬러 이름 → 표시용 색 (모르는 이름이면 null: 사진으로 대신 보여줍니다) */
const SWATCH: Record<string, string> = {
  화이트: "#ffffff",
  블랙: "#1c1c1c",
  네이비: "#1f2a44",
  그레이: "#9ca3af",
  멜란지그레이: "#b8b8b8",
  차콜: "#3f3f46",
  크림: "#f1e9d2",
  베이지: "#d8c4a0",
  오트밀: "#e4d9c3",
  카키: "#6b6a3a",
  그린: "#2f6b3a",
  버건디: "#7a1f2b",
};
export const swatchOf = (color: string): string | null => SWATCH[colorLabel(color).replace(/\s/g, "")] ?? null;

/** MOQ 확인: 이 품번에 담은 수량(사이즈 합계)이 0보다 크고 MOQ보다 적으면 true */
export const underMoq = (item: Pick<InventoryItem, "moq">, qty: number) =>
  item.moq !== null && qty > 0 && qty < item.moq;

/** 표를 메신저·메일에 붙여넣을 수 있는 글자로 (탭으로 구분 → 엑셀에 붙여넣어도 칸이 나뉩니다) */
export function styleAsText(style: StyleGroup): string {
  const head = style.isFreeSize ? ["품번", "컬러", "FREE", "합계"] : ["품번", "컬러", ...SIZES, "합계"];
  const rows = style.variants.map((v) => [
    v.code,
    colorLabel(v.color),
    ...(style.isFreeSize ? [v.sizes.S ?? 0] : SIZES.map((s) => v.sizes[s] ?? 0)),
    v.totalQty,
  ]);
  return [`${style.name} (${style.category})`, head.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
}
