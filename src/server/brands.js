// 매장으로 열 수 있는 브랜드 목록. 브랜드마다 상품 목록 파일과 수집 스크립트가 따로 있어요.
// 첫 번째 항목이 기본 브랜드이고, 기존 catalog.json 을 그대로 씁니다.
export const BRANDS = [
  { id: 'ader', name: 'ADER error', label: '아더에러', site: 'adererror.com', catalogFile: 'catalog.json', script: 'fetch-ader.mjs', accent: 0x1f3fd1 },
  { id: 'hatchingroom', name: 'HATCHINGROOM', label: '해칭룸', site: 'hatchingroom.com', catalogFile: 'catalog-hatchingroom.json', script: 'fetch-hatchingroom.mjs', accent: 0x5d6b4a },
];

export const getBrand = (id) => BRANDS.find((b) => b.id === id) || BRANDS[0];
