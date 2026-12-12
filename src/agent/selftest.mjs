#!/usr/bin/env node
// 키 없이 도구·에이전트 루프를 검사: node agent/selftest.mjs   (LIVE=1 이면 실제 OpenAI 로 한 번 대화)
import assert from 'assert/strict';
import path from 'path';
import { fileURLToPath } from 'url';
import { makeTools, loadCatalog, cartSummary, readableMaterial, matchSize } from './tools.js';
import { createStaffAgent } from './agent.js';
import { findAmounts, readBudget, overBudgetMentions, maskAmounts } from './prices.js';
import { STAFF, getStaff, linksFor, asksUnknown, DM_LINE } from './brands.js';
import { loadDotEnv } from '../server/config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sample = loadCatalog(path.join(HERE, 'sample-catalog.json'));
const t = makeTools(sample);

assert.ok(sample.products.length >= 5, '샘플 상품');
assert.ok(t.search_products({ query: null, kind: 'top', max_price_krw: null }).count > 0, '상의 검색');
const none = t.search_products({ query: '없는상품xyz', kind: null, max_price_krw: null });
assert.equal(none.count, 0, '없는 검색어');
assert.ok(none.fallback && none.products.length > 0, '0건이면 fallback 목록');
assert.equal(t.search_products({ query: '그레이 핑크 블랙', kind: 'top', max_price_krw: null }).products[0].id, 'nv-hood-gry', '한글 색·단어별 점수');
assert.ok(t.search_products({ query: null, kind: null, max_price_krw: 60000 }).products.every((p) => p.price <= 60000), '가격 필터');
assert.ok(t.get_product({ id: 'nope' }).error, '없는 id');
assert.equal(t.recommend_size({ height_cm: 178, build: 'regular', kind: 'top', available_sizes: null }).size, 'L');
assert.equal(t.recommend_size({ height_cm: 160, build: 'slim', kind: 'pants', available_sizes: ['1', '2', '3'] }).size, '1');
assert.equal(t.recommend_size({ height_cm: 185, build: 'broad', kind: 'top', available_sizes: ['1', '2', '3'] }).size, '3');
const noSize = makeTools({ products: [{ id: 'x1', type: 'top', price: 1, sizes: [] }] });
assert.equal(noSize.recommend_size({ height_cm: 175, build: 'regular', kind: 'top', product_id: 'x1', available_sizes: null }).size, null, '사이즈 미확인 상품');
assert.equal(t.recommend_size({ height_cm: 178, build: 'regular', kind: 'top', product_id: 'nv-jean-ind', available_sizes: null }).size, '32', '상품 사이즈 사용');
assert.equal(noSize.recommend_size({ height_cm: 175, build: 'regular', kind: 'top', product_id: null, available_sizes: null }).size, null, '매장 전체가 사이즈 미확인');
assert.equal(noSize.recommend_size({ height_cm: 175, build: 'regular', kind: 'top', product_id: null, available_sizes: ['상품 페이지에서 확인'] }).size, null, '안내문은 사이즈 아님');
// 장바구니: 가격은 카탈로그 기준으로 다시 계산, 없는 id 는 제외
const cart = cartSummary(sample, [{ id: 'nv-tee-wht', size: 'L', price: 1 }, { id: 'nv-pant-blk', size: 'M' }, { id: 'fake-id' }]);
assert.equal(cart.count, 2, '없는 id 제외');
assert.equal(cart.total_krw, 39000 + 79000, '카탈로그 가격으로 합계');
assert.deepEqual(cart.excluded_unknown_ids, ['fake-id']);
assert.equal(makeTools(sample, () => []).get_cart().total_krw, 0, '빈 장바구니');
assert.ok('material' in t.get_product({ id: 'nv-tee-wht' }), '상세 필드');
assert.equal(readableMaterial('[Main] 면 75, 폴리에스터 25 / [Sub] 면 97, 폴리우레탄 3'), '겉감: 면 75%, 폴리에스터 25% / 보조 원단: 면 97%, 폴리우레탄 3%');
assert.equal(readableMaterial('[Main] 나일론 100 / [Sub 1] 나일론 100 / [Lining] 폴리에스터 65, 면 35'), '겉감: 나일론 100% / 보조 원단 1: 나일론 100% / 안감: 폴리에스터 65%, 면 35%');
console.log('도구 테스트 통과');

