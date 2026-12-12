// 브랜드별 매장 직원 설정. 브랜드 id 는 server/brands.js 의 BRANDS 와 같아요.
// - name: 가상의 직원 이름 (실존 인물 아님)
// - notes: 공식 사이트 소개 페이지에 있는 내용만 요약 (한 줄에 하나, 페이지에 없는 내용은 넣지 않기)
// - instagram: 공식 사이트 HTML 에 있는 인스타그램 링크만 (못 찾으면 빈 값 → 링크를 붙이지 않음)
// - trustSizes: 카탈로그 sizes 가 사이트에서 확인한 값이면 true. 수집 스크립트가 넣은 기본값이면 false (직원이 사이즈를 사실처럼 말하지 않게)

export const STAFF = {
  ader: {
    name: '한서윤',
    store: 'NOVA DEPT. 아더에러 매장',
    greeting: '어서 오세요, 아더에러 매장이에요. 저는 직원 한서윤이에요. 선물 찾으세요, 아니면 직접 입으실 거예요?',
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
    name: '윤도하',
    store: 'NOVA DEPT. 해칭룸 매장',
    greeting: '어서 오세요, 해칭룸 매장이에요. 저는 직원 윤도하예요. 선물 찾으세요, 아니면 직접 입으실 거예요?',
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

export const getStaff = (brandId) => STAFF[brandId] || STAFF.ader;

// 답변에 "인스타/DM/디엠" 문의 멘트가 있으면 공식 인스타 링크를 붙여요. 링크는 모델이 쓰지 않고 서버가 붙여요.
const DM_TALK = /인스타|instagram|\bDM\b|디엠/i;
export function linksFor(reply, staff) {
  if (!staff?.instagram || !DM_TALK.test(String(reply || ''))) return [];
  return [{ label: '공식 인스타그램', url: staff.instagram }];
}
