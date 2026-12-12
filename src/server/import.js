// 상품 링크·사진 주소에서 정보 가져오기. 바깥 주소는 모두 makeSafeFetch 를 거친다.
import fs from 'fs';
import path from 'path';
import { createHash, randomBytes } from 'crypto';
import dns from 'dns';
import http from 'http';
import https from 'https';
import net from 'net';
import zlib from 'zlib';

export const httpUrl = (s) => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };

// ── 바깥 주소 안전하게 읽기 ─────────────────────────────
// 사용자가 붙여넣은 주소로 내 컴퓨터·공유기·클라우드 내부 주소를 읽지 못하게, 실제로 접속할 IP 를 매번 확인한다.
export class UserError extends Error { constructor(message, code = 400) { super(message); this.status4xx = code; } }
const V4 = new net.BlockList(), V6 = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) V4.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) V6.addSubnet(a, n, 'ipv6');
const GLOBAL6 = new net.BlockList(); GLOBAL6.addSubnet('2000::', 3, 'ipv6'); // 공인 IPv6 만 허용 (IPv4 를 감싼 주소·로컬 주소는 여기에 들지 않음)
export const isPublicAddress = (ip) => { const f = net.isIP(ip); return f === 4 ? !V4.check(ip, 'ipv4') : f === 6 ? GLOBAL6.check(ip, 'ipv6') && !V6.check(ip, 'ipv6') : false; };
const PRIVATE = '공개된 인터넷 주소만 쓸 수 있어요';

/** allow(ip, port): 접속 허용 여부. 테스트에서만 바꿔 끼운다 */
export function makeSafeFetch(allow = (ip, port) => isPublicAddress(ip) && (port === 80 || port === 443)) {
  const once = (u, { limit, accept, signal }) => new Promise((resolve, reject) => {
    const host = u.hostname.replace(/^\[|\]$/g, ''), port = Number(u.port || (u.protocol === 'https:' ? 443 : 80));
    if (net.isIP(host) && !allow(host, port)) return reject(new UserError(PRIVATE));
    // 검사한 IP 로 그대로 접속하므로, 검사 뒤에 DNS 를 바꿔치기해도 소용없다
    const lookup = (h, o, cb) => dns.lookup(h, { all: true, family: o.family || 0 }, (e, list) => {
      if (e) return cb(new UserError('주소를 찾을 수 없어요. 다시 확인해 주세요.'));
      if (!list.length || list.some((a) => !allow(a.address, port))) return cb(new UserError(PRIVATE));
      return o.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
    });
    const req = (u.protocol === 'https:' ? https : http).get(u, { lookup, signal, agent: false, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ProductPreview/1.0)', Accept: accept, 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.7', 'Accept-Encoding': 'gzip, deflate, br' } }, (r) => {
      const out = { status: r.statusCode, headers: r.headers, url: u };
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location) { r.destroy(); return resolve({ ...out, redirect: r.headers.location }); }
      if (Number(r.headers['content-length']) > limit) { r.destroy(); return reject(new UserError('파일이 너무 커요', 413)); }
      const enc = r.headers['content-encoding'], z = enc === 'gzip' ? zlib.createGunzip() : enc === 'br' ? zlib.createBrotliDecompress() : enc === 'deflate' ? zlib.createInflate() : null;
      const body = z ? r.pipe(z) : r, chunks = []; let size = 0;
      r.on('error', reject); body.on('error', reject);
      body.on('data', (c) => { size += c.length; if (size > limit) { r.destroy(); body.destroy(); reject(new UserError('파일이 너무 커요', 413)); } else chunks.push(c); });
      body.on('end', () => resolve({ ...out, buf: Buffer.concat(chunks) }));
      return undefined;
    });
    req.on('error', reject);
  });
  return async function safeFetch(address, { limit = 8 * 1024 * 1024, timeout = 10000, accept = '*/*' } = {}) {
    let u = httpUrl(address); if (!u) throw new UserError('http 또는 https 로 시작하는 주소를 넣어 주세요');
    const signal = AbortSignal.timeout(timeout);
    try {
      for (let hop = 0; ; hop++) {
        u.username = ''; u.password = '';
        const r = await once(u, { limit, accept, signal }); if (!r.redirect) return r;
        if (hop >= 3) throw new UserError('주소가 너무 여러 번 이동해요. 최종 상품 주소를 넣어 주세요.');
        let next = null; try { next = httpUrl(new URL(r.redirect, u).href); } catch { /* 잘못된 주소 */ } if (!next) throw new UserError('열 수 없는 주소로 이동해요'); u = next;
      }
    } catch (e) {
      if (e instanceof UserError) throw e;
      throw new UserError(signal.aborted ? '사이트가 응답하지 않아요. 사진을 저장해서 올려 주세요.' : '사이트에 연결하지 못했어요. 사진을 저장해서 올려 주세요.', 502);
    }
  };
}