// 가짜 OpenAI 클라이언트로 도구 호출 루프 검사
let calls = 0;
const fake = { responses: { create: async (req) => {
  calls++;
  if (calls === 1) return { output: [{ type: 'function_call', call_id: 'c1', name: 'search_products', arguments: JSON.stringify({ query: null, kind: 'top', max_price_krw: null }) }], output_text: '' };
  const out = req.input.find((i) => i.type === 'function_call_output');
  assert.ok(out && JSON.parse(out.output).count > 0, '도구 결과가 모델에 전달됨');
  return { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '상의 추천드릴게요.' }] }], output_text: '상의 추천드릴게요.' };
} } };
const a = createStaffAgent({ client: fake, catalog: sample });
assert.equal(await a.say('상의 보여줘', { cart: [{ id: 'nv-cap-blk', size: 'FREE' }] }), '상의 추천드릴게요.');
assert.equal(calls, 2);
assert.equal(a.getCart().length, 1, 'say 의 cart 옵션으로 장바구니 갱신');
console.log('에이전트 루프 테스트 통과');

// 가격 검사: 표기 찾기 + 틀린 가격 → 한 번 다시 답하게 → 그래도 틀리면 문구로 치환
assert.deepEqual(findAmounts('₩39,000 / 79,000원 / 12만 9천 원 / ₁₃₉,₀₀₀원 / 30만원대 / 2사이즈').map((a) => a.value), [39000, 79000, 129000, 139000, 300000]);
const priceClient = (answers) => { let i = 0; const seen = []; return { seen, responses: { create: async (req) => { seen.push(req.input.at(-1)); const text = answers[Math.min(i++, answers.length - 1)]; return { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }], output_text: text }; } } }; };
const pc = priceClient(['티셔츠는 ₁₃₉,₀₀₀원이에요.', '티셔츠는 ₩39,000이에요.']);
const pa = createStaffAgent({ client: pc, catalog: sample });
assert.equal(await pa.say('티셔츠 얼마예요? 예산은 5만원'), '티셔츠는 ₩39,000이에요.', '틀린 가격이면 재생성');
assert.equal(pc.seen[1].role, 'developer', '보정 요청 전달');
const pc2 = priceClient(['니트는 ₩61,000이에요.']);
const masked = await createStaffAgent({ client: pc2, catalog: sample }).say('니트 얼마?');
assert.ok(!masked.includes('61,000') && masked.includes('판매 페이지'), '두 번 틀리면 치환');
const mtxt = '좋은 선택이에요. 니트는 ₩61,000이에요. 입어보실래요?';
assert.equal(maskAmounts(mtxt, findAmounts(mtxt)).replace(/\s+/g, ' '), '좋은 선택이에요. 그 가격은 상품 눌러서 판매 페이지에서 확인 부탁드려요~ 입어보실래요?', '틀린 가격 문장만 바꿈');
const pc3 = priceClient(['예산 5만원이면 ₩39,000 티셔츠가 맞고 1만 1천 원 남아요.']);
assert.equal((await createStaffAgent({ client: pc3, catalog: sample }).say('5만원 예산')).includes('판매 페이지'), false, '예산·남은 금액 허용');
console.log('가격 검사 테스트 통과');

