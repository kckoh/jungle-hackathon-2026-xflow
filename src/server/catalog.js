// ── 매장에 진열할 실제 상품 검색어 ─────────────────────────────
// type 은 3D 아바타에 입히는 부위, slot 은 매장 안 진열 위치입니다.
// 검색어만 바꾸면 다른 브랜드/카테고리 매장이 됩니다.
export const SECTIONS = [
  { query: '오버핏 후드티', type: 'top', style: 'hoodie', slot: 'rail', count: 4 },
  { query: '오버핏 맨투맨', type: 'top', style: 'tee', slot: 'rail', count: 2 },
  { query: '반팔 티셔츠 남녀공용', type: 'top', style: 'tee', slot: 'rail', count: 2 },
  { query: '워크 재킷', type: 'top', style: 'jacket', slot: 'rail', count: 2 },
  { query: '카고 팬츠', type: 'pants', slot: 'rail', count: 2 },
  { query: '스니커즈', type: 'shoes', slot: 'shelf', count: 8 },
  { query: '볼캡', type: 'cap', slot: 'tableL', count: 3 },
  { query: '크로스백', type: 'bag', slot: 'tableR', count: 3 },
];
