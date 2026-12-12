// 개발 서버(Vite)에 붙는 작은 API. 키는 .env 에만 있고 브라우저로 나가지 않습니다.
import OpenAI, { toFile } from 'openai';
import fs from 'fs';
import { spawn } from 'child_process';
import { SECTIONS as DEFAULT_SECTIONS } from './catalog.js';

// 상품 이미지 프록시 허용 호스트: 네이버 쇼핑, 슈프림(Shopify CDN)
const IMG_HOSTS = /(^|\.)(pstatic\.net|supreme\.com|shopify\.com|adererror\.com|s3-cloud-bucket-ader\.s3\.ap-northeast-2\.amazonaws\.com)$/;
const cache = new Map();

const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function naverSearch(env, query, display) {
  const key = query + '|' + display;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.items;
  const url = `https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(query)}&display=${display}&sort=sim`;
  const r = await fetch(url, { headers: { 'X-Naver-Client-Id': env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': env.NAVER_CLIENT_SECRET } });
  if (!r.ok) throw new Error(`네이버 API ${r.status}: ${await r.text()}`);
  const j = await r.json();
  cache.set(key, { t: Date.now(), items: j.items || [] });
  return j.items || [];
}

async function readJson(req, limit = 25 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('요청이 너무 커요'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function dataUrlToBuffer(d) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(d || '');
  if (!m) throw new Error('이미지 형식이 올바르지 않아요');
  return { type: m[1], buf: Buffer.from(m[2], 'base64') };
}

const CATALOG_FILE = 'data/catalog.json';
const IMG_DIR = 'data/images';
const SLOT = { top: 'rail', pants: 'rail', shoes: 'shelf', cap: 'tableL', bag: 'tableR' };
const SIZES = { top: ['S', 'M', 'L', 'XL'], pants: ['30', '32', '34', '36'], shoes: ['250', '260', '270', '280'], cap: ['FREE'], bag: ['FREE'] };
const readCatalog = () => (fs.existsSync(CATALOG_FILE) ? JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8')) : { products: [] });
const writeCatalog = (c) => { fs.mkdirSync('data', { recursive: true }); fs.writeFileSync(CATALOG_FILE, JSON.stringify(c, null, 2)); };
const localImgPath = (url) => { const m = /^\/api\/local-img\/([\w.-]+)$/.exec(url || ''); return m ? IMG_DIR + '/' + m[1] : null; };

const REGION = { top: 'top (upper-body garment)', pants: 'pants (lower-body garment)', shoes: 'shoes', cap: 'cap (hat)', bag: 'bag' };

export function apiPlugin(env) {
  return {
    name: 'nova-api',
    configureServer(server) {
      // 상품 목록이 없으면 처음 실행할 때 아더에러 공개 상품 페이지에서 자동으로 받아와요 (AUTO_FETCH=0 이면 끔).
      if (!fs.existsSync(CATALOG_FILE) && env.AUTO_FETCH !== '0' && (env.CATALOG || 'supreme-site') === 'supreme-site') {
        console.log('[nova] 상품 목록이 없어 scripts/fetch-ader.mjs 로 받아오는 중... (끝나면 새로고침)');
        const child = spawn(process.execPath, ['scripts/fetch-ader.mjs'], { stdio: 'inherit', env: { ...process.env, ...env } });
        child.on('exit', (code) => console.log(code === 0 ? '[nova] 상품 목록 준비 완료. 브라우저를 새로고침하세요.' : `[nova] 상품 목록 받기 실패 (code ${code}). 상품 관리 화면에서 직접 추가할 수 있어요.`));
      }
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next();
        const u = new URL(req.url, 'http://localhost');
        try {
          // 상태: 어떤 키가 설정됐는지 (값은 보내지 않음)
          if (u.pathname === '/api/status') {
            return send(res, 200, { naver: !!(env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET), openai: !!env.OPENAI_API_KEY, catalog: env.CATALOG || 'supreme-site', supremeFile: readCatalog().products.length > 0, brand: readCatalog().brand || '' });
          }

          // 실제 상품 목록
          if (u.pathname === '/api/products') {
            // 슈프림 사이트에서 미리 받아 둔 목록 (scripts/fetch-supreme.mjs)
            if ((env.CATALOG || 'supreme-site') === 'supreme-site') {
              if (!fs.existsSync(CATALOG_FILE)) return send(res, 200, { demo: true, products: [], note: '상품 관리 화면에서 상품을 추가하세요' });
              const j = readCatalog();
              const products = j.products.map((p) => {
                const gallery = p.gallery || [];
                const isModel = (u) => /_M_|_M\d|model|worn/i.test(u);
                const flat = gallery.filter((u) => !isModel(u));
                return {
                  ...p,
                  name: String(p.name).replace(/\s*Product\.?\s*\d+\s*$/i, '').trim(),
                  image: flat[0] || p.image,                         // 옷 전체가 보이는 상품 사진
                  modelImages: gallery.filter(isModel),              // 모델 착용 사진
                  slot: p.slot || SLOT[p.type],
                };
              });
              return send(res, 200, { demo: products.length === 0, products, source: j.source, fetchedAt: j.fetchedAt });
            }
            // (선택) CATALOG=naver 일 때만 네이버 쇼핑 검색 사용
            if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) return send(res, 200, { demo: true, products: [] });
            const seen = new Set(); const products = [];
            const SECTIONS = DEFAULT_SECTIONS;
            for (const s of SECTIONS) {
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
            return send(res, 200, { demo: false, products });
          }

          // 상품 이미지 프록시 (WebGL 텍스처 CORS 회피)
          if (u.pathname === '/api/img') {
            const target = new URL(u.searchParams.get('url'));
            if (target.protocol !== 'https:' || !IMG_HOSTS.test(target.hostname)) return send(res, 400, { error: 'host not allowed' });
            const r = await fetch(target, { redirect: 'error' });
            if (!r.ok) return send(res, r.status, { error: 'image fetch failed' });
            const ct = r.headers.get('content-type') || 'image/jpeg';
            if (!/^image\//.test(ct)) return send(res, 415, { error: 'not an image' });
            res.setHeader('Content-Type', ct);
            res.setHeader('Cache-Control', 'public, max-age=86400');
            return res.end(Buffer.from(await r.arrayBuffer()));
          }

          // 로컬에 저장한 상품 이미지
          if (u.pathname.startsWith('/api/local-img/')) {
            const f = localImgPath(u.pathname);
            if (!f || !fs.existsSync(f)) return send(res, 404, { error: 'no image' });
            res.setHeader('Content-Type', f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
            return res.end(fs.readFileSync(f));
          }

          // 상품 관리: 목록 / 추가 / 삭제 (사용자가 직접 고른 상품을 붙여넣는 방식)
          if (u.pathname === '/api/catalog' && req.method === 'GET') return send(res, 200, readCatalog());
          if (u.pathname === '/api/catalog' && req.method === 'POST') {
            const b = await readJson(req);
            if (!b.name || !b.type || !SLOT[b.type]) return send(res, 400, { error: '이름과 종류는 필수예요' });
            const id = 'my-' + Date.now().toString(36);
            // 이미지: 업로드한 파일(dataURL) 또는 이미지 주소 → data/images 에 저장
            let buf, type;
            if (b.imageData) ({ buf, type } = dataUrlToBuffer(b.imageData));
            else if (b.imageUrl) {
              const iu = new URL(b.imageUrl);
              if (iu.protocol !== 'https:' || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[|0\.)/.test(iu.hostname)) return send(res, 400, { error: 'https 공개 이미지 주소만 쓸 수 있어요' });
              const r = await fetch(iu, { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'error' });
              if (!r.ok) return send(res, 400, { error: `이미지 주소를 불러오지 못했어요 (HTTP ${r.status}). 이미지를 저장해서 파일로 올려 주세요.` });
              type = r.headers.get('content-type') || 'image/jpeg';
              if (!/^image\//.test(type)) return send(res, 400, { error: '이미지 주소가 아니에요' });
              buf = Buffer.from(await r.arrayBuffer());
              if (!type.startsWith('image/')) return send(res, 400, { error: '이미지 주소가 아니에요. 이미지를 저장해서 파일로 올려 주세요.' });
            } else return send(res, 400, { error: '이미지 파일이나 이미지 주소가 필요해요' });
            const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
            fs.mkdirSync(IMG_DIR, { recursive: true });
            fs.writeFileSync(`${IMG_DIR}/${id}.${ext}`, buf);
            // 가격: "$168" 이면 달러, 숫자면 원
            const raw = String(b.price || '').trim();
            const usd = /^\$/.test(raw) ? Number(raw.replace(/[^\d.]/g, '')) : null;
            const rate = Number(env.USD_TO_KRW || 1400);
            const product = {
              id, name: String(b.name).slice(0, 120), brand: b.brand || '', mallName: b.link ? new URL(b.link).hostname : '',
              price: usd != null ? Math.round(usd * rate) : Number(raw.replace(/[^\d]/g, '')) || 0,
              priceLabel: usd != null ? `$${usd}` : undefined,
              image: `/api/local-img/${id}.${ext}`, link: b.link || '',
              type: b.type, style: b.style || (b.type === 'top' ? 'tee' : undefined), slot: SLOT[b.type], sizes: SIZES[b.type],
            };
            const c = readCatalog(); c.products.push(product); writeCatalog(c);
            return send(res, 200, product);
          }
          if (u.pathname.startsWith('/api/catalog/') && req.method === 'DELETE') {
            const id = decodeURIComponent(u.pathname.split('/').pop());
            const c = readCatalog(); const p = c.products.find((x) => x.id === id);
            c.products = c.products.filter((x) => x.id !== id); writeCatalog(c);
            const f = p && localImgPath(p.image); if (f && fs.existsSync(f)) fs.unlinkSync(f);
            return send(res, 200, { ok: true });
          }

          // 실사 가상 피팅 (OpenAI 이미지 편집)
          if (u.pathname === '/api/tryon' && req.method === 'POST') {
            if (!env.OPENAI_API_KEY) return send(res, 501, { error: '.env 에 OPENAI_API_KEY 가 없어요' });
            const body = await readJson(req);
            const person = dataUrlToBuffer(body.personImage);
            let garment;
            if (body.garmentImage) garment = dataUrlToBuffer(body.garmentImage);
            else if (localImgPath(body.garmentUrl)) {
              const f = localImgPath(body.garmentUrl);
              garment = { type: f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg', buf: fs.readFileSync(f) };
            } else {
              const g = new URL(body.garmentUrl);
              if (g.protocol !== 'https:' || !IMG_HOSTS.test(g.hostname)) return send(res, 400, { error: 'garment host not allowed' });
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
            const ext = (t) => (t.includes('png') ? 'png' : t.includes('webp') ? 'webp' : 'jpg');
            const result = await client.images.edit({
              model: env.OPENAI_IMAGE_MODEL || 'gpt-image-2',
              image: [
                await toFile(person.buf, 'person.' + ext(person.type), { type: person.type }),
                await toFile(garment.buf, 'garment.' + ext(garment.type), { type: garment.type }),
              ],
              prompt,
              size: '1024x1536',
              quality: env.OPENAI_IMAGE_QUALITY || 'medium',
            });
            const b64 = result.data?.[0]?.b64_json;
            if (!b64) return send(res, 502, { error: '이미지가 생성되지 않았어요' });
            return send(res, 200, { image: 'data:image/png;base64,' + b64 });
          }
          return send(res, 404, { error: 'not found' });
        } catch (e) {
          console.error('[api]', e);
          return send(res, 500, { error: e.message || String(e) });
        }
      });
    },
  };
}