// 예산: 읽기·해제·검색 자동 적용·예산 초과 언급 보정
assert.deepEqual(readBudget('직접 입을 거고 30만원'), { budget: 300000 });
assert.deepEqual(readBudget('5만원대 상의'), { budget: 59999 });
assert.deepEqual(readBudget('예산 상관없어요'), { budget: null });
assert.deepEqual(readBudget('더 비싸도 돼요'), { budget: null });
assert.equal(readBudget('이거 재고 있어요?'), null);
assert.deepEqual(overBudgetMentions('오버핏 후디랑 볼캡 어때요', sample, 60000).map((o) => o.name), ['오버핏 후디']);
const bt = makeTools(sample, () => [], () => 60000).search_products({ query: null, kind: 'top', max_price_krw: null });
assert.ok(bt.applied_budget_krw === 60000 && bt.products.every((p) => p.price <= 60000), '검색에 예산 자동 적용');
const bc = priceClient(['오버핏 후디 ₩89,000 추천해요.', '예산 안에서는 라운드 니트 ₩59,000이 좋아요.']);
const ba = createStaffAgent({ client: bc, catalog: sample });
assert.equal(await ba.say('상의 추천해줘 예산 6만원'), '예산 안에서는 라운드 니트 ₩59,000이 좋아요.', '예산 초과 언급 → 재생성');
assert.equal(ba.getBudget(), 60000);
const bc2 = priceClient(['오버핏 후디는 ₩89,000이라 예산을 넘어요.']);
assert.equal(await createStaffAgent({ client: bc2, catalog: sample }).say('예산 6만원인데 후디는?'), '오버핏 후디는 ₩89,000이라 예산을 넘어요.', '넘는다고 밝히면 그대로');
await ba.say('예산 상관없어요');
assert.equal(ba.getBudget(), null, '예산 해제');
console.log('예산 테스트 통과');

// 애매한 말: 한국어 별칭 검색, 최근 언급 우선, 보고 있는 상품(viewing)
const fx = { products: [
  { id: 'f-tee-pk', name: 'Sig; BL Tag T-Shirt 07 (Pink)', type: 'top', color: 'Pink', price: 129000, sizes: [], details: ['전면 미니 로고 패치'] },
  { id: 'f-tee-cc', name: 'Sig; BL Tag T-Shirt 07 (Charcoal)', type: 'top', color: 'Charcoal', price: 129000, sizes: [] },
  { id: 'f-bn-gr', name: 'Sow Beanie (Grey)', type: 'cap', color: 'Grey', price: 230000, sizes: [] },
  { id: 'f-bn-nr', name: 'Sow Beanie (Noir)', type: 'cap', color: 'Noir', price: 230000, sizes: [] },
  { id: 'f-sh-gr', name: 'Revint Plaid Shirt (Grey)', type: 'top', color: 'Grey', price: 520000, sizes: [] },
  { id: 'f-sw-nr', name: 'Sow Sweatshirt (Noir)', type: 'top', color: 'Noir', price: 420000, sizes: [] },
] };
const ft = makeTools(fx);
const top1 = (q) => ft.search_products({ query: q, kind: null, max_price_krw: null }).products[0]?.id;
assert.equal(top1('핑크 반팔티'), 'f-tee-pk', '핑크 반팔티');
assert.equal(top1('회색 비니'), 'f-bn-gr', '회색 비니');
assert.equal(top1('검정 셔츠'), 'f-sh-gr', '셔츠는 맨투맨보다 셔츠 우선');
assert.equal(top1('체크무늬'), 'f-sh-gr', '체크무늬');
assert.equal(top1('로고 있는 반팔티는'), 'f-tee-pk', '디테일 단어 + 조사');
const rt = makeTools(fx, () => [], () => null, () => ({ ids: ['f-bn-nr'], viewing: 'f-bn-gr' }));
assert.equal(rt.search_products({ query: '비니', kind: null, max_price_krw: null }).products[0].id, 'f-bn-nr', '최근 언급 상품 우선');
assert.equal(rt.get_recent_products().viewing.id, 'f-bn-gr', 'viewing 노출');
let seenInput = null;
const vc = { responses: { create: async (req) => { seenInput = req.input; return { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '회색 비니는 ₩230,000이에요.' }] }], output_text: '' }; } } };
const va = createStaffAgent({ client: vc, catalog: fx });
assert.equal(await va.say('이거 얼마예요?', { viewing: 'f-bn-gr' }), '회색 비니는 ₩230,000이에요.');
assert.ok(seenInput.some((i) => i.role === 'developer' && i.content.includes('f-bn-gr')), '보고 있는 상품이 모델에 전달됨');
const nv = createStaffAgent({ client: vc, catalog: fx });
await nv.say('안녕하세요');
assert.ok(seenInput.some((i) => i.role === 'developer' && i.content.includes('보고 있는 상품 없음')), '보고 있는 상품 없음도 알려줌');
assert.equal(makeTools(fx).get_recent_products().viewing_note, '손님이 지금 보고 있는 상품 없음');
assert.equal(va.getRecent()[0], 'f-bn-gr', '답변 속 한국어 이름도 기억');
console.log('애매한 말 테스트 통과');

