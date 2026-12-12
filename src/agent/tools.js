// 직원이 쓰는 도구: 상품 검색, 상품 상세, 사이즈 추천, 장바구니 보기·담기. 외부 호출 없이 카탈로그 JSON만 읽어요.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aliasesFor, wordScore } from './aliases.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// 카탈로그: AGENT_CATALOG 경로 → ../data/catalog.json(로컬 수집본) → 샘플 순서로 찾음
export function loadCatalog(file = process.env.AGENT_CATALOG) {
  const candidates = [file, path.join(HERE, '..', 'data', 'catalog.json'), path.join(HERE, 'sample-catalog.json')].filter(Boolean);
  for (const f of candidates) {
    if (fs.existsSync(f)) {
      const c = JSON.parse(fs.readFileSync(f, 'utf8'));
      return { source: path.relative(process.cwd(), f), brand: c.brand || '', products: c.products || [] };
    }
  }
  return { source: '(없음)', brand: '', products: [] };
}

const KIND = { top: '상의', pants: '하의', shoes: '신발', cap: '모자', bag: '가방' };
const cleanName = (n) => String(n || '').replace(/\s*Product\.?\s*\d+\s*$/i, '');
const str = (v) => (typeof v === 'string' && v ? v : null);
// 검색 결과용 요약 (가격·사이즈·색까지만)
const summary = (p) => ({ id: p.id, name: cleanName(p.name), name_ko: aliasesFor(p).ko, brand: p.brand || '', kind: KIND[p.type] || p.type, price: p.price ?? null, priceLabel: p.priceLabel || null, sizes: p.sizes || [], color: str(p.color) });
// 소재 표기를 읽기 좋게: "[Main] 면 75, 폴리에스터 25 / [Sub] 면 97" → "겉감: 면 75%, 폴리에스터 25% / 보조 원단: 면 97%"
// (Sub 가 정확히 어느 부위인지는 데이터에 없어서 '보조 원단'으로만 불러요)
const PART = { main: '겉감', lining: '안감', sub: '보조 원단', rib: '립', trim: '부자재' };
export function readableMaterial(m) {
  if (typeof m !== 'string' || !m) return null;
  return m
    .replace(/\[\s*([A-Za-z]+)\s*(\d*)\s*\]\s*/g, (_, k, n) => `${PART[k.toLowerCase()] || k}${n ? ' ' + n : ''}: `)
    .replace(/([\p{L})])\s+(\d{1,3}(?:\.\d+)?)(?!\s*%)(?=\s*(?:,|\/|$))/gu, '$1 $2%');
}

// 상세: 공식 페이지에서 확인된 값만. 없는 값은 null/빈 배열 (지어내지 않기)
const detail = (p) => ({
  ...summary(p),
  sizes_note: p.sizes?.length ? null : '확인된 사이즈 옵션 없음 → 판매 페이지(상품 눌러서 "판매 페이지 열기")에서 확인',
  sku: str(p.sku), material: readableMaterial(str(p.material)), origin: str(p.origin),
  details: p.details || [], care: p.care || [], measurements: p.measurements || null,
  soldOut: typeof p.soldOut === 'boolean' ? p.soldOut : null, sourceUrl: str(p.sourceUrl) || str(p.link),
});

