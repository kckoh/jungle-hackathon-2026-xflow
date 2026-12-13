// API 핸들러 (Vite 개발 서버 + 프로덕션 Node 서버 공용). 키는 서버 환경변수에만 있습니다.
import OpenAI, { toFile } from 'openai';
import fs from 'fs';
import path from 'path';
import { createHash, randomBytes } from 'crypto';
import { spawn } from 'child_process';
import { SECTIONS as DEFAULT_SECTIONS } from './catalog.js';
import { APP_ROOT, getConfig } from './config.js';
import { createStorage } from './storage.js';
import { BRANDS, getBrand } from './brands.js';
import { handleAgent } from './agentApi.js';
import { MIME, UserError, createCandidates, httpUrl, importProduct, makeSafeFetch, sniffImage } from './import.js';

const IMG_HOSTS = /(^|\.)(pstatic\.net|adererror\.com|hatchingroom\.com|s3-cloud-bucket-ader\.s3\.ap-northeast-2\.amazonaws\.com|d31flwjaqugbgy\.cloudfront\.net)$/; // 마지막은 아더에러 공식 사이트가 쓰는 이미지 CDN
// CATALOG: ader(기본) / local / supreme-site(예전 이름, 호환용) 이면 로컬 목록(catalog.json), naver 면 네이버 쇼핑 검색
const useLocalCatalog = (c) => ['ader', 'local', 'supreme-site'].includes(c || 'ader');
const SLOT = { top: 'rail', pants: 'rail', shoes: 'shelf', cap: 'tableL', bag: 'tableR' };
const SIZES = { top: ['S', 'M', 'L', 'XL'], pants: ['30', '32', '34', '36'], shoes: ['250', '260', '270', '280'], cap: ['FREE'], bag: ['FREE'] };
const REGION = { top: 'top (upper-body garment)', pants: 'pants (lower-body garment)', shoes: 'shoes', cap: 'cap (hat)', bag: 'bag' };

const naverCache = new Map();
const imgProxyCache = new Map(); // url -> { buf, ct, t }
const IMG_CACHE_MAX = 80;
const IMG_CACHE_TTL = 30 * 60 * 1000;
const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const localImgName = (url) => { const m = /^\/api\/local-img\/([\w.-]+)$/.exec(url || ''); return m ? m[1] : null; };
const extFromType = (t) => (t.includes('png') ? 'png' : t.includes('webp') ? 'webp' : 'jpg');

async function readJson(req, limit = 25 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new UserError('요청이 너무 커요', 413); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function dataUrlToBuffer(d) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(d || '');
  if (!m) throw new UserError('이미지 형식이 올바르지 않아요');
  return { type: m[1], buf: Buffer.from(m[2], 'base64') };
}

const STYLE = ['tee', 'sweat', 'shirt', 'hoodie', 'jacket'];
// 손으로 그린 외곽선: 0~1 좌표 3~400개
function checkOutline(o) {
  if (o == null) return undefined;
  if (!Array.isArray(o) || o.length < 3 || o.length > 400 || !o.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number' && v >= 0 && v <= 1))) throw new UserError('그린 선을 읽지 못했어요. 다시 그려 주세요.');
  return o.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4));
}
// 저장된 상품 → 화면에서 쓰는 모양
function toProduct(p) {
  const gallery = p.gallery || [], isModel = (u) => /_[MW]_?\d|model|worn/i.test(u), flat = gallery.filter((u) => !isModel(u));
  return {
    ...p,
    name: String(p.name).replace(/\s*Product\.?\s*\d+\s*$/i, '').trim(),
    image: p.modelImages ? p.image : flat[0] || p.image, // 옷 전체가 보이는 상품 사진
    modelImages: p.modelImages || gallery.filter(isModel), // 모델 착용 사진 (수집 스크립트가 직접 표시했으면 그대로)
    slot: p.slot || SLOT[p.type],
    // sizes 는 확인된 옵션만 들어 있어 비어 있을 수 있음 → 매장 사이즈 버튼은 displaySizes/기본값으로
    sizes: p.sizes?.length ? p.sizes : p.displaySizes?.length ? p.displaySizes : SIZES[p.type] || ['FREE'],
    // 수집본의 color 는 색 이름 문자열(예: Grey) → 매장 패널 색 이름으로 쓰고, 3D 색(숫자)은 매장이 사진에서 정함
    ...(typeof p.color === 'string' ? { color: undefined, colorName: p.colorName || p.color } : {}),
  };
}

