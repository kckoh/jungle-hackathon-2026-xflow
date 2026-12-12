import { mentionedProducts, aliasesFor } from './aliases.js';
// 답변 속 가격 검사: 모델이 말한 금액이 데이터(상품 가격·장바구니 합계·손님 예산)에 있는지 확인해요.
// "₩129,000", "129,000원", "12만 9천 원", "30만원", 아래첨자·전각 숫자(₁₂₉ / １２９)까지 잡아요.

const MIN_AMOUNT = 1000; // "2사이즈", "3개" 같은 작은 숫자는 가격으로 보지 않음

// 텍스트에서 금액 표기를 찾아 [{ raw, value, index }] 로. NFKC 로 아래첨자·전각 숫자를 보통 숫자로 바꿔서 찾고,
// raw 는 원문 그대로라 나중에 원문에서 바꿔 끼울 수 있어요(정규화 전후 길이가 같은 경우가 많지만 원문 기준으로 다시 찾음).
export function findAmounts(text) {
  const src = String(text || '');
  const out = [];
  // 원문 글자 하나씩 정규화하면서 위치 매핑을 유지
  let norm = '';
  const map = []; // norm 의 각 글자 → 원문 위치
  for (let i = 0; i < src.length; i++) {
    const n = src[i].normalize('NFKC');
    for (const ch of n) { norm += ch; map.push(i); }
  }
  const push = (m, value) => {
    if (!(value >= MIN_AMOUNT)) return;
    const start = map[m.index];
    const end = (map[m.index + m[0].length - 1] ?? start) + 1;
    if (out.some((o) => start < o.end && end > o.start)) return; // 이미 잡은 표기와 겹치면 건너뜀
    out.push({ raw: src.slice(start, end), value, start, end });
  };
  // 1) 12만 9천 원 / 30만원 / 30만 원 / 5만원대
  for (const m of norm.matchAll(/(\d+)\s*만\s*(?:(\d+)\s*천\s*)?원?/g)) push(m, Number(m[1]) * 10000 + Number(m[2] || 0) * 1000);
  // 2) ₩129,000 / ₩ 129000
  for (const m of norm.matchAll(/₩\s*(\d[\d,]*)/g)) push(m, Number(m[1].replace(/,/g, '')));
  // 3) 129,000원 / 129000 원
  for (const m of norm.matchAll(/(\d[\d,]*)\s*원/g)) push(m, Number(m[1].replace(/,/g, '')));
  return out.sort((a, b) => a.start - b.start);
}

// 허용 금액 집합: 상품 가격 + 장바구니 합계 + 손님이 말한 예산 + 남은 예산(예산-가격, 예산-합계) + 합계+가격
export function allowedAmounts({ catalog, cartTotal = 0, budgets = [] }) {
  const prices = (catalog?.products || []).map((p) => p.price).filter((n) => typeof n === 'number');
  const base = new Set([...prices, ...budgets, ...(cartTotal ? [cartTotal] : [])]);
  const set = new Set(base);
  for (const b of budgets) for (const p of prices) set.add(b - p); // 남은 예산
  if (cartTotal) for (const p of prices) set.add(cartTotal + p); // 하나 더 담으면 합계
  for (const b of budgets) if (cartTotal) set.add(b - cartTotal);
  return set;
}

// 손님 말에서 예산 읽기: { budget: 숫자 } 설정, { budget: null } 해제, null 이면 변화 없음
const RELEASE = /예산\s*(은|는)?\s*(상관|신경)\s*(없|안|말)|예산\s*(은|는)?\s*없어|비싸도\s*(돼|되|괜찮)|더\s*비싼\s*것?도|가격\s*(은|는)?\s*상관\s*없/;
const CUE = /예산|이하|이내|까지|안에서|안으로|넘지\s*않|정도|원대|만\s*원|만원/;
export function readBudget(text) {
  const t = String(text || '').normalize('NFKC');
  if (RELEASE.test(t)) return { budget: null };
  if (!CUE.test(t)) return null;
  const amounts = findAmounts(t).map((a) => a.value);
  if (!amounts.length) return null;
  let budget = Math.max(...amounts);
  const dae = /(\d+)\s*만\s*원?\s*대/.exec(t); // "5만원대" → 59,999 까지
  if (dae && Number(dae[1]) * 10000 === budget) budget += 9999;
  return { budget };
}

// 답변에 나온 상품 중 예산을 넘는 것 (원래 이름·한국어 이름 둘 다로 찾음)
export function overBudgetMentions(text, catalog, budget) {
  if (!budget) return [];
  const out = new Map();
  for (const p of mentionedProducts(text, catalog)) if (typeof p.price === 'number' && p.price > budget) out.set(aliasesFor(p).ko || p.name, p.price);
  return [...out].map(([name, price]) => ({ name, price }));
}
export const SAYS_OVER = /예산(을|보다|에서)?\s*(조금|살짝|훨씬)?\s*(넘|초과|벗어|오버)|초과|예산\s*밖/;

// 허용 목록에 없는 금액 표기만 돌려줌
export function badAmounts(text, allowed) {
  return findAmounts(text).filter((a) => !allowed.has(a.value));
}

// 마지막 수단: 틀린 금액이 든 문장을 통째로 안내 문구로 바꿈 (문장 중간만 바꾸면 어색해서)
export const PRICE_FALLBACK = '그 가격은 상품 눌러서 판매 페이지에서 확인 부탁드려요~';
export function maskAmounts(text, bad) {
  const s = String(text);
  const spans = [];
  for (const a of bad) {
    let st = a.start; while (st > 0 && !/[.!?\n]/.test(s[st - 1])) st--;
    let en = a.end; while (en < s.length && !/[.!?\n]/.test(s[en])) en++;
    if (en < s.length) en++; // 문장 끝 기호까지
    const last = spans.at(-1);
    if (last && st <= last[1]) last[1] = Math.max(last[1], en); else spans.push([st, en]);
  }
  let out = s;
  for (const [st, en] of spans.sort((x, y) => y[0] - x[0])) out = out.slice(0, st) + (st > 0 && !/\s$/.test(out.slice(0, st)) ? ' ' : '') + PRICE_FALLBACK + (en < out.length ? ' ' : '') + out.slice(en).replace(/^\s+/, '');
  return out.trim();
}
