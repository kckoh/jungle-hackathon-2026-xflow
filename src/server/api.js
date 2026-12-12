// API 핸들러 (Vite 개발 서버 + 프로덕션 Node 서버 공용). 키는 서버 환경변수에만 있습니다.
import OpenAI, { toFile } from 'openai';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { SECTIONS as DEFAULT_SECTIONS } from './catalog.js';
import { APP_ROOT, getConfig } from './config.js';
import { createStorage } from './storage.js';

const IMG_HOSTS = /(^|\.)(pstatic\.net|adererror\.com|s3-cloud-bucket-ader\.s3\.ap-northeast-2\.amazonaws\.com)$/;
// CATALOG: ader(기본) / local / supreme-site(예전 이름, 호환용) 이면 로컬 목록(catalog.json), naver 면 네이버 쇼핑 검색
const useLocalCatalog = (c) => ['ader', 'local', 'supreme-site'].includes(c || 'ader');
const PRIVATE_HOSTS = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[|0\.)/;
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
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('요청이 너무 커요'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function dataUrlToBuffer(d) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(d || '');
  if (!m) throw new Error('이미지 형식이 올바르지 않아요');
  return { type: m[1], buf: Buffer.from(m[2], 'base64') };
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

async function maybeAutoFetch(env, cfg, storage) {
  if (!cfg.autoFetch || !useLocalCatalog(cfg.catalogMode)) return;
  try {
    if (await storage.hasCatalog()) return;
  } catch (e) {
    console.warn('[nova] 저장소 초기 확인 실패:', e.message);
    return;
  }
  const scriptPath = path.join(APP_ROOT, 'scripts', 'fetch-ader.mjs');
  const localCatalogPath = path.join(APP_ROOT, 'data', 'catalog.json');
  console.log('[nova] 상품 목록이 없어 scripts/fetch-ader.mjs 로 받아오는 중... (끝나면 새로고침)');
  const child = spawn(process.execPath, [scriptPath], { cwd: APP_ROOT, stdio: 'inherit', env: { ...process.env, ...env } });
  child.on('exit', async (code) => {
    if (code !== 0) {
      console.log(`[nova] 상품 목록 받기 실패 (code ${code}). 상품 관리 화면에서 직접 추가할 수 있어요.`);
      return;
    }
    if (storage.isRemote && fs.existsSync(localCatalogPath)) {
      try {
        await storage.writeCatalog(JSON.parse(fs.readFileSync(localCatalogPath, 'utf8')));
        console.log('[nova] 초기 상품 목록을 원격 스토리지(S3)에 동기화했습니다.');
      } catch (e) {
        console.error('[nova] 초기 상품 목록 원격 동기화 실패:', e.message);
      }
    }
    console.log('[nova] 상품 목록 준비 완료. 브라우저를 새로고침하세요.');
  });
}

async function handleProducts(res, env, cfg, storage) {
  if (useLocalCatalog(cfg.catalogMode)) {
    if (!(await storage.hasCatalog())) {
      return sendJson(res, 200, { demo: true, products: [], note: '상품 관리 화면에서 상품을 추가하세요' });
    }
    const j = await storage.readCatalog();
    const products = (j.products || []).map((p) => {
      const gallery = p.gallery || [];
      const isModel = (url) => /_M_|_M\d|model|worn/i.test(url);
      const flat = gallery.filter((url) => !isModel(url));
      return {
        ...p,
        name: String(p.name).replace(/\s*Product\.?\s*\d+\s*$/i, '').trim(),
        image: flat[0] || p.image,
        modelImages: gallery.filter(isModel),
        slot: p.slot || SLOT[p.type],
      };
    });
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

async function handleImageProxy(res, targetParam) {
  const target = new URL(targetParam);
  if (target.protocol !== 'https:' || !IMG_HOSTS.test(target.hostname)) return sendJson(res, 400, { error: 'host not allowed' });
  const key = target.toString();
  const hit = imgProxyCache.get(key);
  if (hit && Date.now() - hit.t < IMG_CACHE_TTL) {
    res.setHeader('Content-Type', hit.ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.end(hit.buf);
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
  res.setHeader('Content-Type', ct);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.end(buf);
}

async function handleLocalImage(res, pathname, storage) {
  const name = localImgName(pathname);
  if (!name) return sendJson(res, 404, { error: 'no image' });
  const img = await storage.getImage(name);
  if (!img) return sendJson(res, 404, { error: 'no image' });
  res.setHeader('Content-Type', img.contentType);
  res.setHeader('Cache-Control', name === 'default-person.jpg' ? 'public, max-age=300' : 'public, max-age=31536000, immutable');
  return res.end(img.buf);
}

async function handleCreateProduct(req, res, env, storage) {
  const b = await readJson(req);
  if (!b.name || !b.type || !SLOT[b.type]) return sendJson(res, 400, { error: '이름과 종류는 필수예요' });

  let buf, type;
  if (b.imageData) {
    ({ buf, type } = dataUrlToBuffer(b.imageData));
  } else if (b.imageUrl) {
    const iu = new URL(b.imageUrl);
    if (iu.protocol !== 'https:' || PRIVATE_HOSTS.test(iu.hostname)) return sendJson(res, 400, { error: 'https 공개 이미지 주소만 쓸 수 있어요' });
    const r = await fetch(iu, { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'error' });
    if (!r.ok) return sendJson(res, 400, { error: `이미지 주소를 불러오지 못했어요 (HTTP ${r.status}). 이미지를 저장해서 파일로 올려 주세요.` });
    type = r.headers.get('content-type') || 'image/jpeg';
    if (!/^image\//.test(type)) return sendJson(res, 400, { error: '이미지 주소가 아니에요' });
    buf = Buffer.from(await r.arrayBuffer());
  } else {
    return sendJson(res, 400, { error: '이미지 파일이나 이미지 주소가 필요해요' });
  }

  const id = 'my-' + Date.now().toString(36);
  const filename = `${id}.${extFromType(type)}`;
  await storage.putImage(filename, buf, type);

  const raw = String(b.price || '').trim();
  const usd = /^\$/.test(raw) ? Number(raw.replace(/[^\d.]/g, '')) : null;
  const rate = Number(env.USD_TO_KRW || 1400);
  const product = {
    id,
    name: String(b.name).slice(0, 120),
    brand: b.brand || '',
    mallName: b.link ? new URL(b.link).hostname : '',
    price: usd != null ? Math.round(usd * rate) : Number(raw.replace(/[^\d]/g, '')) || 0,
    priceLabel: usd != null ? `$${usd}` : undefined,
    image: `/api/local-img/${filename}`,
    link: b.link || '',
    type: b.type,
    style: b.style || (b.type === 'top' ? 'tee' : undefined),
    slot: SLOT[b.type],
    sizes: SIZES[b.type],
  };

  const c = await storage.readCatalog();
  c.products = c.products || [];
  c.products.push(product);
  await storage.writeCatalog(c);
  return sendJson(res, 200, product);
}

async function handleDeleteProduct(res, pathname, storage) {
  const id = decodeURIComponent(pathname.split('/').pop());
  const c = await storage.readCatalog();
  const p = (c.products || []).find((x) => x.id === id);
  c.products = (c.products || []).filter((x) => x.id !== id);
  await storage.writeCatalog(c);
  const name = p && localImgName(p.image);
  if (name) await storage.deleteImage(name);
  return sendJson(res, 200, { ok: true });
}

async function handleTryOn(req, res, env, storage) {
  if (!env.OPENAI_API_KEY) return sendJson(res, 501, { error: 'OPENAI_API_KEY 환경변수가 없어요' });
  const body = await readJson(req);
  const person = dataUrlToBuffer(body.personImage);

  let garment;
  const localName = localImgName(body.garmentUrl);
  if (body.garmentImage) {
    garment = dataUrlToBuffer(body.garmentImage);
  } else if (localName) {
    const img = await storage.getImage(localName);
    if (!img) return sendJson(res, 404, { error: '상품 이미지를 찾을 수 없어요' });
    garment = { type: img.contentType, buf: img.buf };
  } else {
    const g = new URL(body.garmentUrl);
    if (g.protocol !== 'https:' || !IMG_HOSTS.test(g.hostname)) return sendJson(res, 400, { error: 'garment host not allowed' });
    const r = await fetch(g, { redirect: 'error' });
    garment = { type: r.headers.get('content-type') || 'image/jpeg', buf: Buffer.from(await r.arrayBuffer()) };
  }

  const region = REGION[body.type] || 'garment';
  const prompt = [
    'Virtual try-on.',
    'Image 1 is a photo of a real person. Image 2 is an e-commerce product photo of a ' + region + (body.productName ? ` ("${body.productName}")` : '') + '.',
    'Create a photorealistic photo of the SAME person from image 1 wearing the exact ' + region + ' from image 2.',
    'Keep the person\'s face, identity, skin tone, hair, body shape, pose, camera angle and background exactly as in image 1.',
    'Reproduce the product faithfully: same color, pattern, logo and print placement, material, and design details.',
    'Natural fit for this person\'s body, realistic fabric folds, shadows and lighting matching image 1.',
    'Only replace the ' + region + '; leave every other clothing item unchanged. No text overlays.',
  ].join(' ');

  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  const result = await client.images.edit({
    model: env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
    image: [
      await toFile(person.buf, 'person.' + extFromType(person.type), { type: person.type }),
      await toFile(garment.buf, 'garment.' + extFromType(garment.type), { type: garment.type }),
    ],
    prompt,
    size: '1024x1536',
    quality: env.OPENAI_IMAGE_QUALITY || 'medium',
  });
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) return sendJson(res, 502, { error: '이미지가 생성되지 않았어요' });
  return sendJson(res, 200, { image: 'data:image/png;base64,' + b64 });
}

export function createApiHandler(env = process.env) {
  const cfg = getConfig(env);
  const storage = createStorage(env);
  maybeAutoFetch(env, cfg, storage);

  return async function handleApi(req, res, next) {
    if (!req.url.startsWith('/api/')) return next?.();
    const u = new URL(req.url, 'http://localhost');
    try {
      if (u.pathname === '/api/status') {
        const cat = await storage.readCatalog();
        return sendJson(res, 200, {
          naver: cfg.naverEnabled,
          openai: cfg.openaiEnabled,
          catalog: cfg.catalogMode,
          storage: storage.mode,
          catalogFile: (cat.products || []).length > 0,
          brand: cat.brand || '',
        });
      }
      if (u.pathname === '/api/products') return await handleProducts(res, env, cfg, storage);
      if (u.pathname === '/api/img') return await handleImageProxy(res, u.searchParams.get('url'));
      if (u.pathname.startsWith('/api/local-img/')) return await handleLocalImage(res, u.pathname, storage);
      if (u.pathname === '/api/catalog' && req.method === 'GET') return sendJson(res, 200, await storage.readCatalog());
      if (u.pathname === '/api/catalog' && req.method === 'POST') return await handleCreateProduct(req, res, env, storage);
      if (u.pathname.startsWith('/api/catalog/') && req.method === 'DELETE') return await handleDeleteProduct(res, u.pathname, storage);
      if (u.pathname === '/api/tryon' && req.method === 'POST') return await handleTryOn(req, res, env, storage);
      return sendJson(res, 404, { error: 'not found' });
    } catch (e) {
      console.error('[api]', e);
      return sendJson(res, 500, { error: e.message || String(e) });
    }
  };
}

export function apiPlugin(env) {
  return {
    name: 'nova-api',
    configureServer(server) {
      server.middlewares.use(createApiHandler(env));
    },
  };
}