// 내용으로 이미지 형식을 판별 (content-type 은 믿지 않음. svg 는 제외)
export function sniffImage(b) {
  if (b.length < 16) return null; const a = b.toString('latin1', 0, 16);
  return b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : a.startsWith('\x89PNG') ? 'png' : a.startsWith('RIFF') && a.slice(8, 12) === 'WEBP' ? 'webp' : a.startsWith('GIF8') ? 'gif' : a.slice(4, 8) === 'ftyp' && /avi[fs]/.test(a.slice(8, 12)) ? 'avif' : null;
}
export const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };

// ── 상품 페이지에서 공개 정보 읽기 ─────────────────────────────
const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const unent = (s = '') => String(s).replace(/&(#x?[\da-f]+|[a-z]+);/gi, (m, k) => { if (k[0] !== '#') return ENT[k.toLowerCase()] ?? m; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1)); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; });
const text = (s, n) => unent(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const attrs = (tag) => { const o = {}; for (const m of tag.matchAll(/([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) o[m[1].toLowerCase()] ??= unent(m[2] ?? m[3] ?? m[4]); return o; };
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

function classifyName(name) {
  const t = name.toLowerCase(), k = (type, style) => ({ type, style });
  if (/\b(bag|backpack|tote|pouch|wallet)s?\b|가방|백팩|토트|크로스백|숄더백|에코백/.test(t)) return k('bag');
  if (/\b(cap|hat|beanie)s?\b|모자|볼캡|캡모자|비니|버킷햇/.test(t)) return k('cap');
  if (/sneaker|\b(shoe|boot|loafer|slide|sandal)s?\b|스니커즈|운동화|신발|부츠|로퍼|샌들|구두/.test(t)) return k('shoes');
  if (/hood|zip-?\s?up|후드|후디|집업/.test(t)) return k('top', 'hoodie');
  if (/jacket|blouson|coat|parka|cardigan|재킷|자켓|코트|점퍼|패딩|가디건|블루종/.test(t)) return k('top', 'jacket');
  if (/sweatshirt|knit|sweater|long sleeve|맨투맨|스웨트\s?셔츠|스웨터|니트|긴팔/.test(t)) return k('top', 'sweat');
  if (/t-?\s?shirt|\btee\b|티셔츠|반팔/.test(t)) return k('top', 'tee');
  if (/pants|trouser|jeans|denim|shorts|slacks|팬츠|바지|데님|청바지|슬랙스|쇼츠/.test(t)) return k('pants');
  if (/shirt|blouse|셔츠|남방|블라우스/.test(t)) return k('top', 'shirt');
  return /\btop\b|polo|상의|탑/.test(t) ? k('top', 'tee') : k(null);
}

function parseProductPage(html, base) {
  const meta = {}; for (const m of html.matchAll(/<meta\b[^>]*>/gi)) { const a = attrs(m[0]), k = (a.property || a.name || a.itemprop || '').toLowerCase(); if (k && a.content) (meta[k] ||= []).push(a.content); }
  const first = (...ks) => { for (const k of ks) if (meta[k]?.[0]) return meta[k][0]; return ''; };
  let ld = null; const walk = (v, d = 0) => { if (!v || typeof v !== 'object' || d > 6 || ld) return; if (!Array.isArray(v) && list(v['@type']).some((t) => /(^|\/)Product(Group)?$/.test(t))) { ld = v; return; } for (const x of Array.isArray(v) ? v : [v['@graph'], v.mainEntity, v.itemListElement, v.item]) walk(x, d + 1); };
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1].trim().replace(/^<!--|-->$/g, ''))); } catch { /* 깨진 JSON 은 건너뜀 */ } }
  const variant = list(ld?.hasVariant)[0] || {}, offer = list(ld?.offers || variant.offers)[0] || {}, spec = list(offer.priceSpecification)[0] || {};
  const num = (v) => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 && n < 1e9 ? n : 0; };
  const price = num(offer.price ?? offer.lowPrice ?? spec.price) || num(first('product:sale_price:amount', 'product:price:amount', 'og:price:amount', 'price'));
  const currency = String(offer.priceCurrency || spec.priceCurrency || first('product:sale_price:currency', 'product:price:currency', 'og:price:currency', 'pricecurrency') || 'KRW').toUpperCase();
  const title = text(ld?.name || first('og:title', 'twitter:title') || /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1], 120);
  const brand = text(typeof ld?.brand === 'string' ? ld.brand : list(ld?.brand)[0]?.name || first('product:brand', 'og:brand', 'og:site_name'), 60);
  // 사진 후보: 구조화 정보 → 대표 사진 → 본문 사진. 단독컷 같은 이름은 앞으로, 모델컷·배너는 뒤로
  const found = new Map(); const push = (v, score) => {
    let u; try { u = httpUrl(new URL(unent(v), base).href); } catch { return; } if (!u || /\.(svg|ico)$/i.test(u.pathname)) return;
    const n = decodeURIComponent(u.pathname.replace(/%(?![\da-f]{2})/gi, '')).toLowerCase(); let s = score;
    if (/(logo|icon|sprite|banner|btn|button|pixel|blank|spacer|loading|avatar|badge|review|favicon)/.test(n)) s -= 60;
    if (/(packshot|flat|still|cutout|ghost|누끼|_p_\d|product)/.test(n)) s += 14; if (/(model|look|worn|styling|campaign|_[mw]_?\d)/.test(n)) s -= 12;
    const k = u.origin + u.pathname, o = found.get(k); if (!o || o.s < s) found.set(k, { u: o?.u || u.href, s, i: o?.i ?? found.size });
  };
  for (const x of [...list(ld?.image), ...list(variant.image)]) push(typeof x === 'string' ? x : x?.url || x?.contentUrl || '', 60);
  for (const x of [...(meta['og:image'] || []), ...(meta['og:image:secure_url'] || [])]) push(x, 50); for (const x of meta['twitter:image'] || []) push(x, 45);
  const dirs = new Set([...found.values()].map((f) => f.u.replace(/[^/]*$/, '')));
  for (const m of html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, '').matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]), set = (a.srcset || a['data-srcset'] || '').split(/,\s+/).map((x) => x.trim().split(/\s+/)).sort((x, y) => parseFloat(y[1] || 0) - parseFloat(x[1] || 0))[0]?.[0];
    const v = set || a['data-zoom-image'] || a['data-original'] || a['data-lazy-src'] || a['data-src'] || a.src; if (!v || /^data:/i.test(v)) continue;
    if ((Number(a.width) && Number(a.width) < 120) || (Number(a.height) && Number(a.height) < 120)) continue;
    let dir = ''; try { dir = new URL(v, base).href.replace(/[^/]*$/, ''); } catch { /* 무시 */ } push(v, 10 + (dirs.has(dir) ? 20 : 0) + (title && a.alt && (title.includes(a.alt) || a.alt.includes(title)) ? 10 : 0));
  }
  return { name: title.replace(/\s+[|–—]\s+.*$/, '') || title, brand, price, currency, images: [...found.values()].filter((f) => f.s > -20).sort((a, b) => b.s - a.s || a.i - b.i).map((f) => f.u) };
}

