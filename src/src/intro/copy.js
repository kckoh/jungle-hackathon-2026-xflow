// 인트로에 나오는 브랜드 문구. 공식 사이트 소개 페이지에 있는 표현만 짧게 옮겼어요.
// 페이지에 없는 내용(연도, 수상, 매출 같은 것)은 넣지 않아요. 문구를 바꿀 때도 출처 페이지에서 확인해 주세요.

export const ADER = {
  // 출처: https://www.adererror.com/kr/introduce , https://www.adererror.com/en/introduce (2026-12-13 확인)
  //       블루마크 문구는 같은 사이트의 Bluemark 안내 (2026-12-13 확인)
  source: 'adererror.com 브랜드 소개',
  word: 'ADERERROR', // 공식 사이트 표기
  meta: ['POST-MINIMAL AESTHETICS', 'GLOBAL FASHION BRAND'],
  unexpected: 'unexpected',
  statement: ['포스트 미니멀 미학을 기반으로', ['뜻밖의', ' 경험을 전달하는'], '글로벌 패션 브랜드'],
  statementEn: 'Post-Minimal aesthetics, creating unexpected experiences.',
  lines: [
    { no: '01', name: 'Main Collection', desc: '브랜드의 비전을 선보이는 라인' },
    { no: '02', name: 'Significant', desc: '브랜드 아카이브를 간결하게 재해석한 컨템포러리 라인' },
    { no: '03', name: 'Essence', desc: '핵심 소재와 실루엣을 중심으로 한 실용적인 시스템 웨어' },
  ],
  beyond: { from: 'FASHION', to: ['DESIGN', 'ART', 'SPACE'], ko: '패션을 넘어 디자인, 아트, 공간을 아우르는 크리에이티브', en: 'Extending beyond fashion into design, art, and space.' },
  bluemark: { title: 'BLUEMARK', ko: '블루 — 청렴함, 순수함, 오리지널리티' },
};

export const HATCHINGROOM = {
  // 출처: https://hatchingroom.com/shopinfo/contact.html "About & Stockist" (2026-12-13 확인, 국문·영문 소개와 매장 목록)
  source: 'hatchingroom.com About',
  word: 'HATCHINGROOM',
  born: { ko: '새로운 것이 탄생하는 장소', en: 'where new things are born' },
  reinterpret: { ko: '기존의 의복을 재해석합니다', en: 'reinterpreting existing clothing' },
  silhouette: { ko: '유려한 실루엣', en: 'Fluid silhouette', sub: '착용자를 생각하는 디테일' },
  daily: { ko: '‘눈에 담긴 일상’에서 영감을 받아 이를 기록하고 담아냅니다', en: 'The Daily Life in Our Eyes' },
  colors: { ko: '자연을 닮은 부드러운 색은 시간이 지나도 변함없습니다', en: 'Soft colors that resemble nature' },
  stores: ['SEONGSU FLAGSHIP', 'YONGSAN IPARK MALL', 'JAMSIL LOTTE WORLD MALL'],
};
