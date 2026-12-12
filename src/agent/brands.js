// 브랜드별 매장 직원 설정. 브랜드 id 는 server/brands.js 의 BRANDS 와 같아요.
// - people: 매장에 서는 직원 아바타 성별별 가상 이름 (실존 인물 아님). 손님 아바타와 반대 성별 직원이 나와요
// - name: people 중 기본 직원 (성별을 안 보냈을 때)
// - hello: 인사말 앞부분. 뒤에 "저는 직원 OOO이에요/예요" 가 붙어요
// - notes: 공식 사이트 소개 페이지에 있는 내용만 요약 (한 줄에 하나, 페이지에 없는 내용은 넣지 않기)
// - instagram: 공식 사이트 HTML 에 있는 인스타그램 링크만 (못 찾으면 빈 값 → 링크를 붙이지 않음)
// - trustSizes: 카탈로그 sizes 가 사이트에서 확인한 값이면 true. 수집 스크립트가 넣은 기본값이면 false (직원이 사이즈를 사실처럼 말하지 않게)

export const STAFF = {
  ader: {
    people: { female: '한서윤', male: '정우진' },
    gender: 'female',
    name: '한서윤',
    store: 'XFLOW DEPT. 아더에러 매장',
    hello: '어서 오세요~ 아더에러 매장이에요.',
    // 출처: adererror.com/kr/introduce (2026-12-12 확인)
    notes: `
아더에러(ADER error)는 포스트 미니멀(Post-Minimal) 미학을 기반으로 뜻밖의 경험을 전달하는 글로벌 패션 브랜드다.
라인은 세 가지다: 브랜드의 비전을 보여주는 Main Collection, 브랜드 아카이브를 간결하게 재해석한 컨템포러리 라인 Significant, 핵심 소재와 실루엣을 중심으로 실용적인 시스템 웨어를 제안하는 Essence.
패션을 넘어 디자인, 아트, 공간을 아우르는 크리에이티브로 브랜드 세계관을 넓히고 있다.
공식 온라인 스토어는 한국, 글로벌, 일본 3개 지역에서 운영된다.
블루마크(Bluemark)는 가품 근절로 브랜드 가치와 소비자를 보호하는 정품 인증 캠페인이다.
운영사는 Five Space Co., Ltd.(서울 성동구)다.
`,
    // 출처: adererror.com/kr 페이지의 공식 Organization 정보(sameAs) "http://instagram.com/ader_error" (2026-12-13 확인)
    instagram: 'https://www.instagram.com/ader_error/',
    trustSizes: true, // fetch-ader.mjs 는 확인된 사이즈만 sizes 에 넣고(지금은 빈 배열) 표시용은 displaySizes 로 따로 둬요
  },
  hatchingroom: {
    people: { male: '윤도하', female: '김하린' },
    gender: 'male',
    name: '윤도하',
    store: 'XFLOW DEPT. 해칭룸 매장',
    hello: '어서 오세요~ 해칭룸 매장이에요.',
    // 출처: hatchingroom.com/shopinfo/contact.html "About & Stockist" (2026-12-13 확인)
    notes: `
해칭룸(HATCHINGROOM)은 새로운 것이 탄생하는 장소라는 뜻으로, 기존의 의복을 재해석하는 브랜드다.
급진적인 변화보다 착용자를 생각하는 디테일과 유려한 실루엣을 보여준다.
'눈에 담긴 일상'에서 영감을 받아 이를 기록하고 담아낸다.
자연을 닮은 부드러운 색을 쓴다.
오프라인 매장은 성수 플래그십 스토어, 용산 아이파크몰, 잠실 롯데월드몰에 있다.
운영사는 (주)아카이브코(서울 성동구)다.
`,
    // 출처: hatchingroom.com/shopinfo/contact.html 의 Instagram 항목 "@hatching.room" 링크 (2026-12-13 확인)
    instagram: 'https://www.instagram.com/hatching.room/',
    trustSizes: false, // fetch-hatchingroom.mjs 는 종류별 기본 사이즈를 넣어서, 직원은 사이즈 목록을 사실로 말하지 않아요
  },
};

// 받침 있으면 "이에요", 없으면 "예요"
const iyeyo = (name) => { const c = name.charCodeAt(name.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이에요' : '예요'; };
// 첫 인사는 무엇을 도와드릴지만. "선물이세요?" 같은 질문은 손님이 추천을 원할 때 대화 중에 해요
export const greetingOf = (st) => `${st.hello} 저는 직원 ${st.name}${iyeyo(st.name)}. 필요한 제품 있으시면 편하게 말씀 주세요~`;

// gender: 'female' | 'male' (매장에 보이는 직원 아바타 성별). 없거나 이상하면 브랜드 기본 직원
export function getStaff(brandId, gender) {
  const base = STAFF[brandId] || STAFF.ader;
  const g = gender === 'female' || gender === 'male' ? gender : base.gender;
  const st = { ...base, gender: g, name: base.people[g] };
  return { ...st, greeting: greetingOf(st) };
}

// 답변에 "인스타/DM/디엠" 문의 멘트가 있으면 공식 인스타 링크를 붙여요. 링크는 모델이 쓰지 않고 서버가 붙여요.
export const DM_TALK = /인스타|instagram|\bDM\b|디엠/i;
export const DM_LINE = '문의는 인스타 DM으로 부탁드려요 ~^^';
// 매장 데이터에 없는 시설·운영 질문 (가격·소재·사이즈처럼 데이터로 답하는 질문은 빼요)
const UNKNOWN_TOPIC = /화장실|주차|영업\s*시간|몇\s*시(?!간)|문\s*(여|닫)|위치|오시는\s*길|찾아\s*가|배송|택배|교환|환불|반품|재입고|입고\s*(일|언제|예정)|할인|세일|쿠폰|적립|재고|몇\s*개\s*남|품절|포장|피팅\s*예약|예약/;
const DATA_TOPIC = /얼마|가격|소재|원단|사이즈|실측|색깔|색상|담아/;
export const asksUnknown = (msg) => UNKNOWN_TOPIC.test(String(msg || '')) && !DATA_TOPIC.test(String(msg || ''));
export function linksFor(reply, staff) {
  if (!staff?.instagram || !DM_TALK.test(String(reply || ''))) return [];
  return [{ label: '공식 인스타그램', url: staff.instagram }];
}
