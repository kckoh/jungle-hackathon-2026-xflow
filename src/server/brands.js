// 매장으로 열 수 있는 브랜드 목록. 브랜드마다 상품 목록 파일과 수집 스크립트가 따로 있어요.
// 첫 번째 항목이 기본 브랜드이고, 기존 catalog.json 을 그대로 씁니다.
export const BRANDS = [
  { id: 'ader', name: 'ADER error', label: '아더에러', site: 'adererror.com', catalogFile: 'catalog.json', script: 'fetch-ader.mjs', accent: 0x1f3fd1,
    // 출처: adererror.com/kr/introduce
    intro: '포스트 미니멀 미학을 바탕으로 뜻밖의 경험을 전하는 글로벌 패션 브랜드예요. 패션을 넘어 디자인, 아트, 공간으로 세계관을 넓히고 있어요.' },
  { id: 'hatchingroom', name: 'HATCHINGROOM', label: '해칭룸', site: 'hatchingroom.com', catalogFile: 'catalog-hatchingroom.json', script: 'fetch-hatchingroom.mjs', accent: 0x5d6b4a,
    // 출처: hatchingroom.com/shopinfo/contact.html
    intro: "'새로운 것이 탄생하는 장소'라는 뜻이에요. 기존의 옷을 다시 해석하고, 입는 사람을 생각한 디테일과 유려한 실루엣, 자연을 닮은 부드러운 색을 보여 줘요." },
];

export const getBrand = (id) => BRANDS.find((b) => b.id === id) || BRANDS[0];
