// ── 상품 사진 → 입체 상품 ─────────────────────────────
// 흰 배경 단독컷에서 상품만 오려 낸 뒤 (1) 부풀린 입체 메쉬로 매장에 걸고, (2) 같은 사진을 아바타 옷에 입힌다.
import * as THREE from 'three';
import { N, analyze, remember } from './cutout.worker.js';
import { smoothNormals } from './geomUtil.js';
import { fabric } from './materials.js';

export const proxied = (url) => (/^(\/|data:|blob:)/.test(url) ? url : '/api/img?url=' + encodeURIComponent(url));
const images = new Map();
export function loadImage(src) {
  if (!images.has(src)) images.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => { images.delete(src); rej(new Error('사진을 불러오지 못했어요')); }; i.src = src; }));
  return images.get(src);
}

const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; f(g); return [c, g]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ── 워커 풀 ─────────────────────────────
const abs = (src) => new URL(src, location.href).href, queue = [], running = new Map(); let pool = null, seq = 0;
function workers() {
  if (pool) return pool;
  try {
    pool = Array.from({ length: clamp((navigator.hardwareConcurrency || 4) - 1, 1, 4) }, () => {
      const w = new Worker(new URL('./cutout.worker.js', import.meta.url), { type: 'module' }), o = { w, busy: null };
      w.onmessage = ({ data }) => { const t = running.get(data.id); running.delete(data.id); o.busy = null; if (data.ok) t?.res(data.c); else t?.rej(new Error(data.error)); pump(); };
      w.onerror = (e) => { e.preventDefault?.(); console.warn('사진 분석 워커를 쓸 수 없어 직접 처리해요', e.message || ''); const t = o.busy; pool = pool.filter((q) => q !== o); if (t) { running.delete(t.id); local(t); } pump(); };
      return o;
    });
  } catch { pool = []; }
  return pool;
}
const local = (t) => analyze(t.job).then((c) => { t.res(c); if (!c?.cached) setTimeout(() => remember(t.job, c), 1500); }, t.rej);
function pump() {
  if (!workers().length) { for (const t of queue.splice(0)) local(t); return; }
  for (const o of pool) { if (o.busy || !queue.length) continue; const t = queue.shift(); o.busy = t; running.set(t.id, t); o.w.postMessage({ id: t.id, job: t.job }); }
}
const run = (p) => new Promise((res, rej) => { queue.push({ id: ++seq, res, rej, job: { src: abs(proxied(p.image)), type: p.type, style: p.style, name: p.name || '', outline: p.outline?.length > 2 ? p.outline : null } }); pump(); });

// 분석 결과에 캔버스·재질·치수 함수를 붙인다. 캔버스와 재질은 처음 쓸 때 만든다
const lazy = (o, k, f) => Object.defineProperty(o, k, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(o, k, { value: v, writable: true, enumerable: true }); return v; } });
const canvasOf = (px) => draw(N, N, (g) => g.putImageData(new ImageData(px, N, N), 0, 0))[0];
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function inflate(p, c) {
  const { box } = c, bh = box.y1 - box.y0, bw = box.x1 - box.x0, cx = (box.x0 + box.x1) / 2, plain = !!c.backPx, px = c.px, backPx = c.backPx || px, row = (y) => clamp(y | 0, 0, N - 1);
  c.backPx = backPx; lazy(c, 'front', () => canvasOf(px)); lazy(c, 'back', () => (plain ? canvasOf(backPx) : c.front));
  if (c.arm) { const { lens, mid } = c.arm; c.arm.ext = (t, sg) => { const q = sg > 0 ? 0 : 1; return Math.min(lens[q][clamp(Math.round(t * 40), 0, 40)], mid[q] * 1.25); }; }
  if (c.body) { const { half, halves } = c.body; c.body.halfAt = (y) => Math.min(half, halves[row(y)] || half); }
  if (c.legs) { const { a, b } = c.legs; c.legs.at = (y) => [a[row(y)], b[row(y)]]; }
  // 개어 놓은 옷·깃에 쓸 원단 조각
  const b = c.body || { cx, half: bw * .25, top: box.y0, hem: box.y1 }, w = b.half * 1.7, y = b.top + (b.hem - b.top) * .1, pants = p.type === 'pants', h = pants ? bh * .4 : Math.min(w * 1.2, b.hem - y), lx = pants ? cx + bw * .08 : b.cx - w / 2, lw = pants ? bw * .3 : w;
  lazy(c, 'swatch', () => tex(draw(384, 448, (g) => g.drawImage(c.front, lx, y, lw, h, 0, 0, 384, 448))[0]));
  const color = p.color, mat = (cv) => { const m = fabric(0xdcdcdc, { tint: color }); m.sheen = .12; m.map = tex(cv); m.side = THREE.DoubleSide; return m; };
  lazy(c, 'mats', () => { const f = mat(c.front); return [f, plain ? mat(c.back) : f]; });
  if (c.geos) c.geos = c.geos.map((q) => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(q[k], n)); g.setIndex(new THREE.BufferAttribute(q.index, 1)); return g; });
  return c;
}

