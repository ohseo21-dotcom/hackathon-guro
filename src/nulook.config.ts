/**
 * NULOOK 홈페이지 설정 파일
 * 엑셀 위치, 세일 종료 시각 등 자주 바꾸는 값은 여기서만 수정하세요.
 */
export const nulookConfig = {
  /** 회사 이름 (아래쪽 회사 정보) */
  company: {
    name: "누룩코리아",
  },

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

  /** 온라인 샘플세일 */
  sale: {
    /** 세일 종료 시각 (한국 시간은 +09:00). 지나면 카운트다운이 끝나고 구매 문의를 받지 않습니다. */
    endsAt: "2026-12-31T23:59:59+09:00",
    /** 카테고리 탭 순서. 엑셀에 있는데 여기 없는 카테고리는 뒤에 자동으로 붙습니다. */
    categoryOrder: ["티셔츠", "셔츠", "니트", "스웨트셔츠", "아우터", "원피스", "하의", "잡화"],
  },

  /** 구매 문의 저장 파일 (프로젝트 루트 기준). 엑셀에는 쓰지 않습니다. 개인정보라 git에 올리지 않습니다. */
  ordersFile: "data/orders.json",

  /** 실제 방문 기록 파일 (/sale 방문 수, 홍보 유입 수). 개인정보 없이 시간대별 숫자만 저장합니다. */
  analyticsFile: "data/analytics.json",

  /** 바이어 링크 저장 파일 (재고 카탈로그 /stock 접속용). 비밀 링크가 들어 있어 git에 올리지 않습니다. */
  buyersFile: "data/buyers.json",

  /** 바이어 오더 요청 저장 파일. 거래처 연락처가 들어 있어 git에 올리지 않습니다. */
  buyerOrdersFile: "data/buyer-orders.json",

  /** 바이어 관심 기록(어떤 상품을 열어 봤는지). git에 올리지 않습니다. */
  buyerActivityFile: "data/buyer-activity.json",

  /** 가상 홍보 계정 (/promo). 실제 SNS와 연결되지 않는 데모용입니다. */
  promo: {
    account: "nulook_samplesale",
    displayName: "NULOOK 샘플세일",
    bio: ["누룩코리아 샘플 최대 70% 할인 중", "한 장뿐인 샘플 · 사이즈 한정", "👇 샘플세일 바로가기"],
    /** 가상 숫자 (팔로워는 캠페인 진행에 따라 조금씩 늘어납니다) */
    baseFollowers: 12480,
    following: 38,
    /** 광고 게시물 6개: 들어갈 샘플번호와 문구. 링크는 /sale?utm_source=promo&post=번호 */
    posts: [
      { sampleIds: ["CN-SMP-007"], headline: "WINTER COAT\n50% OFF", caption: "울 블렌드 롱코트, 샘플 단 한 벌씩. 이번 겨울 가장 따뜻한 할인 🧥" },
      { sampleIds: ["CN-SMP-005", "CN-SMP-008"], headline: "OUTER\nUP TO 70%", caption: "데님 트러커부터 숏 패딩 베스트까지. 아우터 샘플 최대 70% OFF" },
      { sampleIds: ["CN-SMP-003", "CN-SMP-004"], headline: "KNIT\nLAST PIECES", caption: "니트 가디건·케이블 조끼, 남은 수량 단 2~3개 🧶" },
      { sampleIds: ["CN-SMP-013", "CN-SMP-014"], headline: "DRESS\n70% OFF", caption: "코튼 플레어 원피스와 셔츠 원피스. 봄 샘플 미리 만나보세요 🌸" },
      { sampleIds: ["CN-SMP-016", "CN-SMP-018"], headline: "BOTTOMS\n70% OFF", caption: "와이드 슬랙스, 카고 팬츠 — 하의 샘플 70% 할인" },
      { sampleIds: ["CN-SMP-020", "CN-SMP-021", "CN-SMP-022"], headline: "ACCESSORIES\nFROM 8,700원", caption: "토트백·버킷햇·볼캡, 선물하기 좋은 잡화 샘플 🎁" },
    ],
  },

  /** 광고 인사이트 시뮬레이션 (/insights) */
  campaign: {
    /**
     * 캠페인 시작 시각. "auto"면 '어제 오전 9시(한국 시간)'로 잡아서 언제 열어도 캠페인이 진행 중으로 보입니다.
     * 고정하려면 "2026-12-08T09:00:00+09:00"처럼 적으세요.
     */
    startsAt: "auto" as string,
    /** 캠페인 기간(시간) */
    durationHours: 72,
    /** 시작 직후 시간당 노출수 (시뮬레이션 규모) */
    peakImpressionsPerHour: 2400,
  },
} as const;