const decodeHtml = (r) => { const head = r.buf.toString('latin1', 0, 4096), cs = /charset=["']?([\w-]+)/i.exec(r.headers['content-type'] || '')?.[1] || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] || 'utf-8'; try { return new TextDecoder(cs).decode(r.buf); } catch { return r.buf.toString('utf8'); } };
const BLOCKED = '이 사이트는 자동으로 읽을 수 없어요. 상품 사진을 저장하거나 화면을 캡처해서 올려 주세요.';

// 후보 사진: 고르기 전까지 서버 임시 폴더에만 둔다 (원격 저장소에는 올리지 않음). 남은 후보는 하루 뒤 지움
export function createCandidates(dir) {
  const ok = (name) => /^cand-[\da-f]+-\d+\.\w+$/.test(name || ''), file = (name) => path.join(dir, name);
  return {
    has: ok,
    batch() {
      fs.mkdirSync(dir, { recursive: true });
      for (const f of fs.readdirSync(dir)) { try { if (ok(f) && Date.now() - fs.statSync(file(f)).mtimeMs > 864e5) fs.unlinkSync(file(f)); } catch { /* 이미 지워짐 */ } }
      const id = 'cand-' + randomBytes(6).toString('hex'); let n = 0;
      return (buf, ext) => { const f = `${id}-${n++}.${ext}`; fs.writeFileSync(file(f), buf); return '/api/local-img/' + f; };
    },
    read: (name) => (ok(name) && fs.existsSync(file(name)) ? fs.readFileSync(file(name)) : null),
    drop(name) { const id = name.replace(/-\d+\.\w+$/, '-'); for (const f of fs.readdirSync(dir)) if (f.startsWith(id)) fs.unlinkSync(file(f)); }, // 같이 가져온 후보까지 정리
  };
}

export async function importProduct(address, { safeFetch, usdRate, candidates }) {
  const raw = String(address || '').trim(); if (!raw || raw.length > 2048) throw new UserError('상품 주소를 넣어 주세요');
  const page = await safeFetch(/^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[\w.-]+:\d+(\/|$)/.test(raw) ? raw : 'https://' + raw, { accept: 'text/html,application/xhtml+xml,image/avif,image/webp,image/*;q=0.9,*/*;q=0.5' });
  if ([401, 403, 407, 429, 503].includes(page.status)) throw new UserError(BLOCKED, 422);
  if (page.status === 404 || page.status === 410) throw new UserError('없는 페이지예요. 주소를 다시 확인해 주세요.', 422);
  if (page.status >= 400) throw new UserError(`사이트에서 오류가 났어요 (HTTP ${page.status}). 사진을 저장해서 올려 주세요.`, 422);
  const keep = candidates.batch();
  const ext = sniffImage(page.buf), out = { name: '', brand: '', price: 0, priceLabel: undefined, link: page.url.href, type: null, style: undefined, images: [] };
  if (ext) { out.images = [keep(page.buf, ext)]; return out; }
  if (!/html|xml|^$/i.test(page.headers['content-type'] || '') || /^\s*<(\?xml[^>]*>\s*)?svg/i.test(page.buf.toString('utf8', 0, 300))) throw new UserError('상품 페이지나 사진(jpg, png, webp) 주소가 아니에요');
  const html = decodeHtml(page), info = parseProductPage(html, page.url.href);
  if (/captcha|cf-chl|challenge-platform|access denied|자동\s?입력\s?방지/i.test(html) && (html.length < 20000 || !info.images.length)) throw new UserError(BLOCKED, 422);
  const got = await Promise.all(info.images.slice(0, 10).map(async (u) => { try { const r = await safeFetch(u, { timeout: 8000, accept: 'image/avif,image/webp,image/*' }), e = r.status === 200 && sniffImage(r.buf); return e && r.buf.length > 2500 ? [r.buf, e] : null; } catch { return null; } }));
  const same = new Set(); for (const g of got) { if (!g || out.images.length >= 6) continue; const h = createHash('sha1').update(g[0]).digest('hex'); if (!same.has(h)) { same.add(h); out.images.push(keep(...g)); } }
  if (!out.images.length) throw new UserError('이 페이지에서 상품 사진을 찾지 못했어요. 사진을 저장해서 올려 주세요.', 422);
  const usd = info.currency === 'USD', krw = info.currency === 'KRW';
  return Object.assign(out, { name: info.name, brand: info.brand, price: usd ? Math.round(info.price * usdRate) : krw ? Math.round(info.price) : 0, priceLabel: usd && info.price ? `$${info.price}` : undefined, ...classifyName(info.name) });
}