const pending = new WeakMap();
/** p.photo 를 채우고 색·형태를 사진에서 정한다. 성공 여부를 돌려준다. 다시 분석하려면 p.photo 를 지우고 부른다 */
export function preparePhoto(p) {
  if (p.photo) return Promise.resolve(true);
  if (!pending.has(p)) pending.set(p, run(p).then((c) => {
    if (!c) return false;
    p.color = new THREE.Color().setRGB(c.med[0] / 255, c.med[1] / 255, c.med[2] / 255, THREE.SRGBColorSpace).getHex(); if (p.type === 'top') p.style = c.style;
    p.photo = inflate(p, c); return true;
  }).finally(() => pending.delete(p)));
  return pending.get(p);
}
/** 가져오기 화면 미리보기: 배경을 지운 그림. p 는 바꾸지 않는다 */
export async function tryCutout(p) {
  const c = await run(p); if (!c) return { ok: false, preview: null };
  const { box, sdf, px } = c, x = Math.max(0, Math.floor(box.x0) - 4), y = Math.max(0, Math.floor(box.y0) - 4), w = Math.min(N - x, Math.ceil(box.x1) + 4 - x), h = Math.min(N - y, Math.ceil(box.y1) + 4 - y), a = new Uint8ClampedArray(px);
  for (let i = 0; i < sdf.length; i++) a[i * 4 + 3] = clamp(sdf[i] + .5, 0, 1) * 255;
  return { ok: true, preview: draw(w, h, (g) => g.putImageData(new ImageData(a, N, N), -x, -y))[0] };
}

/** 사진에서 오린 입체 상품. 원점은 사진 상자의 (가운데, 맨 위) */
export function photoMesh(p) {
  const c = p.photo, g = new THREE.Group(); c.geos.forEach((q, i) => { const m = new THREE.Mesh(q, c.mats[i]); m.castShadow = m.receiveShadow = true; g.add(m); });
  g.userData.height = (c.box.y1 - c.box.y0) * c.size / N; return g;
}

/** 비니 (원점 = 밑단 중앙). 사진의 좌우 폭을 머리 반 바퀴에 감는다 */
export function photoBeanie(p) {
  const c = p.photo, { box, sdf } = c, nu = 64, nv = 26, pos = [], uv = [], idx = [], bh = box.y1 - box.y0, cx = (box.x0 + box.x1) / 2;
  const half = (y) => { let a = 0, b = 0; while (sdf[(y | 0) * N + ((cx + a + 1) | 0)] > 3) a++; while (sdf[(y | 0) * N + ((cx - b - 1) | 0)] > 3) b++; return [b, a]; };
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, y = box.y0 + 4 + v * (bh - 9), [l, r] = half(y), w = Math.min(1, (l + r) / (box.x1 - box.x0)) ** .85;
    for (let i = 0; i <= nu; i++) { // u=0 왼쪽 → .5 앞/뒤 경계. 앞 반 바퀴와 뒤 반 바퀴에 같은 사진을 쓴다
      const a = i / nu * Math.PI * 2 - Math.PI, f = Math.abs(a) <= Math.PI / 2 ? a / (Math.PI / 2) : (Math.sign(a) * Math.PI - a) / (Math.PI / 2);
      pos.push(Math.sin(a) * .094 * Math.max(.02, w), (1 - v) * .155, Math.cos(a) * .108 * Math.max(.02, w));
      uv.push((cx + (f < 0 ? f * l : f * r) * .96) / N, 1 - y / N);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); smoothNormals(g);
  const m = new THREE.Mesh(g, c.mats[0]); m.castShadow = m.receiveShadow = true; const o = new THREE.Group(); o.add(m); return o;
}