export const TOOL_DEFS = [
  {
    type: 'function', name: 'search_products',
    description: '매장 상품 목록에서 검색한다. 손님 말 그대로(핑크 반팔티, 회색 비니, 체크 셔츠, 검정 후드) 넣어도 된다. 종류, 최대 가격으로 거를 수 있다.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        query: { type: ['string', 'null'], description: '검색어. 없으면 null' },
        kind: { type: ['string', 'null'], enum: ['top', 'pants', 'shoes', 'cap', 'bag', null], description: '상품 종류' },
        max_price_krw: { type: ['number', 'null'], description: '원화 최대 가격' },
      },
      required: ['query', 'kind', 'max_price_krw'],
    },
    strict: true,
  },
  {
    type: 'function', name: 'get_product',
    description: '상품 id로 상세 정보(색, 상품코드, 소재, 원산지, 제품 디테일, 관리법, 실측, 품절 여부)를 가져온다. 손님이 이런 걸 물어볼 때 쓴다.',
    parameters: { type: 'object', additionalProperties: false, properties: { id: { type: 'string' } }, required: ['id'] },
    strict: true,
  },
  {
    type: 'function', name: 'get_recent_products',
    description: '손님이 지금 보고 있는 상품(viewing)과 이번 대화에서 언급·추천·조회된 상품(최근 순)을 가져온다. "이거", "아까 그거", "두 번째 거" 같은 말이 무엇을 가리키는지 찾을 때 쓴다.',
    parameters: { type: 'object', additionalProperties: false, properties: {}, required: [] },
    strict: true,
  },
  {
    type: 'function', name: 'get_cart',
    description: '손님 장바구니에 담긴 상품(이름·사이즈·가격)과 합계·개수를 가져온다. 가격은 매장 목록 기준으로 다시 계산된 값이다.',
    parameters: { type: 'object', additionalProperties: false, properties: {}, required: [] },
    strict: true,
  },
  {
    type: 'function', name: 'recommend_size',
    description: '키(cm)와 체형으로 대략적인 사이즈를 추천한다. 브랜드 실측표가 아니라 일반 기준이다.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        height_cm: { type: 'number' },
        build: { type: 'string', enum: ['slim', 'regular', 'broad'] },
        kind: { type: 'string', enum: ['top', 'pants'] },
        product_id: { type: ['string', 'null'], description: '특정 상품의 사이즈를 보려면 그 상품 id, 아니면 null' },
        available_sizes: { type: ['array', 'null'], items: { type: 'string' }, description: '상품의 사이즈 목록(있으면). product_id 를 주면 무시' },
      },
      required: ['height_cm', 'build', 'kind', 'product_id', 'available_sizes'],
    },
    strict: true,
  },
  {
    type: 'function', name: 'add_to_cart',
    description: '손님이 담아 달라고 한 상품을 장바구니에 담는다. 어떤 상품인지 확실할 때만 쓴다(후보가 여럿이면 먼저 묻기). 사이즈 선택지가 여럿인데 손님이 사이즈를 안 말했으면 size 에 null 을 넣는다 → needs_size 와 선택지가 돌아오면 손님에게 사이즈를 묻는다. 담기만 하고 빼기·결제는 하지 않는다.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        product_id: { type: 'string' },
        size: { type: ['string', 'null'], description: '손님이 말한 사이즈(선택지 중 하나). 모르면 null' },
        qty: { type: ['number', 'null'], description: '수량 1~20. 말 안 했으면 null(=1)' },
      },
      required: ['product_id', 'size', 'qty'],
    },
    strict: true,
  },
];

// 담을 때 고를 수 있는 사이즈: 확인된 sizes → 없으면 표시용 displaySizes
export const sizeOptions = (p) => (p.sizes?.length ? p.sizes : p.displaySizes || []).map(String);
// "2사이즈", "사이즈 2", "m" → 선택지 표기와 맞춤
export function matchSize(raw, options) {
  if (raw == null || raw === '') return null;
  const t = String(raw).trim().replace(/사이즈|size|호/gi, '').trim().toLowerCase();
  return options.find((o) => o.toLowerCase() === t) || options.find((o) => o.toLowerCase() === t.replace(/\s+/g, '')) || null;
}

// 장바구니 합계: 클라이언트가 보낸 가격은 믿지 않고 카탈로그에서 id로 다시 찾아 계산 (수량 qty 반영, 1~20)
export function cartSummary(catalog, items = []) {
  const lines = [];
  const unknown = [];
  for (const it of items || []) {
    const p = catalog.products.find((x) => x.id === it?.id);
    if (!p || typeof p.price !== 'number') { unknown.push(String(it?.id ?? '')); continue; }
    const qty = Math.max(1, Math.min(20, Math.floor(Number(it.qty) || 1)));
    lines.push({ id: p.id, name: cleanName(p.name), name_ko: aliasesFor(p).ko, size: it.size ? String(it.size).slice(0, 10) : null, qty, price: p.price, line_total: p.price * qty });
  }
  const total = lines.reduce((a, b) => a + b.line_total, 0);
  return { count: lines.reduce((a, b) => a + b.qty, 0), items: lines, total_krw: total, total_label: '₩' + total.toLocaleString('ko-KR'), ...(unknown.length ? { excluded_unknown_ids: unknown } : {}) };
}