// 브랜드·수량·링크
const qc = cartSummary(sample, [{ id: 'nv-tee-wht', size: 'L', qty: 2 }, { id: 'nv-cap-blk', qty: 99 }]);
assert.equal(qc.total_krw, 39000 * 2 + 29000 * 20, '수량 반영(최대 20)');
assert.equal(qc.count, 22);
const hr = createStaffAgent({ client: vc, catalog: sample, brand: 'hatchingroom' });
assert.equal(hr.persona.name, '윤도하');
assert.ok(hr.catalog.products.every((p) => p.sizes.length === 0 && p.displaySizes), '확인 안 된 사이즈는 직원에게 숨김');
assert.deepEqual(linksFor('그건 인스타 DM으로 문의 부탁드립니다~', getStaff('ader')), [{ label: '공식 인스타그램', url: 'https://www.instagram.com/ader_error/' }]);
assert.deepEqual(linksFor('핑크 반팔티는 ₩129,000이에요.', getStaff('ader')), [], '문의 멘트 없으면 링크 없음');
assert.equal(getStaff('ader').name, '한서윤', '아더에러 기본 직원');
assert.equal(getStaff('ader', 'male').name, '정우진');
assert.equal(getStaff('hatchingroom').name, '윤도하', '해칭룸 기본 직원');
assert.equal(getStaff('hatchingroom', 'female').name, '김하린');
assert.equal(getStaff('hatchingroom', 'x').gender, 'male', '이상한 성별 → 기본');
assert.match(getStaff('ader').greeting, /한서윤이에요\./);
assert.match(getStaff('hatchingroom').greeting, /윤도하예요\./);
assert.match(getStaff('ader', 'male').greeting, /정우진이에요\./);
assert.match(getStaff('hatchingroom', 'female').greeting, /김하린이에요\./);
assert.ok(Object.values(STAFF).every((st) => !st.instagram || /^https:\/\/www\.instagram\.com\/[A-Za-z0-9_.]+\/$/.test(st.instagram)), '인스타 링크 형식');
console.log('브랜드·수량·링크 테스트 통과');