/**
 * 아바타 옷 텍스처용 색 추출기. 옷 위의 점(몸 좌표)을 사진 위치로 바꾼다.
 * map: 픽셀당 [x, y, z, 노멀z, 팔 여부, 팔 길이 비율], has: 유효 픽셀
 */
export function photoSampler(p, cut, J, map, has) {
  const c = p.photo, BN = 160, bins = () => [new Float32Array(BN).fill(1e9), new Float32Array(BN).fill(-1e9)], A = bins(), B = bins();
  const dir = J.hand.clone().sub(J.arm), l = Math.hypot(dir.x, dir.y), dx = dir.x / l, dy = dir.y / l, across = (x, y) => -(Math.abs(x) - J.arm.x) * dy + (y - J.arm.y) * dx;
  const yb = (y) => clamp(Math.floor(y / 2 * BN), 0, BN - 1), tb = (t) => clamp(Math.floor((t + .5) / 2 * BN), 0, BN - 1);
  for (let k = 0; k < has.length; k++) { if (has[k] !== 1) continue; const m = k * 6, arm = map[m + 4] > .45, i = arm ? tb(map[m + 5]) : yb(map[m + 1]), v = arm ? across(map[m], map[m + 1]) : Math.abs(map[m]), S = arm ? B : A; if (v < S[0][i]) S[0][i] = v; if (v > S[1][i]) S[1][i] = v; }
  const arc = (f) => Math.asin(clamp(f, -1, 1)) / (Math.PI / 2);
  return (k) => {
    const m = k * 6, x = map[m], y = map[m + 1], front = map[m + 3] > 0, arm = map[m + 4] > .45, sg = x < 0 ? -1 : 1; let u, v;
    if (c.legs) {
      const i = yb(y), L = c.legs, lo = A[0][i], hi = A[1][i], split = lo > .012; v = L.top + clamp((cut.waist - y) / (cut.waist - cut.hem), 0, 1) * (L.hem - L.top); const [a, b] = L.at(v | 0);
      const f = split ? arc((Math.abs(x) - (lo + hi) / 2) / ((hi - lo) / 2 || 1)) * .5 + .5 : arc(Math.abs(x) / hi); u = L.cx + sg * (a + (b - a) * (.03 + f * .94));
    } else if (arm) {
      const i = tb(map[m + 5]), lo = B[0][i], hi = B[1][i], f = arc((across(x, y) - (lo + hi) / 2) / ((hi - lo) / 2 || 1)), t = clamp(map[m + 5] / cut.sleeve, 0, .985), q = c.arm, e = q.ext(t, f) * .93 * f;
      const px = q.sh[0] + q.ax[0] * t + q.nrm[0] * e; v = q.sh[1] + q.ax[1] * t + q.nrm[1] * e; u = c.body.cx + sg * (px - c.body.cx);
    } else {
      const b = c.body, i = yb(y); v = b.top + clamp((J.neck.y - y) / (J.neck.y - cut.hem), 0, 1) * (b.hem - b.top); u = b.cx + sg * arc(Math.abs(x) / (A[1][i] || 1)) * b.halfAt(v | 0) * .96;
      const end = b.bottom[clamp(u | 0, 0, N - 1)] - 4; if (end < b.hem && end > b.hem - (b.hem - b.top) * .15) v = b.top + (v - b.top) * (end - b.top) / (b.hem - b.top); // 둥근 밑단에 맞춤
    }
    const j = (clamp(v | 0, 0, N - 1) * N + clamp(u | 0, 0, N - 1)) * 4, s = front ? c.px : c.backPx; return [s[j], s[j + 1], s[j + 2]];
  };
}