async function naverSearch(env, query, display) {
  const key = query + '|' + display;
  const hit = naverCache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.items;
  const url = `https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(query)}&display=${display}&sort=sim`;
  const r = await fetch(url, { headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET } });
  if (!r.ok) throw new Error(`네이버 API ${r.status}: ${await r.text()}`);
  const j = await r.json();
  naverCache.set(key, { t: Date.now(), items: j.items || [] });
  return j.items || [];
}

// 상품 목록이 없는 브랜드는 서버 시작 때 수집 스크립트를 한 번씩(차례로) 실행
async function maybeAutoFetch(env, cfg, storage) {
  if (!cfg.autoFetch || !useLocalCatalog(cfg.catalogMode)) return;
  for (const brand of BRANDS) {
    try {
      if (await storage.hasCatalog(brand.catalogFile)) continue;
    } catch (e) {
      console.warn('[nova] 저장소 초기 확인 실패:', e.message);
      return;
    }
    const scriptPath = path.join(APP_ROOT, 'scripts', brand.script);
    const localCatalogPath = path.join(APP_ROOT, 'data', brand.catalogFile);
    console.log(`[nova] ${brand.name} 상품 목록이 없어 scripts/${brand.script} 로 받아오는 중... (끝나면 새로고침)`);
    const code = await new Promise((resolve) => {
      const child = spawn(process.execPath, [scriptPath], { cwd: APP_ROOT, stdio: 'inherit', env: { ...process.env, ...env } });
      child.on('exit', resolve);
      child.on('error', () => resolve(1));
    });
    if (code !== 0) {
      console.log(`[nova] ${brand.name} 상품 목록 받기 실패 (code ${code}). 상품 관리 화면에서 직접 추가할 수 있어요.`);
      continue;
    }
    if (storage.isRemote && fs.existsSync(localCatalogPath)) {
      try {
        await storage.writeCatalog(JSON.parse(fs.readFileSync(localCatalogPath, 'utf8')), brand.catalogFile);
        console.log(`[nova] ${brand.name} 초기 상품 목록을 원격 스토리지(S3)에 동기화했습니다.`);
      } catch (e) {
        console.error(`[nova] ${brand.name} 초기 상품 목록 원격 동기화 실패:`, e.message);
      }
    }
    console.log(`[nova] ${brand.name} 상품 목록 준비 완료. 브라우저를 새로고침하세요.`);
  }
}

async function handleProducts(res, env, cfg, storage, brand) {
  if (useLocalCatalog(cfg.catalogMode)) {
    if (!(await storage.hasCatalog(brand.catalogFile))) {
      return sendJson(res, 200, { demo: true, products: [], note: '상품 관리 화면에서 상품을 추가하세요' });
    }
    const j = await storage.readCatalog(brand.catalogFile);
    const products = (j.products || []).map(toProduct);
    return sendJson(res, 200, { demo: products.length === 0, products, source: j.source, fetchedAt: j.fetchedAt });
  }

  if (!cfg.naverEnabled) return sendJson(res, 200, { demo: true, products: [] });
  const seen = new Set();
  const products = [];
  for (const s of DEFAULT_SECTIONS) {
    const items = await naverSearch(env, s.query, Math.min(100, s.count * 4));
    let n = 0;
    for (const it of items) {
      if (n >= s.count) break;
      if (!it.image || !it.lprice || seen.has(it.productId)) continue;
      seen.add(it.productId); n++;
      products.push({
        id: 'nv-' + it.productId,
        name: stripTags(it.title),
        brand: it.brand || it.maker || '',
        mallName: it.mallName || '',
        price: Number(it.lprice),
        image: it.image,
        link: it.link,
        type: s.type, style: s.style, slot: s.slot, query: s.query,
        sizes: s.type === 'shoes' ? ['250', '260', '270', '280'] : s.type === 'pants' ? ['28', '30', '32', '34'] : (s.type === 'cap' || s.type === 'bag') ? ['FREE'] : ['S', 'M', 'L', 'XL'],
      });
    }
  }
  return sendJson(res, 200, { demo: false, products });
}

