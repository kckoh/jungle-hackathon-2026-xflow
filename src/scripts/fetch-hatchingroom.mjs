// 해칭룸(HATCHINGROOM) 공식 스토어의 현재 상품을 소량 가져와 data/catalog-hatchingroom.json 에 저장합니다. (로컬 데모 전용)
// - robots.txt 준수: 공개 상품 목록 페이지만 읽고 /api, /exec 등은 쓰지 않아요.
// - 목록 페이지에 상품 사진 + 모델 착용 사진이 함께 있어서 페이지 요청은 PAGES 번(기본 1번)뿐이에요.
// - 403/캡차가 나오면 우회하지 않고 멈춰요.
// 실행: node scripts/fetch-hatchingroom.mjs   (옵션: MAX=40 PAGES=1)
import fs from 'fs';

const ORIGIN = 'https://hatchingroom.com';
const MAX = Number(process.env.MAX || 40);
const PAGES = Math.min(3, Number(process.env.PAGES || 1));
const OUT = 'data/catalog-hatchingroom.json';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  if (/captcha|cf-chl|access denied/i.test(t) && t.length < 20000) throw new Error('봇 차단 페이지가 나왔어요: ' + url);
  return t;
}
const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#8361;/g, '₩').replace(/&nbsp;/g, ' ');
const text = (s = '') => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const abs = (u) => (u.startsWith('//') ? 'https:' + u : u.startsWith('/') ? ORIGIN + u : u);

function classify(name) {
  const t = name.toLowerCase();
  if (/\bcap\b|\bhat\b|beanie|bucket|balaclava/.test(t)) return { type: 'cap' };
  if (/\bbag\b|backpack|tote|pouch|wallet/.test(t)) return { type: 'bag' };
  if (/sneaker|shoes|boots|loafer|derby|sandal|slide|mule/.test(t)) return { type: 'shoes' };
  if (/pants|trouser|jeans|denim pant|slacks|shorts|skirt|chino/.test(t)) return { type: 'pants' };
  if (/hood(?!ed (?:jacket|coat|parka|blouson))|zip-up|zip up/.test(t)) return { type: 'top', style: 'hoodie' };
  if (/jacket|blouson|coat|parka|vest|cardigan|windbreaker|blazer|jumper|bomber|anorak|trucker|mac\b/.test(t)) return { type: 'top', style: 'jacket' };
  if (/t-shirt|tee|shirt|sweat|knit|sweater|polo|\btop\b|crew|henley|jersey|pullover|sleeve/.test(t)) return { type: 'top', style: 'tee' };
  return null; // 양말·벨트·액세서리 등은 제외
}
const SLOT = { top: 'rail', pants: 'rail', shoes: 'shelf', cap: 'tableL', bag: 'tableR' };
const CAP = { rail: 12, shelf: 12, tableL: 3, tableR: 3 };
const SIZES = { top: ['1', '2', '3', '4'], pants: ['1', '2', '3', '4'], shoes: ['250', '260', '270', '280'], cap: ['FREE'], bag: ['FREE'] };

// Cafe24 상품 목록의 <li id="anchorBoxId_{번호}"> 블록을 하나씩 읽는다
function parseList(html) {
  const out = [];
  const parts = html.split(/<li id="anchorBoxId_(\d+)"/);
  for (let i = 1; i < parts.length; i += 2) {
    const id = Number(parts[i]);
    const block = parts[i + 1].split(/<li id="anchorBoxId_/)[0];
    const name = text(/<div class="name[^"]*">([\s\S]*?)<\/div>/.exec(block)?.[1]);
    const thumb = /<img src="([^"]+)"[^>]*class="thumb"/.exec(block)?.[1];
    const back = /<img src="([^"]+)"[^>]*class="thumb-back"/.exec(block)?.[1];
    const priceOf = (rel) => {
      const m = new RegExp(`<li rel="${rel}"[\\s\\S]*?</li>`).exec(block);
      const n = m && /₩\s?([\d,]+)/.exec(text(m[0]));
      return n ? Number(n[1].replace(/,/g, '')) : 0;
    };
    const price = priceOf('할인판매가') || priceOf('판매가');
    const soldOut = /sold\s?out|품절/i.test(block);
    if (name && thumb) out.push({ id, name, price, soldOut, image: abs(thumb), model: back ? abs(back) : null });
  }
  return out;
}

const seen = new Set();
const items = [];
for (let page = 1; page <= PAGES; page++) {
  const url = page === 1 ? `${ORIGIN}/` : `${ORIGIN}/product/list.html?cate_no=222&page=${page}`;
  let list;
  try { list = parseList(await get(url)); } catch (e) { console.error('중단:', e.message); break; }
  for (const it of list) if (!seen.has(it.id)) { seen.add(it.id); items.push(it); }
  console.log(`목록 ${page}쪽: 상품 ${list.length}개`);
  if (page < PAGES) await sleep(10_000); // robots.txt Crawl-delay
}
items.sort((a, b) => b.id - a.id); // 최신 순

const used = { rail: 0, shelf: 0, tableL: 0, tableR: 0 };
const products = [];
for (const p of items) {
  if (products.length >= MAX || Object.keys(CAP).every((k) => used[k] >= CAP[k])) break;
  if (p.soldOut || !p.price) continue;
  const c = classify(p.name);
  if (!c) continue;
  const slot = SLOT[c.type];
  if (used[slot] >= CAP[slot]) continue;
  used[slot]++;
  products.push({
    id: 'hr-' + p.id, name: p.name, brand: 'HATCHINGROOM', mallName: 'hatchingroom.com', price: p.price,
    image: p.image, gallery: [p.image, p.model].filter(Boolean), modelImages: p.model ? [p.model] : [],
    link: `${ORIGIN}/product/detail.html?product_no=${p.id}`, ...c, slot, sizes: SIZES[c.type],
  });
  console.log(`  ✓ ${p.name} (₩${p.price.toLocaleString()})${p.model ? ' + 착용 사진' : ''}`);
}
if (!products.length) { console.error('상품을 찾지 못했어요. 사이트 구조가 바뀌었을 수 있어요.'); process.exit(1); }
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ fetchedAt: new Date().toISOString(), source: ORIGIN, brand: 'HATCHINGROOM', products }, null, 2));
console.log(`저장: ${products.length}개`, used, '→', OUT);
