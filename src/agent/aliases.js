// 손님이 쓰는 말(핑크 반팔티, 회색 비니, 체크 셔츠)로 상품을 찾을 수 있게, 상품마다 한국어 이름·별칭을 자동으로 만들어요.
// 카탈로그를 고치지 않고 이름·색·종류·디테일에서 만들어서, 새로 수집한 상품에도 그대로 적용돼요.

// 상품명 단어 → [대표 한국어 이름, ...별칭]  (위에서부터 먼저 맞는 것)
const TYPE_WORDS = [
  [['jacket', 'blouson'], ['자켓', '재킷', '점퍼', '아우터']],
  [['parka', 'anorak'], ['파카', '점퍼', '아우터']],
  [['coat'], ['코트', '아우터']],
  [['vest'], ['조끼', '베스트']],
  [['t-shirt', 'tee'], ['반팔티', '티셔츠', '반팔', '티', '반팔티셔츠']],
  [['sweatshirt'], ['맨투맨', '스웨트셔츠', '스웻셔츠']],
  [['zip-up'], ['후드집업', '집업', '후드', '후드티', '후디']],
  [['hoodie', 'hood'], ['후드티', '후드', '후디']],
  [['cardigan'], ['가디건', '카디건']],
  [['knit', 'sweater'], ['니트', '스웨터']],
  [['shirt'], ['셔츠', '남방']],
  [['skirt'], ['스커트', '치마']],
  [['shorts'], ['반바지', '쇼츠']],
  [['jeans', 'denim'], ['청바지', '데님', '바지', '진']],
  [['pants', 'trousers'], ['바지', '팬츠']],
  [['beanie'], ['비니', '털모자', '모자']],
  [['cap'], ['모자', '캡', '볼캡']],
  [['tote'], ['토트백', '가방', '에코백', '백']],
  [['bag', 'backpack', 'pouch'], ['가방', '백']],
  [['sandal', 'sandals'], ['샌들', '신발']],
  [['sneakers', 'shoes', 'loafer', 'boots'], ['신발', '스니커즈', '운동화', '구두']],
];
// 무늬·특징 단어 → 별칭
const FEATURE_WORDS = [
  [['plaid', 'check'], ['체크', '체크무늬', '격자']],
  [['logo'], ['로고']],
  [['stripe'], ['줄무늬', '스트라이프']],
];
// 색 → [대표 한국어, ...별칭]
const COLORS = {
  pink: ['핑크', '분홍', '분홍색'],
  grey: ['회색', '그레이', '회색빛'], gray: ['회색', '그레이'],
  noir: ['검정', '블랙', '검은색', '검정색', '까만'], black: ['검정', '블랙', '검은색', '검정색', '까만'],
  charcoal: ['차콜', '진회색', '짙은회색', '먹색'],
  'light yellow': ['연노랑', '옐로우', '노랑', '노란색', '연한노랑'], yellow: ['노랑', '옐로우', '노란색'],
  'z-blue': ['블루', '파랑', '파란색'], blue: ['파랑', '블루', '파란색', '청'],
  white: ['흰색', '화이트', '하얀'], navy: ['네이비', '남색'], red: ['빨강', '레드', '빨간색'],
  green: ['초록', '그린'], beige: ['베이지'], brown: ['갈색', '브라운'], indigo: ['인디고', '진청'],
  purple: ['보라', '퍼플', '보라색'], plum: ['자두색', '플럼', '보라'], burgundy: ['버건디', '와인', '자주'], olive: ['올리브', '카키'],
  khaki: ['카키'], ivory: ['아이보리'], cream: ['크림', '아이보리'], orange: ['주황', '오렌지'], mint: ['민트'], camel: ['카멜'],
};
const SHADE = { light: '연한', dark: '진한' };
const KIND_KO = { top: '상의', pants: '하의', shoes: '신발', cap: '모자', bag: '가방' };

const baseName = (n) => String(n || '').replace(/\s*Product\.?\s*\d+\s*$/i, '').replace(/\s*\([^()]*\)\s*$/, '').trim();
const words = (s) => String(s || '').toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean);

