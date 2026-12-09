export type SizeKey = "S" | "M" | "L" | "XL";

/** inventory.xlsx '재고' 시트의 한 행 */
export type InventoryItem = {
  code: string; // 품번
  name: string; // 품명
  category: string;
  material: string;
  color: string;
  /** 사이즈별 수량. FREE 사이즈 상품은 S에만 값이 있고 나머지는 null */
  sizes: Record<SizeKey, number | null>;
  isFreeSize: boolean;
  totalQty: number; // 합계수량 (엑셀 수식 계산값)
  unitPrice: number | null; // 단가(원)
  stockValue: number | null; // 재고금액(원) (엑셀 수식 계산값)
  location: string; // 보관위치
  imageFile: string; // 엑셀 '이미지파일' 칸 원래 값
  imageUrl: string | null; // 웹에서 쓸 경로 (/images/...). 사진 파일이 없으면 null
  updatedAt: string | null; // 최종수정일 (YYYY-MM-DD)
  /** (선택 열) 최소 오더 수량 — 이 품번(컬러) 하나에 사이즈 합계로 최소 몇 장. 없으면 null */
  moq: number | null;
  /** (선택 열) 입고 예정일 — 날짜 또는 "1월 중순" 같은 글자. 없으면 null */
  incomingDate: string | null;
  /** (선택 열) 상품 설명 */
  description: string;
};

export type SampleStatus = "판매중" | "예약중" | "품절";

/** sample_sale.xlsx '샘플세일' 시트의 한 행 */
export type SampleItem = {
  id: string; // 샘플번호
  name: string; // 아이템명
  category: string;
  material: string;
  color: string;
  size: string;
  qty: number;
  listPrice: number; // 정가(원)
  discountRate: number; // 0.5 = 50%
  salePrice: number; // 세일가(원) (엑셀 수식 계산값)
  status: SampleStatus;
  location: string; // 보관장소
  imageFile: string;
  imageUrl: string | null;
  registeredAt: string | null; // 등록일 (YYYY-MM-DD)
};

export type ExcelResult<T> = {
  items: T[];
  count: number;
  /** 읽은 엑셀 파일 경로 */
  file: string;
  /** 서버가 파일을 읽은 시각 (ISO) */
  readAt: string;
  /** 엑셀 파일의 마지막 저장 시각 (ISO) */
  fileModifiedAt: string;
  /** 읽기는 됐지만 확인이 필요한 내용 (예: 알 수 없는 판매상태) */
  warnings: string[];
};