// 한글 색·종류 이름 → 영문(카탈로그 표기) 동의어. ADER 는 블랙을 Noir 로 써요
const SYN = {
  핑크: ['pink'], 분홍: ['pink'], 그레이: ['grey', 'gray'], 회색: ['grey', 'gray'], gray: ['grey'], grey: ['gray'],
  블랙: ['black', 'noir'], 검정: ['black', 'noir'], 검은: ['black', 'noir'], 검은색: ['black', 'noir'], black: ['noir'], noir: ['black'],
  차콜: ['charcoal'], 옐로우: ['yellow'], 노랑: ['yellow'], 노란: ['yellow'], 노란색: ['yellow'],
  블루: ['blue'], 파랑: ['blue'], 파란: ['blue'], 파란색: ['blue'], 화이트: ['white'], 흰: ['white'], 흰색: ['white'],
  네이비: ['navy'], 레드: ['red'], 빨강: ['red'], 빨간: ['red'], 그린: ['green'], 초록: ['green'], 베이지: ['beige'], 브라운: ['brown'], 갈색: ['brown'],
  티셔츠: ['t-shirt', 'tee'], 후드: ['hoodie', 'hood'], 후디: ['hoodie'], 맨투맨: ['sweatshirt'], 가디건: ['cardigan'], 셔츠: ['shirt'], 청바지: ['jeans', 'denim'], 비니: ['beanie'], 가방: ['bag'],
};
const synonyms = (w) => SYN[w] || [];