const cache = new WeakMap();
// { ko: '핑크 반팔티', tokens: Set, detailText: '…' }
export function aliasesFor(p) {
  if (cache.has(p)) return cache.get(p);
  const nameWords = words(baseName(p.name));
  const tokens = new Set([...nameWords, ...words(p.style), p.type, KIND_KO[p.type]].filter(Boolean));
  let typeKo = null;
  const typeTokens = new Set();
  for (const [en, ko] of TYPE_WORDS) {
    if (en.some((w) => nameWords.includes(w))) { typeKo ??= ko[0]; [...ko, ...en].forEach((k) => { tokens.add(k); typeTokens.add(k); }); break; }
  }
  // 이름에 종류 단어가 없으면 종류(type)로
  if (!typeKo) typeKo = KIND_KO[p.type] || '';
  const feats = [];
  for (const [en, ko] of FEATURE_WORDS) if (en.some((w) => nameWords.includes(w))) { feats.push(ko[0]); ko.forEach((k) => tokens.add(k)); }
  // 색: color 필드가 있으면 그것, 없으면(해칭룸처럼 이름 끝에 색이 붙은 경우) 상품명 속 색 단어
  const color = typeof p.color === 'string' ? p.color.toLowerCase() : '';
  let colorKo = COLORS[color] || COLORS[color.split(/\s+/).pop()] || [];
  let colorLabel = colorKo[0] || '';
  if (color) { tokens.add(color); words(color).forEach((w) => tokens.add(w)); }
  if (!color) {
    const found = nameWords.map((w, i) => ({ w, i })).filter(({ w }) => COLORS[w]).slice(-2); // 끝쪽 색 최대 2개 (Blue Charcoal, Beige/Green)
    if (found.length) {
      colorKo = found.flatMap(({ w }) => COLORS[w]);
      const shade = SHADE[nameWords[found[0].i - 1]] || '';
      colorLabel = (shade ? shade + ' ' : '') + found.map(({ w }) => COLORS[w][0]).join('·');
      found.forEach(({ w }) => tokens.add(w));
    }
  }
  colorKo.forEach((k) => tokens.add(k));
  const detailText = [...(p.details || []), p.material || ''].join(' ').toLowerCase();
  // 디테일 속 특징(로고, 체크 등)도 별칭에
  for (const [, ko] of FEATURE_WORDS) for (const k of ko) if (detailText.includes(k)) tokens.add(k);
  // 이미 한국어 이름이면 그대로, 종류를 못 알아내면(일반 '상의' 뿐이면) 원래 이름을 씀 — '상의' 같은 일반 단어가 상품 이름처럼 잡히지 않게
  const hangul = /[\uAC00-\uD7A3]/.test(baseName(p.name));
  const generic = !typeTokens.size && !feats.length;
  const ko = hangul || generic ? baseName(p.name) : [colorLabel, ...feats, typeKo].filter(Boolean).join(' ');
  if (hangul) words(baseName(p.name)).forEach((w) => tokens.add(w));
  const out = { ko, tokens, typeTokens, detailText };
  cache.set(p, out);
  return out;
}

// 조사 떼기: "반팔티는" → "반팔티"
const stripParticle = (w) => w.replace(/(은|는|이|가|을|를|도|요|으로|로|랑|이랑|하고)$/u, '');

// 검색어 단어 하나가 상품과 얼마나 맞는지: 종류 단어 1.5(셔츠≠맨투맨), 색·별칭·이름 1, 영문 단어 앞부분 1, 디테일 속 단어 0.3
export function wordScore(w, p, extraSyn = []) {
  const a = aliasesFor(p);
  const cands = [...new Set([w, stripParticle(w), ...extraSyn])].filter(Boolean);
  if (cands.some((c) => a.typeTokens.has(c))) return 1.5;
  if (cands.some((c) => a.tokens.has(c))) return 1;
  // 영문은 단어 시작만 부분 일치 ("sweat" → sweatshirt). "shirt" 가 sweatshirt 안에서 잡히지 않게
  const nameWords = words(baseName(p.name));
  if (cands.some((c) => /^[a-z0-9-]{4,}$/.test(c) && nameWords.some((nw) => nw.startsWith(c)))) return 1;
  if (cands.some((c) => c.length >= 2 && a.detailText.includes(c))) return 0.3;
  return 0;
}

// 답변 속 상품 찾기: 원래 이름·기본 이름·한국어 이름 (긴 것부터, 짧은 이름이 긴 이름 안에서 또 잡히지 않게)
export function mentionedProducts(text, catalog) {
  let work = String(text || '').toLowerCase();
  const keys = new Map();
  for (const p of catalog?.products || []) {
    const ko = aliasesFor(p).ko;
    // "바지"처럼 한 단어짜리 일반 이름은 답변 속 아무 말과 겹칠 수 있어서 상품 언급으로 보지 않음
    const koKey = ko && (ko.includes(' ') || ko === baseName(p.name)) ? ko : null;
    for (const n of [p.name, baseName(p.name), koKey]) {
      const k = String(n || '').toLowerCase().trim();
      if (k.length < 2) continue;
      if (!keys.has(k)) keys.set(k, []);
      keys.get(k).push(p);
    }
  }
  const found = [];
  for (const k of [...keys.keys()].sort((x, y) => y.length - x.length)) {
    if (!work.includes(k)) continue;
    work = work.split(k).join(' '.repeat(k.length));
    for (const p of keys.get(k)) if (!found.includes(p)) found.push(p);
  }
  return found;
}
