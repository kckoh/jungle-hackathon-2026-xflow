// 매장 직원 에이전트: OpenAI Responses API + 함수 도구 루프. 매장 앱 연결 전 단독 테스트용.
import OpenAI from 'openai';
import { buildInstructions } from './persona.js';
import { getStaff, DM_TALK, DM_LINE, asksUnknown } from './brands.js';
import { TOOL_DEFS, makeTools, loadCatalog, cartSummary } from './tools.js';
import { mentionedProducts, aliasesFor } from './aliases.js';
import { findAmounts, allowedAmounts, badAmounts, maskAmounts, readBudget, overBudgetMentions, SAYS_OVER } from './prices.js';

export const DEFAULT_AGENT_MODEL = 'gpt-5.4-mini';
const aliasName = (p) => aliasesFor(p).ko || p.name;

// 응답에 메시지가 여러 개(중간 commentary + final_answer) 오면 output_text 가 겹쳐 붙어서, 마지막 최종 메시지만 씀
function finalText(res) {
  const msgs = (res.output || []).filter((o) => o.type === 'message');
  const last = msgs.filter((m) => m.phase === 'final_answer').pop() || msgs.pop();
  const text = last?.content?.filter((c) => c.type === 'output_text').map((c) => c.text).join('');
  return (text || res.output_text || '').trim();
}