export function makeTools(catalog, getCart = () => [], getBudget = () => null, getRecent = () => ({ ids: [], viewing: null }), addItem = null) {
  const list = catalog.products;

  // 단어별 점수: 하나라도 맞으면 후보, 많이 맞을수록 위로. 한글 색 이름은 영문 색으로도 찾음
  function searchCore({ query, kind, max_price_krw }) {
    const words = (query || '').toLowerCase().split(/[\s,/]+/).map((w) => w.replace(/[^\p{L}\p{N}-]/gu, '')).filter(Boolean);
    const pool = list.filter((p) => {
      if (kind && p.type !== kind) return false;
      if (max_price_krw && typeof p.price === 'number' && p.price > max_price_krw) return false;
      return true;
    });
    if (!words.length) return { count: pool.length, products: pool.slice(0, 8).map(summary) };
    const recent = getRecent().ids || [];
    const scored = pool.map((p) => {
      let score = words.reduce((n, w) => n + wordScore(w, p, synonyms(w)), 0);
      // 이번 대화에서 최근에 나온 상품이면 조금 위로 ("아까 그 회색 비니")
      const r = recent.indexOf(p.id);
      if (score > 0 && r >= 0) score += 0.3 - r * 0.02;
      return { p, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    if (!scored.length) {
      // 0건이면 같은 종류·가격 조건의 상품을 대신 보여줌 (검색어와 정확히 맞는 건 아님)
      return { count: 0, fallback: true, note: '검색어와 맞는 상품이 없어 같은 조건의 다른 상품을 보여줘요', products: pool.slice(0, 5).map(summary) };
    }
    // 1등이 2등보다 확실히 잘 맞으면(예: "핑크 반팔티" → 핑크 한 벌, 나머지는 다른 색) 그 상품을 손님이 말한 상품으로 표시
    const best = scored.length === 1 || scored[0].score - scored[1].score >= 0.9 ? scored[0].p : null;
    return { count: scored.length, ...(best ? { best_match_id: best.id, best_match_note: `손님이 말한 상품은 ${aliasesFor(best).ko}(${best.id}) 하나예요. 나머지는 다른 색·다른 상품이라 되묻지 않아도 돼요` } : {}), products: scored.slice(0, 8).map((x) => summary(x.p)) };
  }

  return {
    get_recent_products() {
      const { ids = [], viewing = null } = getRecent();
      const pick = (id) => list.find((x) => x.id === id);
      return {
        viewing: viewing && pick(viewing) ? summary(pick(viewing)) : null,
        ...(viewing ? {} : { viewing_note: '손님이 지금 보고 있는 상품 없음' }),
        recent: ids.map(pick).filter(Boolean).map((p, i) => ({ order: i + 1, ...summary(p) })),
        note: 'recent 는 이번 대화에서 나온 상품, 최근 것이 1번. viewing 은 손님이 지금 보고 있는 상품',
      };
    },
    get_cart() {
      return cartSummary(catalog, getCart());
    },
    add_to_cart({ product_id, size = null, qty = null }) {
      const p = list.find((x) => x.id === product_id);
      if (!p) return { ok: false, error: '매장 목록에 없는 상품이에요. search_products 로 다시 찾으세요' };
      if (typeof p.price !== 'number') return { ok: false, error: '가격이 없는 상품이라 담을 수 없어요' };
      const options = sizeOptions(p), confirmed = !!p.sizes?.length, n = Math.max(1, Math.min(20, Math.floor(Number(qty) || 1)));
      let pick = matchSize(size, options);
      if (!pick && options.length === 1) pick = options[0];
      if (!pick && options.length > 1) {
        return size == null || size === ''
          ? { ok: false, needs_size: true, product: summary(p).name_ko, size_options: options, sizes_confirmed: confirmed, note: confirmed ? '손님에게 이 중 어떤 사이즈로 담을지 물어보세요' : '이 사이즈 목록은 매장 화면 선택지일 뿐 확인된 실제 사이즈 구성이 아니에요. 확인 안 된 값이라고 밝히고 물어보세요' }
          : { ok: false, error: `"${size}" 는 이 상품 사이즈가 아니에요`, size_options: options, sizes_confirmed: confirmed };
      }
      if (!addItem) return { ok: false, error: '지금은 장바구니에 담을 수 없어요' };
      const r = addItem({ id: p.id, size: pick, qty: n });
      return { ok: true, added: { id: p.id, name_ko: summary(p).name_ko, size: pick, qty: n }, sizes_confirmed: confirmed, ...(r?.duplicate ? { note: '이번 답변에서 이미 담은 상품이라 한 번만 담았어요' } : {}), cart: cartSummary(catalog, getCart()) };
    },
    search_products({ query, kind, max_price_krw }) {
      // 가격 조건이 없으면 손님이 말한 예산을 자동 적용
      const budget = getBudget();
      const auto = !max_price_krw && budget ? budget : null;
      const r = searchCore({ query, kind, max_price_krw: auto || max_price_krw });
      return auto ? { ...r, applied_budget_krw: auto, budget_note: '손님이 말한 예산을 자동으로 적용했어요' } : r;
    },
    get_product({ id }) {
      const p = list.find((x) => x.id === id);
      return p ? detail(p) : { error: '그 id의 상품은 매장 목록에 없어요' };
    },
    recommend_size({ height_cm, build, kind, product_id = null, available_sizes }) {
      available_sizes = (available_sizes || []).filter((x) => x && !/[\uAC00-\uD7A3]/.test(x)); // "상품 페이지에서 확인" 같은 안내문은 사이즈가 아님
      // 특정 상품이면 카탈로그의 확인된 사이즈를 씀. 확인된 옵션이 없으면 사이즈 이름을 지어내지 않음
      if (product_id) {
        const prod = list.find((x) => x.id === product_id);
        if (prod && !prod.sizes?.length) return { size: null, note: '이 상품은 사이즈 옵션이 확인되지 않았어요. S·M·L 같은 사이즈 이름을 말하지 말고 판매 페이지(상품 눌러서 판매 페이지 열기) 실측표를 안내하세요' };
        if (prod) available_sizes = prod.sizes;
      }
      // 특정 상품이 없고, 이 종류 상품 중 사이즈가 확인된 게 하나도 없으면(아더에러처럼) 사이즈 이름을 만들지 않음
      if (!product_id && !available_sizes?.length && list.some((x) => x.type === kind) && !list.some((x) => x.type === kind && x.sizes?.length)) {
        return { size: null, note: '이 매장 상품은 사이즈 옵션이 확인되지 않았어요. S·M·L 같은 사이즈 이름을 말하지 말고 판매 페이지(상품 눌러서 판매 페이지 열기) 실측표를 안내하세요' };
      }
      // 일반 기준: 키 구간 + 체형 보정 → 0(S)~3(XL) 단계
      let step = height_cm < 165 ? 0 : height_cm < 175 ? 1 : height_cm < 183 ? 2 : 3;
      if (build === 'slim') step -= 0.5;
      if (build === 'broad') step += 1;
      step = Math.max(0, Math.min(3, Math.round(step)));
      const letter = ['S', 'M', 'L', 'XL'][step];
      const sizes = (available_sizes || []).filter(Boolean);
      let pick = letter;
      if (sizes.length) {
        const idx = sizes.findIndex((s) => s.toUpperCase() === letter);
        pick = idx >= 0 ? sizes[idx] : sizes[Math.min(sizes.length - 1, Math.round((step / 3) * (sizes.length - 1)))];
      }
      return { size: pick, basis: `키 ${height_cm}cm · ${build} · ${kind === 'top' ? '상의' : '하의'} 일반 기준`, note: '브랜드마다 핏이 달라서 상품 페이지 실측표도 꼭 확인하세요' };
    },
  };
}
