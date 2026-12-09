/**
 * NULOOK 홈페이지 설정 파일
 * 엑셀 위치 등 자주 바꾸는 값은 여기서만 수정하세요.
 */
export const nulookConfig = {
  /**
   * 엑셀과 사진이 들어 있는 폴더 (프로젝트 루트 기준 상대 경로 또는 절대 경로).
   * 폴더 안에 같은 이름의 폴더가 한 번 더 있으면 자동으로 그 안을 찾습니다.
   */
  dataDir: "data/nulook_homepage_data",

  /** 재고 엑셀 파일 이름과 시트 이름 */
  inventory: { file: "inventory.xlsx", sheet: "재고" },

  /** 샘플세일 엑셀 파일 이름과 시트 이름 */
  samples: { file: "sample_sale.xlsx", sheet: "샘플세일" },

  /** 엑셀에서 헤더(열 제목)가 있는 행 번호. 그 다음 행부터 데이터로 읽습니다. */
  headerRow: 3,
} as const;
