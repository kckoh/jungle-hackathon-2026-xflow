// 아더에러(ADER error) 공식 사이트의 현재 상품을 소량 가져와 data/catalog.json 에 저장합니다. (로컬 데모 전용)
// - robots.txt 준수: 상품 페이지(/kr/shop/{id})와 sitemap 만 읽고 /api/ 는 쓰지 않아요.
// - 1초에 1번 이하로 요청, 최대 MAX 개. 403/캡차가 나오면 우회하지 않고 멈춰요.
// 실행: node scripts/fetch-ader.mjs   (옵션: MAX=40 LOCALE=kr)
import fs from 'fs';

const ORIGIN = 'https://adererror.com';
const MAX = Number(process.env.MAX || 40);
const LOCALE = process.env.LOCALE || 'kr';
const USD_TO_KRW = Number(process.env.USD_TO_KRW || 1400);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': LOCALE === 'kr' ? 'ko-KR' : 'en-US' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  if (/captcha|cf-chl|access denied/i.test(t) && t.length < 20000) throw new Error('봇 차단 페이지가 나왔어요: ' + url);
  return t;
}
function meta(h, p) {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']*)["']`, 'i').exec(h);
  const b = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${p}["']`, 'i').exec(h);
  return (a || b || [])[1];
}
const decode = (s = '') => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function classify(name) {
  const t = name.toLowerCase();
  if (/hood|zip-up|zip up|후드/.test(t)) return { type: 'top', style: 'hoodie' };
  if (/jacket|blouson|coat|parka|vest|cardigan|재킷|자켓|코트|점퍼/.test(t)) return { type: 'top', style: 'jacket' };
  if (/t-shirt|tee|shirt|sweatshirt|knit|sweater|polo|top|티셔츠|셔츠|니트|맨투맨|스웨트/.test(t)) return { type: 'top', style: 'tee' };
  if (/pants|trouser|jeans|denim|shorts|skirt|팬츠|바지|데님|쇼츠|스커트/.test(t)) return { type: 'pants' };
  if (/sneaker|shoes|boots|loafer|slide|스니커즈|신발|부츠/.test(t)) return { type: 'shoes' };
  if (/cap|hat|beanie|bucket|모자|캡|비니/.test(t)) return { type: 'cap' };
  if (/bag|backpack|tote|pouch|가방|백팩|토트/.test(t)) return { type: 'bag' };
  return null; // 액세서리 등은 제외
}
const SLOT = { top: 'rail', pants: 'rail', shoes: 'shelf', cap: 'tableL', bag: 'tableR' };
const CAP = { rail: 12, shelf: 12, tableL: 3, tableR: 3 };
const SIZES = { top: ['1', '2', '3', '4'], pants: ['1', '2', '3', '4'], shoes: ['240', '250', '260', '270', '280'], cap: ['FREE'], bag: ['FREE'] };

function parseProduct(html, url) {
  // 1) JSON-LD Product 가 있으면 우선 사용
  let ld = null;
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      const arr = Array.isArray(j) ? j : j['@graph'] || [j];
      ld = arr.find((x) => x['@type'] === 'Product') || ld;
    } catch { /* skip */ }
  }
  const name = decode(ld?.name || meta(html, 'og:title') || '').replace(/\s*[|–-]\s*ADER.*$/i, '').trim();
  const offer = Array.isArray(ld?.offers) ? ld.offers[0] : ld?.offers;
  let price = Number(offer?.price || meta(html, 'product:price:amount') || 0);
  let currency = offer?.priceCurrency || meta(html, 'product:price:currency') || '';
  if (!price) {
    const m = /(USD|KRW|₩|\$)\s?([\d,]+(?:\.\d+)?)/.exec(html.replace(/<[^>]+>/g, ' '));
    if (m) { price = Number(m[2].replace(/,/g, '')); currency = /USD|\$/.test(m[1]) ? 'USD' : 'KRW'; }
  }
  const soldOut = /OutOfStock/i.test(offer?.availability || '') || /sold\s?out|품절/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, ''));
  // 이미지: 상품 사진 + 착용(모델) 사진. 같은 상품코드의 S3 이미지를 모두 모음
  const og = meta(html, 'og:image');
  const found = [...html.matchAll(/https:\/\/s3-cloud-bucket-ader[^"'\s)]+?\.(?:webp|jpg|jpeg|png)/gi)].map((m) => m[0]);
  const imgs = [...new Set([...(ld?.image ? [].concat(ld.image) : []), og, ...found].filter(Boolean))];
  const code = /\/pcs\/([^/]+)\//.exec(og || '')?.[1];
  const gallery = code ? imgs.filter((u) => u.includes(code)) : imgs.filter((u) => /\/pcs\//.test(u));
  return { name, price, currency, soldOut, image: gallery[0] || og, gallery, link: url };
}

const sitemap = await get(`${ORIGIN}/sitemap.xml`);
const ids = [...new Set([...sitemap.matchAll(/\/(?:en|kr|jp)\/shop\/(\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => b - a); // 최신 순
console.log(`sitemap 상품 ${ids.length}개, 최신부터 최대 ${MAX}개 확인`);
const used = { rail: 0, shelf: 0, tableL: 0, tableR: 0 };
const products = [];
let checked = 0;
for (const id of ids) {
  if (products.length >= MAX || Object.keys(CAP).every((k) => used[k] >= CAP[k])) break;
  if (checked >= MAX * 4) break; // 너무 많이 보지 않기
  checked++;
  const url = `${ORIGIN}/${LOCALE}/shop/${id}`;
  let p;
  try { p = parseProduct(await get(url), url); } catch (e) { console.error('중단:', e.message); break; }
  await sleep(1100);
  if (!p.name || !p.image) { console.log('  건너뜀(정보 없음)', url); continue; }
  if (p.soldOut) { console.log('  품절 제외', p.name); continue; }
  const c = classify(p.name);
  if (!c) continue;
  const slot = SLOT[c.type];
  if (used[slot] >= CAP[slot]) continue;
  used[slot]++;
  const isUSD = p.currency === 'USD';
  products.push({
    id: 'ad-' + id, name: p.name, brand: 'ADER error', mallName: 'adererror.com',
    price: isUSD ? Math.round(p.price * USD_TO_KRW) : p.price, priceLabel: isUSD ? `$${p.price}` : undefined,
    image: p.image, gallery: p.gallery.slice(0, 8), link: p.link, ...c, slot, sizes: SIZES[c.type],
  });
  console.log(`  ✓ ${p.name} (${isUSD ? '$' : '₩'}${p.price}) 이미지 ${p.gallery.length}장`);
}
if (!products.length) { console.error('받은 상품이 없어 기존 목록을 그대로 둡니다.'); process.exit(1); }
// 상품 관리에서 직접 추가한 상품(my-)은 유지
if (fs.existsSync('data/catalog.json')) products.push(...(JSON.parse(fs.readFileSync('data/catalog.json', 'utf8')).products || []).filter((p) => String(p.id).startsWith('my-')));
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/catalog.json', JSON.stringify({ fetchedAt: new Date().toISOString(), source: ORIGIN, brand: 'ADER error', products }, null, 2));
console.log(`저장: ${products.length}개`, used, '→ data/catalog.json');