// 장바구니 담기 도구
{
  const added = []; let box = [];
  const t = makeTools(sample, () => box, () => null, () => ({ ids: [], viewing: null }), (it) => { added.push(it); box = [...box, it]; return {}; });
  assert.equal(t.add_to_cart({ product_id: 'nope', size: null, qty: null }).ok, false, '없는 상품 거절');
  const ns = t.add_to_cart({ product_id: 'nv-tee-wht', size: null, qty: null });
  assert.equal(ns.needs_size, true, '사이즈 여럿이면 needs_size'); assert.deepEqual(ns.size_options, ['S', 'M', 'L', 'XL']); assert.equal(ns.sizes_confirmed, true);
  const guess = makeTools({ products: [{ id: 'g1', name: 'Guess Tee', type: 'top', price: 1000, sizes: [], displaySizes: ['1', '2'] }] }).add_to_cart({ product_id: 'g1', size: null, qty: null });
  assert.equal(guess.sizes_confirmed, false, '추정 사이즈는 확인 안 됨으로 표시'); assert.deepEqual(guess.size_options, ['1', '2']);
  assert.equal(t.add_to_cart({ product_id: 'nv-tee-wht', size: 'XXL', qty: 1 }).ok, false, '없는 사이즈 거절');
  const ok = t.add_to_cart({ product_id: 'nv-tee-wht', size: 'm사이즈', qty: 2 });
  assert.equal(ok.ok, true); assert.deepEqual(added[0], { id: 'nv-tee-wht', size: 'M', qty: 2 }); assert.equal(ok.cart.total_krw, 78000);
  assert.equal(t.add_to_cart({ product_id: 'nv-cap-blk', size: null, qty: null }).added.size, 'FREE', '사이즈 하나면 그걸로');
  assert.equal(matchSize('2사이즈', ['1', '2', '3']), '2');
  assert.equal(makeTools(sample).add_to_cart({ product_id: 'nv-cap-blk', size: null, qty: 1 }).ok, false, '담기 연결 없으면 실패');
  // 에이전트: 도구로 담으면 서버 장바구니가 바뀌고 actions 로 돌려줌. 같은 답변 안에서 두 번 담아도 한 번만
  let n = 0;
  const cc = { responses: { create: async () => {
    n++;
    if (n <= 2) return { output: [{ type: 'function_call', call_id: 'k' + n, name: 'add_to_cart', arguments: JSON.stringify({ product_id: 'nv-hood-gry', size: 'L', qty: null }) }], output_text: '' };
    return { output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '회색 후디 L 하나 담아드렸어요.' }] }], output_text: '' };
  } } };
  const ca = createStaffAgent({ client: cc, catalog: sample });
  await ca.say('회색 후디 L로 담아줘', { cart: [{ id: 'nv-cap-blk', size: 'FREE', qty: 1 }] });
  assert.deepEqual(ca.takeActions(), [{ type: 'add_to_cart', id: 'nv-hood-gry', size: 'L', qty: 1 }]);
  assert.deepEqual(ca.takeActions(), [], '한 번 가져가면 비움');
  assert.equal(ca.getCart().length, 2, '서버 장바구니에 반영');
}
console.log('장바구니 담기 테스트 통과');

// 모르는 매장 정보 → DM 멘트
assert.ok(asksUnknown('여기 화장실 어디예요?') && asksUnknown('주차 돼요?') && asksUnknown('몇 시까지 해요?'));
assert.ok(!asksUnknown('핑크 반팔티 얼마예요?') && !asksUnknown('할인 상품 담아줘') && !asksUnknown('몇 시간 입어도 괜찮아요?'), '데이터로 답할 질문은 제외');
{
  const dc = priceClient(['화장실은 왼쪽에 있어요.', '화장실은 왼쪽 안쪽이에요.']);
  const r = await createStaffAgent({ client: dc, catalog: sample }).say('여기 화장실 어디예요?');
  assert.ok(r.endsWith(DM_LINE), '두 번 다 DM 멘트 없으면 끝에 붙임');
  const dc2 = priceClient(['앗 그건 문의는 인스타 DM으로 부탁드려요 ~^^ 다른 거 보실래요?']);
  assert.equal(await createStaffAgent({ client: dc2, catalog: sample }).say('주차 돼요?'), '앗 그건 문의는 인스타 DM으로 부탁드려요 ~^^ 다른 거 보실래요?', '있으면 그대로');
  assert.match(getStaff('ader').greeting, /필요한 제품 있으시면 편하게 말씀 주세요~$/);
  assert.ok(!/선물/.test(getStaff('hatchingroom', 'female').greeting), '첫 인사에 선물 질문 없음');
}
console.log('모를 때 DM 테스트 통과');

if (process.env.LIVE) {
  loadDotEnv();
  const live = createStaffAgent({ catalog: sample });
  const r = await live.say('키 178에 보통 체형인데 5만원대 상의 추천해줘', { onTool: (n) => console.log('  [도구]', n) });
  assert.ok(r && r.length > 0);
  console.log(`실제 대화 (${live.model}):\n${r}`);
}