// 받은 사진은 메모리에, 로컬 실행에서는 data/cache 에도 둔다 (네트워크가 끊겨도 데모 가능)
async function handleImageProxy(res, targetParam, diskDir) {
  const target = httpUrl(targetParam);
  if (!target || target.protocol !== 'https:' || !IMG_HOSTS.test(target.hostname)) return sendJson(res, 400, { error: 'host not allowed' });
  const key = target.toString();
  const hit = imgProxyCache.get(key);
  if (hit && Date.now() - hit.t < IMG_CACHE_TTL) {
    res.setHeader('Content-Type', hit.ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.end(hit.buf);
  }
  const file = diskDir && path.join(diskDir, createHash('sha1').update(key).digest('hex'));
  if (file && fs.existsSync(file + '.type')) {
    res.setHeader('Content-Type', fs.readFileSync(file + '.type', 'utf8'));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.end(fs.readFileSync(file));
  }
  const r = await fetch(target, { redirect: 'error' });
  if (!r.ok) return sendJson(res, r.status, { error: 'image fetch failed' });
  const ct = r.headers.get('content-type') || 'image/jpeg';
  if (!/^image\//.test(ct)) return sendJson(res, 415, { error: 'not an image' });
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length <= 2 * 1024 * 1024) {
    if (imgProxyCache.size >= IMG_CACHE_MAX) imgProxyCache.delete(imgProxyCache.keys().next().value);
    imgProxyCache.set(key, { buf, ct, t: Date.now() });
  }
  if (file) { fs.mkdirSync(diskDir, { recursive: true }); fs.writeFileSync(file, buf); fs.writeFileSync(file + '.type', ct); }
  res.setHeader('Content-Type', ct);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.end(buf);
}

async function handleLocalImage(res, pathname, storage, candidates) {
  const name = localImgName(pathname);
  if (!name) return sendJson(res, 404, { error: 'no image' });
  const ext = name.split('.').pop(), cand = candidates.has(name) && candidates.read(name);
  const img = cand ? { buf: cand } : await storage.getImage(name);
  if (!img) return sendJson(res, 404, { error: 'no image' });
  res.setHeader('Content-Type', MIME[ext] || 'image/jpeg');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', name === 'default-person.jpg' ? 'public, max-age=300' : 'public, max-age=31536000, immutable');
  return res.end(img.buf);
}

// 상품 링크나 올린 사진에서 이름·가격·사진 후보 가져오기
async function handleImport(req, res, env, { safeFetch, candidates }) {
  const b = await readJson(req);
  if (b.imageData) {
    const { buf } = dataUrlToBuffer(b.imageData), ext = sniffImage(buf);
    if (!ext) throw new UserError('쓸 수 있는 사진이 아니에요. jpg, png, webp 사진을 올려 주세요.');
    return sendJson(res, 200, { name: '', brand: '', price: 0, link: '', type: null, images: [candidates.batch()(buf, ext)] });
  }
  return sendJson(res, 200, await importProduct(b.url, { safeFetch, candidates, usdRate: Number(env.USD_TO_KRW || 1400) }));
}

// ── 단독컷 만들기: 모델 착용컷·배경이 복잡한 사진 → 흰 배경에 펼쳐 놓은 상품 사진 (OpenAI 이미지 편집) ─────────────
// 매장은 사진에서 옷을 오려 아바타에 입히는데, 정면으로 펼친 단독컷이어야 모양과 무늬가 제대로 나온다
const FLAT_POSE = {
  top: 'laid flat, front side up, upright and symmetric, collar at the top; both sleeves fully visible and spread away from the body at roughly 35 degrees so they never overlap the torso',
  pants: 'laid flat, front side up, upright, waistband at the top; both legs straight, fully visible and slightly apart',
  shoes: 'a single pair seen from the side, toes pointing left, standing level',
  cap: 'seen from the front at a slight three-quarter angle, upright',
  bag: 'seen straight from the front, upright, strap or handles fully visible',
};
const flatMade = new Map(); // 같은 사진·종류는 다시 만들지 않음 (요청마다 과금)
async function handleFlatten(req, res, env, storage, { candidates }) {
  if (!env.OPENAI_API_KEY) return sendJson(res, 501, { error: 'OPENAI_API_KEY 환경변수가 없어요' });
  const b = await readJson(req), type = FLAT_POSE[b.type] ? b.type : 'top', name = localImgName(b.image);
  let buf = name && candidates.has(name) ? candidates.read(name) : null, mime;
  if (!buf && name) { const img = await storage.getImage(name); if (img) buf = img.buf; }
  if (!buf && b.imageData) ({ buf } = dataUrlToBuffer(b.imageData));
  const ext = buf && sniffImage(buf); if (!ext) throw new UserError('사진을 찾지 못했어요. 사진을 다시 넣어 주세요.');
  mime = MIME[ext];
  const label = String(b.name || '').replace(/["\n\r]/g, ' ').slice(0, 80), key = createHash('sha1').update(buf).update(type + '|' + label).digest('hex');
  const hit = flatMade.get(key); if (hit && candidates.read(localImgName(hit))) return sendJson(res, 200, { image: hit, cached: true });
  const region = REGION[type] || 'garment';
  const prompt = [
    'E-commerce product photography (packshot).',
    `The input photo shows a ${region}${label ? ` ("${label}")` : ''}, possibly worn by a person or in a cluttered scene.`,
    `Create a clean studio product photo of ONLY that one ${region}: ${FLAT_POSE[type]}.`,
    'Centered in the frame with an even margin on every side; the whole item must be inside the frame.',
    'Pure, uniform white (#FFFFFF) background. No person, no body parts, no mannequin, no hanger, no props, no other clothing, no text, no watermark, no drop shadow.',
    'Reproduce the item faithfully: identical color, pattern, print and logo placement, fabric texture, collar, buttons, zipper, pockets, length and proportions. Do not add or invent details that are not visible in the input.',
    'Flat, even, soft lighting.',
  ].join(' ');
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const result = await client.images.edit({
    model: env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
    image: [await toFile(buf, 'item.' + ext, { type: mime })],
    prompt,
    size: type === 'pants' ? '1024x1536' : '1024x1024',
    quality: env.OPENAI_IMAGE_QUALITY || 'medium',
  });
  const b64 = result.data?.[0]?.b64_json;
  const out = b64 && Buffer.from(b64, 'base64'), outExt = out && sniffImage(out);
  if (!outExt) return sendJson(res, 502, { error: '단독컷이 만들어지지 않았어요. 다시 해 주세요.' });
  const image = candidates.batch()(out, outExt);
  if (flatMade.size > 200) flatMade.clear(); flatMade.set(key, image);
  return sendJson(res, 200, { image });
}

async function handleCreateProduct(req, res, env, storage, { safeFetch, candidates }, brand) {
  const b = await readJson(req);
  if (!b.name || !b.type || !SLOT[b.type]) throw new UserError('이름과 종류는 필수예요');
  const link = b.link ? httpUrl(/^[a-z][a-z\d+.-]*:/i.test(b.link) ? b.link : 'https://' + b.link) : null;
  if (b.link && !link) throw new UserError('상품 링크 주소를 확인해 주세요');
  const outline = checkOutline(b.outline);

  // 이미지: 올린 파일(dataURL), 링크에서 가져온 후보, 이미지 주소
  const picked = localImgName(b.image), cand = candidates.has(picked) ? picked : null;
  let buf;
  if (b.imageData) {
    ({ buf } = dataUrlToBuffer(b.imageData));
  } else if (cand) {
    buf = candidates.read(cand);
    if (!buf) throw new UserError('가져온 사진이 지워졌어요. 링크를 다시 넣어 주세요.');
  } else if (b.imageUrl) {
    const r = await safeFetch(b.imageUrl, { accept: 'image/avif,image/webp,image/*' });
    if (r.status !== 200) throw new UserError(`이미지 주소를 불러오지 못했어요 (HTTP ${r.status}). 이미지를 저장해서 파일로 올려 주세요.`);
    buf = r.buf;
  } else {
    throw new UserError('이미지 파일이나 이미지 주소가 필요해요');
  }
  const ext = sniffImage(buf);
  if (!ext) throw new UserError('쓸 수 있는 사진이 아니에요. jpg, png, webp 사진을 파일로 올려 주세요.');

  const id = 'my-' + Date.now().toString(36) + randomBytes(2).toString('hex');
  const filename = `${id}.${ext}`;
  await storage.putImage(filename, buf, MIME[ext]);

  // 가격: "$168" 이면 달러, 숫자면 원
  const raw = String(b.price || '').trim();
  const usd = /^\$/.test(raw) ? Number(raw.replace(/[^\d.]/g, '')) : null;
  const rate = Number(env.USD_TO_KRW || 1400);
  const product = {
    id,
    name: String(b.name).slice(0, 120),
    brand: String(b.brand || '').slice(0, 60),
    mallName: link ? link.hostname : '',
    price: usd != null ? Math.round(usd * rate) : Number(raw.replace(/[^\d]/g, '')) || 0,
    priceLabel: usd != null ? `$${usd}` : undefined,
    image: `/api/local-img/${filename}`,
    link: link ? link.href : '',
    type: b.type,
    style: b.type === 'top' ? (STYLE.includes(b.style) ? b.style : 'tee') : undefined,
    slot: SLOT[b.type],
    sizes: SIZES[b.type],
    outline,
    mine: b.mine === true || undefined,
  };

  await storage.updateCatalog(brand.catalogFile, (c) => { (c.products ||= []).push(product); });
  if (cand) candidates.drop(cand);
  return sendJson(res, 200, { ...product, product: toProduct(product) });
}

async function handleDeleteProduct(res, pathname, storage, brand) {
  const id = decodeURIComponent(pathname.split('/').pop());
  const p = await storage.updateCatalog(brand.catalogFile, (c) => { const hit = (c.products || []).find((x) => x.id === id); c.products = (c.products || []).filter((x) => x.id !== id); return hit; });
  const name = p && localImgName(p.image);
  if (name) await storage.deleteImage(name);
  return sendJson(res, 200, { ok: true });
}

// 상품 사진 하나 불러오기 (dataURL, 이 서버에 올린 사진, 허용된 쇼핑몰 주소)
async function loadGarment(g, storage) {
  if (g.garmentImage) return dataUrlToBuffer(g.garmentImage);
  const localName = localImgName(g.garmentUrl);
  if (localName) {
    const img = await storage.getImage(localName);
    if (!img) throw Object.assign(new Error('상품 이미지를 찾을 수 없어요'), { status: 404 });
    return { type: img.contentType, buf: img.buf };
  }
  const u = new URL(g.garmentUrl);
  if (u.protocol !== 'https:' || !IMG_HOSTS.test(u.hostname)) throw Object.assign(new Error('garment host not allowed'), { status: 400 });
  const r = await fetch(u, { redirect: 'error' });
  if (!r.ok) throw Object.assign(new Error('상품 사진을 불러오지 못했어요'), { status: 502 });
  return { type: r.headers.get('content-type') || 'image/jpeg', buf: Buffer.from(await r.arrayBuffer()) };
}

// 피팅: 사람 사진 1장 + 상품 사진 1~4장 → 그 옷들을 입은 같은 사람 사진.
// 사람 사진이 앞에서 만든 결과여도 되므로, 이미 입혀 둔 옷은 그대로 두고 이번 옷만 바꾼다(겹쳐 입히기).
async function handleTryOn(req, res, env, storage) {
  if (!env.OPENAI_API_KEY) return sendJson(res, 501, { error: 'OPENAI_API_KEY 환경변수가 없어요' });
  const body = await readJson(req);
  const person = dataUrlToBuffer(body.personImage);
  const list = (Array.isArray(body.garments) && body.garments.length ? body.garments : [body]).slice(0, 4);

  let garments;
  try { garments = await Promise.all(list.map((g) => loadGarment(g, storage))); }
  catch (e) { return sendJson(res, e.status || 400, { error: e.message }); }

  const items = list.map((g, i) => `image ${i + 2} is an e-commerce product photo of a ${REGION[g.type] || 'garment'}${g.productName ? ` ("${g.productName}")` : ''}`);
  const regions = [...new Set(list.map((g) => REGION[g.type] || 'garment'))].join(', ');
  const prompt = [
    'Virtual try-on.',
    'Image 1 is a photo of a real person.', items.join('; ') + '.',
    `Create a photorealistic photo of the SAME person from image 1 wearing the exact product${list.length > 1 ? 's' : ''} from image${list.length > 1 ? 's 2-' + (list.length + 1) : ' 2'}.`,
    'Keep the person\'s face, identity, skin tone, hair, body shape, pose, camera angle and background exactly as in image 1.',
    'Reproduce each product faithfully: same color, pattern, logo and print placement, material, and design details.',
    'Natural fit for this person\'s body, realistic fabric folds, shadows and lighting matching image 1.',
    `Only replace the ${regions}; leave every other clothing item exactly as it is in image 1. No text overlays.`,
  ].join(' ');

  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const result = await client.images.edit({
    model: env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
    image: [
      await toFile(person.buf, 'person.' + extFromType(person.type), { type: person.type }),
      ...await Promise.all(garments.map((g, i) => toFile(g.buf, `garment${i + 1}.` + extFromType(g.type), { type: g.type }))),
    ],
    prompt,
    size: '1024x1536',
    quality: env.OPENAI_IMAGE_QUALITY || 'medium',
  });
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) return sendJson(res, 502, { error: '이미지가 생성되지 않았어요' });
  return sendJson(res, 200, { image: 'data:image/png;base64,' + b64 });
}

// 다른 사이트가 방문자의 브라우저를 통해 이 API(유료 피팅, 상품 수정)를 호출하는 요청
const crossSite = (req) => {
  const o = req.headers.origin;
  return req.method !== 'GET' && !!o && httpUrl(o)?.host !== req.headers.host;
};

export function createApiHandler(env = process.env, { allowAddress } = {}) {
  const cfg = getConfig(env);
  const storage = createStorage(env);
  const tools = { safeFetch: makeSafeFetch(allowAddress), candidates: createCandidates(path.join(cfg.dataDir, 'candidates')) };
  const diskDir = storage.isRemote ? null : path.join(cfg.dataDir, 'cache');
  maybeAutoFetch(env, cfg, storage);

  return async function handleApi(req, res, next) {
    if (!req.url.startsWith('/api/')) return next?.();
    const u = new URL(req.url, 'http://localhost');
    // ?brand=ader|hatchingroom — 없거나 모르는 값이면 기본 브랜드
    const brand = getBrand(u.searchParams.get('brand'));
    try {
      if (crossSite(req)) return sendJson(res, 403, { error: '다른 사이트에서는 쓸 수 없어요' });
      if (u.pathname === '/api/brands') {
        const brands = await Promise.all(BRANDS.map(async (b) => {
          const cat = await storage.readCatalog(b.catalogFile);
          return { id: b.id, name: b.name, label: b.label, site: b.site, intro: b.intro || '', count: (cat.products || []).length };
        }));
        return sendJson(res, 200, { brands, default: BRANDS[0].id });
      }
      if (u.pathname === '/api/status') {
        const cat = await storage.readCatalog(brand.catalogFile);
        return sendJson(res, 200, {
          naver: cfg.naverEnabled,
          openai: cfg.openaiEnabled,
          catalog: cfg.catalogMode,
          storage: storage.mode,
          catalogFile: (cat.products || []).length > 0,
          brand: cat.brand || ((cat.products || []).length ? brand.name : ''),
          brandId: brand.id,
        });
      }
      if (u.pathname === '/api/products') return await handleProducts(res, env, cfg, storage, brand);
      if (u.pathname === '/api/img') return await handleImageProxy(res, u.searchParams.get('url'), diskDir);
      if (u.pathname === '/api/import' && req.method === 'POST') return await handleImport(req, res, env, tools);
      if (u.pathname === '/api/flatten' && req.method === 'POST') return await handleFlatten(req, res, env, storage, tools);
      if (u.pathname.startsWith('/api/local-img/')) return await handleLocalImage(res, u.pathname, storage, tools.candidates);
      if (u.pathname === '/api/catalog' && req.method === 'GET') return sendJson(res, 200, await storage.readCatalog(brand.catalogFile));
      if (u.pathname === '/api/catalog' && req.method === 'POST') return await handleCreateProduct(req, res, env, storage, tools, brand);
      if (u.pathname.startsWith('/api/catalog/') && req.method === 'DELETE') return await handleDeleteProduct(res, u.pathname, storage, brand);
      if (u.pathname === '/api/tryon' && req.method === 'POST') return await handleTryOn(req, res, env, storage);
      if (u.pathname === '/api/agent') return await handleAgent(req, res, { env, brand, storage, readJson, sendJson });
      return sendJson(res, 404, { error: 'not found' });
    } catch (e) {
      if (e instanceof UserError) return sendJson(res, e.status4xx, { error: e.message });
      console.error('[api]', e);
      return sendJson(res, 500, { error: e.message || String(e) });
    }
  };
}

export function apiPlugin(env, options) {
  const attach = (server) => { server.middlewares.use(createApiHandler(env, options)); };
  return { name: 'nova-api', configureServer: attach, configurePreviewServer: attach };
}