export function createStaffAgent({ apiKey = process.env.OPENAI_API_KEY, model = process.env.OPENAI_AGENT_MODEL || DEFAULT_AGENT_MODEL, catalog: rawCatalog = loadCatalog(), client, brand = 'ader', gender, staff = getStaff(brand, gender) } = {}) {
  if (!client && !apiKey) throw new Error('.env 에 OPENAI_API_KEY 가 없어요');
  // 사이트에서 확인하지 않은 사이즈(수집 스크립트 기본값)는 직원이 사실로 말하지 않게 숨김
  const catalog = staff.trustSizes === false
    ? { ...rawCatalog, products: (rawCatalog.products || []).map((p) => ({ ...p, displaySizes: p.sizes, sizes: [] })) }
    : rawCatalog;
  const openai = client || new OpenAI({ apiKey });
  let cart = []; // 손님 장바구니 [{ id, size }] (가격은 get_cart 가 카탈로그로 다시 계산)
  let budget = null; // 손님이 말한 예산(원). "예산 상관없어"면 해제
  let recent = []; // 이번 대화에서 나온 상품 id (최근 것이 앞)
  let viewing = null; // 손님이 지금 보고 있는 상품 id (매장 연결 시 브라우저가 보냄)
  const remember = (ids) => { for (const id of [].concat(ids).filter(Boolean).reverse()) recent = [id, ...recent.filter((x) => x !== id)].slice(0, 12); };
  let actions = []; // 이번 답변에서 한 일 (매장 화면이 실제 장바구니에 반영) [{ type:'add_to_cart', id, size, qty }]
  // 담기: 서버 쪽 장바구니도 바로 갱신 (같은 답변에서 같은 상품·사이즈를 또 담으려 하면 한 번만)
  const addItem = ({ id, size, qty }) => {
    if (actions.some((a) => a.type === 'add_to_cart' && a.id === id && a.size === size)) return { duplicate: true };
    const hit = cart.find((c) => c.id === id && c.size === size);
    if (hit) hit.qty = Math.min(20, hit.qty + qty); else cart.push({ id, size, qty });
    actions.push({ type: 'add_to_cart', id, size, qty });
    remember(id);
    return {};
  };
  const tools = makeTools(catalog, () => cart, () => budget, () => ({ ids: recent, viewing }), addItem);
  const setViewing = (id) => { viewing = id && catalog.products.some((p) => p.id === id) ? id : null; if (viewing) remember(viewing); };
  const setCart = (items) => { cart = Array.isArray(items) ? items.slice(0, 50).map((i) => ({ id: String(i?.id ?? '').slice(0, 64), size: i?.size == null ? null : String(i.size).slice(0, 10), qty: Math.max(1, Math.min(20, Math.floor(Number(i?.qty) || 1))) })) : []; };
  const instructions = buildInstructions(catalog, staff);
  let input = []; // 대화 기록 (Responses API 입력 형식)
  let budgets = []; // 손님이 말한 금액(예산). 답변 가격 검사에서 허용

  // 모델 호출 + 도구 루프 → 최종 답변 텍스트
  async function run({ maxSteps, onTool }) {
    for (let step = 0; step < maxSteps; step++) {
      const res = await openai.responses.create({ model, instructions, input, tools: TOOL_DEFS, store: false, include: ['reasoning.encrypted_content'] });
      input.push(...res.output);
      const calls = res.output.filter((o) => o.type === 'function_call');
      if (!calls.length) return finalText(res);
      for (const c of calls) {
        let out;
        try { out = tools[c.name] ? tools[c.name](JSON.parse(c.arguments || '{}')) : { error: 'unknown tool' }; }
        catch (e) { out = { error: String(e.message || e) }; }
        onTool?.(c.name, c.arguments, out);
        // 도구에서 나온 상품 기억: 상세 조회·사이즈 상품은 그 상품, 검색은 위 3개
        if (c.name === 'get_product' && out?.id) remember(out.id);
        if (c.name === 'get_cart' && out?.items) remember(out.items.map((i) => i.id));
        if (c.name === 'search_products' && out?.count) remember(out.products.slice(0, 3).map((p) => p.id));
        input.push({ type: 'function_call_output', call_id: c.call_id, output: JSON.stringify(out) });
      }
    }
    return '잠시만요, 다시 한 번 말씀해 주시겠어요?';
  }

  async function say(text, { maxSteps = 5, onTool, onPriceFix, cart: cartItems, viewing: view } = {}) {
    actions = [];
    if (cartItems) setCart(cartItems); // 매장(브라우저)이 보낸 현재 장바구니
    if (view !== undefined) setViewing(view); // 손님이 지금 보고 있는 상품
    if (viewing) {
      const p = catalog.products.find((x) => x.id === viewing);
      input.push({ role: 'developer', content: `[매장 상황] 손님이 지금 보고 있는 상품: [${p.id}] ${aliasName(p)} (${p.name}). 손님이 "이거", "이 옷"이라고 하면 이 상품이다.` });
    } else {
      input.push({ role: 'developer', content: '[매장 상황] 손님이 지금 보고 있는 상품 없음. "지금 보고 계신 상품" 같은 말은 하지 말고, "이거"가 무엇인지 모르면 이번 대화에서 나온 상품(get_recent_products)으로 찾거나 짧게 물어본다.' });
    }
    const msg = String(text).slice(0, 2000);
    budgets.push(...findAmounts(msg).map((a) => a.value));
    const b = readBudget(msg);
    if (b) { budget = b.budget; if (budget) budgets.push(budget); }
    input.push({ role: 'user', content: msg });
    let answer = await run({ maxSteps, onTool });

    // 가격 검사: 데이터에 없는 금액이면 한 번 다시 답하게 하고, 그래도 틀리면 그 금액을 안내 문구로 바꿈
    const allowed = () => allowedAmounts({ catalog, cartTotal: cartSummary(catalog, cart).total_krw, budgets });
    let bad = badAmounts(answer, allowed());
    if (bad.length) {
      onPriceFix?.('retry', bad.map((b) => b.raw));
      input.push({ role: 'developer', content: `방금 답변의 가격 ${bad.map((b) => `"${b.raw}"`).join(', ')} 이(가) 매장 데이터와 달라요. 상품 목록·도구 결과에 있는 정확한 가격(₩ 숫자 그대로)으로 같은 내용을 다시 답하세요. 가격이 확실하지 않으면 가격을 말하지 마세요.` });
      answer = await run({ maxSteps, onTool });
      bad = badAmounts(answer, allowed());
      if (bad.length) { onPriceFix?.('mask', bad.map((b) => b.raw)); answer = maskAmounts(answer, bad); }
    }

    // 예산 검사: 예산을 넘는 상품을 말하면서 넘는다는 말이 없으면 한 번 다시 답하게 함
    const over = overBudgetMentions(answer, catalog, budget);
    if (over.length && !SAYS_OVER.test(answer)) {
      onPriceFix?.('budget', over.map((o) => `${o.name} ₩${o.price.toLocaleString('ko-KR')}`));
      input.push({ role: 'developer', content: `손님 예산은 ₩${budget.toLocaleString('ko-KR')}이에요. 방금 답변의 ${over.map((o) => `${o.name}(₩${o.price.toLocaleString('ko-KR')})`).join(', ')} 은(는) 예산을 넘어요. 예산을 넘는 상품은 빼고 다시 답하거나, 꼭 말해야 하면 "예산을 넘는다"고 분명히 밝히세요.` });
      answer = await run({ maxSteps, onTool });
      const bad2 = badAmounts(answer, allowed());
      if (bad2.length) { onPriceFix?.('mask', bad2.map((x) => x.raw)); answer = maskAmounts(answer, bad2); }
    }
    // 모르는 매장 정보(화장실·주차·배송·할인 등)를 물었는데 DM 문의 멘트가 없으면 한 번 다시 답하게 하고, 그래도 없으면 끝에 붙임
    if (asksUnknown(msg) && !DM_TALK.test(answer)) {
      onPriceFix?.('dm', [msg]);
      input.push({ role: 'developer', content: `손님 질문은 매장 데이터에 없는 매장 시설·운영 정보예요. 지어내지 말고 "모를 때" 규칙대로 짧게 답하고 인스타 DM 문의 멘트를 꼭 넣으세요. 예: "그건 저도 잘 몰라서요 ㅎㅎ ${DM_LINE}"` });
      answer = await run({ maxSteps, onTool });
      if (!DM_TALK.test(answer)) answer = `${answer.replace(/\s+$/, '')} ${DM_LINE}`.trim();
    }
    remember(mentionedProducts(answer, catalog).map((p) => p.id)); // 답변에서 말한 상품도 기억
    return answer;
  }

  return { persona: staff, brand, model, catalog, say, takeActions: () => { const a = actions; actions = []; return a; }, setCart, getCart: () => cart.slice(), getBudget: () => budget, setViewing, getRecent: () => recent.slice(), reset: () => { input = []; budgets = []; budget = null; recent = []; viewing = null; } };
}
