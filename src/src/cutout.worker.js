// ── 상품 사진 분석 (웹 워커) ─────────────────────────────
// 사진에서 상품을 오려 내고 치수·메쉬까지 계산한다. 결과는 IndexedDB 에 남겨 다음 방문 때 다시 계산하지 않는다.
// 워커를 못 쓰는 환경에서는 photoGarment.js 가 analyze() 를 메인 스레드에서 직접 부른다. DOM 을 쓰지 않는다.
import * as THREE from 'three';
import { clipGeometry } from './geomUtil.js';

export const N = 768;
const VERSION = 8; // 분석 방법을 바꾸면 올린다 (이전 캐시 무효화)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mkCanvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx = (w, h) => { const g = mkCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return g; };

// 안쪽 거리장(px). chamfer 거리 변환
export function distance(inside) {
  const d = new Float32Array(N * N), B = 1e6, D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = inside(i) ? B : 0;
  for (let y = 1; y < N; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; let v = d[i]; if (v) { v = Math.min(v, d[i - 1] + 1, d[i - N] + 1, d[i - N - 1] + D, d[i - N + 1] + D); d[i] = v; } }
  for (let y = N - 2; y >= 0; y--) for (let x = N - 2; x > 0; x--) { const i = y * N + x; let v = d[i]; if (v) { v = Math.min(v, d[i + 1] + 1, d[i + N] + 1, d[i + N + 1] + D, d[i + N - 1] + D); d[i] = v; } }
  return d;
}
function blurN(a, r, W, H) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), w = 2 * r + 1;
  for (let y = 0; y < H; y++) { const q = y * W; let s = 0; for (let k = -r; k <= r; k++) s += a[q + clamp(k, 0, W - 1)]; for (let x = 0; x < W; x++) { t[q + x] = s / w; s += a[q + Math.min(W - 1, x + r + 1)] - a[q + Math.max(0, x - r)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[clamp(k, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / w; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
  return o;
}
export const blur = (a, r) => blurN(a, r, N, N);

// 높이맵(H)과 실루엣 거리장(sdf) → 부풀린 한쪽 면 메쉬
export function meshFrom(H, sdf, size, seg, front) {
  // 메쉬: 격자 → 실루엣으로 자르기
  const px = size / N, g = new THREE.PlaneGeometry(size, size, seg, seg), pos = g.attributes.position, uv = g.attributes.uv, field = new Float32Array(pos.count);
  const soft = blur(blur(H, 9), 9), norm = g.attributes.normal, dir = front ? 1 : -1, sl = (i, j) => (soft[j] - soft[i]) / (8 * px);
  for (let i = 0; i < pos.count; i++) {
    const x = Math.min(N - 1, Math.round(uv.getX(i) * (N - 1))), y = Math.min(N - 1, Math.round((1 - uv.getY(i)) * (N - 1)));
    field[i] = sdf[y * N + x];
    pos.setZ(i, Math.max(0.002, soft[y * N + x]) * (front ? 1 : -0.75));
    // 노멀은 높이맵 기울기에서 직접 계산 → 격자 무늬 없이 매끈함
    const nx = -sl(y * N + Math.max(0, x - 4), y * N + Math.min(N - 1, x + 4)), ny = sl(Math.max(0, y - 4) * N + x, Math.min(N - 1, y + 4) * N + x), l = Math.hypot(nx, ny, 1);
    norm.setXYZ(i, nx / l, ny / l, dir / l);
  }
  g.setAttribute('sd', new THREE.BufferAttribute(field, 1));
  const clipped = clipGeometry(g, field), cp = clipped.attributes.position, cs = clipped.attributes.sd;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, cp.getZ(i) * Math.min(1, Math.max(0, cs.getX(i)) / 12) ** .5); // 앞뒤판이 가장자리에서 정확히 만나게
  clipped.deleteAttribute('sd');
  if (!front) { const a = clipped.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  return clipped;
}

// ── 배경 찾기 ─────────────────────────────
// 밝기가 고르지 않은 벽·이불도 되도록, 테두리 픽셀에 2차 곡면을 맞춰 "그 자리의 배경색"을 추정한다. 단색 배경이 아니면 null
function backdrop(d, w, h) {
  const px = (i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], rim = [], basis = (x, y) => { const u = x / w * 2 - 1, v = y / h * 2 - 1; return [1, u, v, u * u, v * v, u * v]; };
  for (let k = 0; k < 4; k++) { for (let x = 0; x < w; x += 3) rim.push([x, k], [x, h - 1 - k]); for (let y = 0; y < h; y += 3) rim.push([k, y], [w - 1 - k, y]); }
  const col = rim.map(([x, y]) => px(y * w + x)), B = rim.map(([x, y]) => basis(x, y)), med = [0, 1, 2].map((c) => col.map((q) => q[c]).sort((a, b) => a - b)[col.length >> 1]);
  const flat = col.filter((q) => q.every((v, c) => Math.abs(v - med[c]) <= 8)).length / col.length;
  if (flat > .97) return { studio: true, at: () => med, sigma: 1 };
  let coef = [[med[0], 0, 0, 0, 0, 0], [med[1], 0, 0, 0, 0, 0], [med[2], 0, 0, 0, 0, 0]], lim = 70, keep = 0, sigma = 99;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] + a[4] * b[4] + a[5] * b[5];
  for (let it = 0; it < 6; it++) {
    const use = []; let ss = 0; for (let i = 0; i < col.length; i++) { const e = Math.max(...[0, 1, 2].map((c) => Math.abs(col[i][c] - dot(coef[c], B[i])))); if (e < lim) { use.push(i); ss += e * e; } }
    if (use.length < col.length * .5) return null;
    keep = use.length / col.length; sigma = Math.sqrt(ss / use.length); if (it === 5) break;
    coef = [0, 1, 2].map((c) => { // 최소제곱 (정규방정식 + 약한 능선)
      const A = Array.from({ length: 6 }, (_, r) => { const o = new Array(7).fill(0); o[r] = r ? use.length * .01 : 0; return o; });
      for (const i of use) for (let r = 0; r < 6; r++) { for (let q = 0; q < 6; q++) A[r][q] += B[i][r] * B[i][q]; A[r][6] += B[i][r] * col[i][c]; }
      for (let r = 0; r < 6; r++) { let m = r; for (let q = r + 1; q < 6; q++) if (Math.abs(A[q][r]) > Math.abs(A[m][r])) m = q; [A[r], A[m]] = [A[m], A[r]]; for (let q = 0; q < 6; q++) if (q !== r) { const f = A[q][r] / A[r][r]; for (let z = r; z < 7; z++) A[q][z] -= f * A[r][z]; } }
      return A.map((row, r) => row[6] / row[r]);
    });
    lim = Math.max(12, Math.min(lim * .7, sigma * 3));
  }
  if (sigma > 11 || keep < .5) return null;
  return { studio: false, sigma, at: (x, y) => { const b = basis(x, y); return [dot(coef[0], b), dot(coef[1], b), dot(coef[2], b)]; } };
}
function background(d, w, h, follow) {
  const bd = backdrop(d, w, h); if (!bd) return null;
  const size = w * h, out = new Uint8Array(size), st = new Int32Array(size); let top = 0, isBg, near, step = null;
  if (bd.studio) {
    const bg = bd.at();
    isBg = (i) => { const a = d[i * 4] - bg[0], b = d[i * 4 + 1] - bg[1], c = d[i * 4 + 2] - bg[2], mx = Math.max(a, b, c), mn = Math.min(a, b, c); return mx - mn < 5 && mn > -22 && Math.abs(mx) < 23 && (mn > -7 || mx - mn < 3); };
    near = (i) => Math.abs(d[i * 4] - bg[0]) < 3;
  } else { // 손으로 찍은 사진: 잡음을 줄이고, 배경 대비 밝기 비율(그림자)과 색 차이를 따로 본다
    const ch = [0, 1, 2].map((c) => { const a = new Float32Array(size); for (let i = 0; i < size; i++) a[i] = d[i * 4 + c]; return blurN(a, 1, w, h); }), lum = new Float32Array(size), tint = new Float32Array(size), tol = clamp(bd.sigma * 2.2, 6, 16);
    for (let i = 0; i < size; i++) {
      const b = bd.at(i % w, (i / w) | 0), L = (b[0] + b[1] + b[2]) / 3 || 1, l = (ch[0][i] + ch[1][i] + ch[2][i]) / 3, r = l / L;
      lum[i] = l - L; tint[i] = Math.max(Math.abs(ch[0][i] - b[0] * r), Math.abs(ch[1][i] - b[1] * r), Math.abs(ch[2][i] - b[2] * r)) / Math.max(.6, Math.min(1, r));
    }
    isBg = (i) => tint[i] < tol && lum[i] > -tol * 1.7 && lum[i] < tol * 2.2;
    // 그림자·조명 얼룩처럼 부드럽게 변하는 곳은 이웃과의 차이가 작을 때만 따라간다
    const even = blurN(lum, 2, w, h); if (follow) step = (i, j) => tint[j] < tol && Math.abs(lum[j]) < 75 && Math.abs(even[j] - even[i]) < follow;
    near = (i) => tint[i] < tol * .6 && Math.abs(lum[i]) < tol;
  }
  const push = (i, from) => { if (!out[i] && (isBg(i) || (step && from >= 0 && step(from, i)))) { out[i] = 1; st[top++] = i; } };
  for (let x = 0; x < w; x++) { push(x, -1); push((h - 1) * w + x, -1); } for (let y = 0; y < h; y++) { push(y * w, -1); push(y * w + w - 1, -1); }
  while (top) { const i = st[--top], x = i % w; if (x) push(i - 1, i); if (x < w - 1) push(i + 1, i); if (i >= w) push(i - w, i); if (i < size - w) push(i + w, i); }
  // 손잡이 안쪽처럼 막힌 배경
  const seen = new Uint8Array(size);
  for (let s = 0; s < size; s++) {
    if (out[s] || seen[s] || !isBg(s)) continue;
    const comp = [s]; seen[s] = 1; let flat = 0;
    for (let k = 0; k < comp.length; k++) { const i = comp[k]; if (near(i)) flat++; for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < size && !out[j] && !seen[j] && isBg(j)) { seen[j] = 1; comp.push(j); } }
    if (comp.length > size * .004 && flat > comp.length * .9) for (const i of comp) out[i] = 1;
  }
  if (!bd.studio) { const a = blurN(Float32Array.from(out), 2, w, h); for (let i = 0; i < size; i++) out[i] = a[i] > .5 ? 1 : 0; } // 거친 가장자리 다듬기
  return { out, studio: bd.studio };
}
// 가장 큰 덩어리만 남긴다
function largest(bg, w, h) {
  const id = new Int32Array(w * h), q = new Int32Array(w * h); let best = 0, bn = 0, n = 0;
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || id[s]) continue; n++; let len = 1; q[0] = s; id[s] = n;
    for (let k = 0; k < len; k++) { const i = q[k], x = i % w; if (x && !bg[i - 1] && !id[i - 1]) { id[i - 1] = n; q[len++] = i - 1; } if (x < w - 1 && !bg[i + 1] && !id[i + 1]) { id[i + 1] = n; q[len++] = i + 1; } if (i >= w && !bg[i - w] && !id[i - w]) { id[i - w] = n; q[len++] = i - w; } if (i < w * (h - 1) && !bg[i + w] && !id[i + w]) { id[i + w] = n; q[len++] = i + w; } }
    if (len > bn) { bn = len; best = n; }
  }
  const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = id[i] === best ? 1 : 0;
  return { m, n: bn };
}

// ── 사진 → 앞뒤 그림 + 실루엣 ─────────────────────────────
function cutout(img, { type, outline }) {
  const W = 720, HH = Math.round(W * img.height / img.width), sg = ctx(W, HH); let m, n;
  if (outline?.length > 2) { // 손으로 그린 외곽선
    sg.beginPath(); outline.forEach(([x, y], i) => sg[i ? 'lineTo' : 'moveTo'](x * W, y * HH)); sg.closePath(); sg.fill();
    const a = sg.getImageData(0, 0, W, HH).data; m = new Uint8Array(W * HH); n = 0; for (let i = 0; i < m.length; i++) n += m[i] = a[i * 4 + 3] > 127 ? 1 : 0;
    if (n < W * HH * .005) return null;
  } else {
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, W, HH); sg.drawImage(img, 0, 0, W, HH); // 투명 배경 PNG 는 흰 배경으로
    const d = sg.getImageData(0, 0, W, HH).data, pick = (follow) => {
      const bg = background(d, W, HH, follow); if (!bg) return null;
      const q = largest(bg.out, W, HH); if (q.n < W * HH * .03 || q.n > W * HH * .85) return null;
      if (!bg.studio) { // 배경을 잘못 짚었으면(얼룩이 많이 남거나 덩어리가 사진 끝에 길게 닿음) 억지로 오리지 않는다
        let rest = 0, rim = 0; for (let i = 0; i < q.m.length; i++) if (!bg.out[i]) rest++; for (let x = 0; x < W; x++) rim += q.m[x] + q.m[(HH - 1) * W + x]; for (let y = 0; y < HH; y++) rim += q.m[y * W] + q.m[y * W + W - 1];
        if (rest > q.n * 1.12 || rim > (W + HH) * .5) return null;
      }
      return q;
    }, hit = pick(2.4) || pick(1.2) || pick(0); // 옷과 배경이 비슷해 그림자 따라가기가 새면 더 엄격하게 다시
    if (!hit) return null; ({ m, n } = hit);
  }
  if (type === 'bag') { // 몸통 아래로 늘어진 끈 정리
    const run = new Array(HH).fill(0); for (let i = 0; i < m.length; i++) run[(i / W) | 0] += m[i]; const mx = Math.max(...run); let y = HH - 1; while (run[y] < mx * .35) y--; m.fill(0, (y + 1) * W);
  }
  let x0 = W, x1 = 0, y0 = HH, y1 = 0; for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh) * 1.06, ox = (x0 + x1) / 2 - side / 2, oy = (y0 + y1) / 2 - side / 2, k = N / side;
  // 상품에 맞춰 원본 해상도로 다시 자르기
  const f = img.width / W, fg = ctx(N, N); fg.fillStyle = '#fff'; fg.fillRect(0, 0, N, N); fg.drawImage(img, ox * f, oy * f, side * f, side * f, 0, 0, N, N);
  const mg = ctx(W, HH), mi = mg.createImageData(W, HH); for (let i = 0; i < m.length; i++) mi.data[i * 4 + 3] = m[i] * 255; mg.putImageData(mi, 0, 0);
  const cg = ctx(N, N); cg.drawImage(mg.canvas, ox, oy, side, side, 0, 0, N, N); const md = cg.getImageData(0, 0, N, N).data;
  const inD = distance((i) => md[i * 4 + 3] > 127), outD = distance((i) => md[i * 4 + 3] <= 127); let sdf = new Float32Array(N * N);
  for (let i = 0; i < sdf.length; i++) sdf[i] = inD[i] - outD[i]; if (type === 'bag') sdf = blur(sdf, 2); for (let i = 0; i < sdf.length; i++) sdf[i] -= 1; // 흰 테두리가 남지 않게 1px 안쪽
  const d = fg.getImageData(0, 0, N, N).data;
  // 테두리 색을 바깥으로 번지게 해서 배경색 선을 없앤다
  const order = new Int32Array(N * N), own = new Int32Array(N * N).fill(-1); let on = 0; for (let i = 0; i < own.length; i++) if (sdf[i] > 2) { own[i] = i; order[on++] = i; }
  for (let q = 0; q < on; q++) {
    const i = order[q], x = i % N, o = own[i];
    if (x && own[i - 1] < 0) { own[i - 1] = o; order[on++] = i - 1; } if (x < N - 1 && own[i + 1] < 0) { own[i + 1] = o; order[on++] = i + 1; } if (i >= N && own[i - N] < 0) { own[i - N] = o; order[on++] = i - N; } if (i < N * (N - 1) && own[i + N] < 0) { own[i + N] = o; order[on++] = i + N; }
    if (o !== i) { d[i * 4] = d[o * 4]; d[i * 4 + 1] = d[o * 4 + 1]; d[i * 4 + 2] = d[o * 4 + 2]; }
  }
  // 대표 색
  const ch = [[], [], []]; for (let i = 0; i < sdf.length; i += 13) if (sdf[i] > 6) for (let c = 0; c < 3; c++) ch[c].push(d[i * 4 + c]);
  if (!ch[0].length) return null;
  const med = ch.map((a) => a.sort((x, y) => x - y)[a.length >> 1]);
  // 뒷면: 무늬 원단이면 그대로, 아니면 가슴 자수·로고만 지움
  const diff = (i) => { const r = d[i * 4] - med[0], g = d[i * 4 + 1] - med[1], b = d[i * 4 + 2] - med[2], l = (r + g + b) / 3, u = r - l, v = g - l, w = b - l; return Math.sqrt(u * u + v * v + w * w) + Math.max(0, l - 26) * .8; };
  let odd = 0, all = 0; for (let i = 0; i < sdf.length; i += 13) if (sdf[i] > 6) { all++; if (diff(i) > 16) odd++; }
  const patterned = odd / all > .28; let back = null;
  if (!patterned) { back = d.slice(); const hit = new Uint8Array(N * N); for (let i = 0; i < hit.length; i++) if (diff(i) > 15) { const x = i % N, y = (i / N) | 0; for (let yy = Math.max(0, y - 2); yy <= Math.min(N - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(N - 1, x + 2); xx++) hit[yy * N + xx] = 1; } for (let i = 0; i < hit.length; i++) if (hit[i]) for (let c = 0; c < 3; c++) back[i * 4 + c] = med[c] + ((i * 7919) % 9) - 4; }
  return { px: d, backPx: back, sdf, patterned, med, box: { x0: (x0 - ox) * k, x1: (x1 - ox) * k, y0: (y0 - oy) * k, y1: (y1 - oy) * k } };
}

const REAL_H = { tee: .7, sweat: .67, shirt: .7, jacket: .66, hoodie: .86, pants: 1.02, bag: .6, cap: .21 };
// 입히기에 필요한 치수
function measure(c, { type, style, name }) {
  const { sdf, box } = c, bh = box.y1 - box.y0, bw = box.x1 - box.x0, cx = (box.x0 + box.x1) / 2, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N && sdf[(y | 0) * N + (x | 0)] > 0;
  if (type === 'top') {
    const extent = (y) => { let a = N, b = 0; for (let x = 0; x < N; x++) if (inside(x, y)) { a = Math.min(a, x); b = x; } return Math.max(0, b - a); };
    const long = extent(box.y0 + bh * .72) > bw * .84;
    if ((!style || style === 'tee') && long) style = /shirt|셔츠/i.test(name) && !/sweat|t-shirt|티셔츠/i.test(name) ? 'shirt' : 'sweat';
    style ||= 'tee';
    // 몸판 폭: 소매와 떨어진 아래쪽에서 잰다
    const halves = new Float32Array(N), runs = (y, dir) => { let r = 0; while (inside(cx + dir * (r + 1), y)) r++; return r; };
    for (let y = 0; y < N; y++) halves[y] = (runs(y, 1) + runs(y, -1)) / 2;
    const hs = []; for (let y = box.y0 + bh * .55; y < box.y0 + bh * .9; y += 4) { const v = halves[y | 0]; if (v > bw * .12) hs.push(v); } hs.sort((a, b) => a - b);
    const half = hs[(hs.length * .2) | 0] || bw * .3;
    let top = box.y0; if (style === 'hoodie') { top += bh * .12; while (top < box.y0 + bh * .45 && extent(top) < bw * .5) top++; top -= bh * .03; }
    // 밑단: 열마다 잰 천의 끝. 가운데만 재면 지퍼 손잡이가 밑단으로 잡힌다
    const bottom = new Float32Array(N); for (let x = 0; x < N; x++) { let y = Math.min(N - 1, box.y1 + 1 | 0); while (y > box.y0 && !inside(x, y)) y--; bottom[x] = y; }
    const hem = [...bottom.slice(Math.max(0, cx - half * .8), cx + half * .8)].sort((a, b) => a - b).at(-1 - Math.floor(half * .5)) ?? box.y1;
    // 소매 축: 어깨 → 소매 끝
    const sh = [cx + half * .98, top + bh * (style === 'hoodie' ? .09 : .13)], far = [];
    for (let y = box.y0 | 0; y < box.y1; y += 2) for (let x = (cx + half * 1.02) | 0; x < N; x += 2) if (inside(x, y)) far.push([Math.hypot(x - sh[0], y - sh[1]), x, y]);
    far.sort((a, b) => b[0] - a[0]); if (!far.length) far.push([1, sh[0], sh[1] + bh * .3]); // 소매가 안 보이는 옷(민소매 등)
    const tip = far.slice(0, Math.max(4, far.length * .05 | 0)), end = [1, 2].map((q) => tip.reduce((s, t) => s + t[q], 0) / tip.length);
    const ax = [end[0] - sh[0], end[1] - sh[1]], L = Math.hypot(...ax) || 1, nrm = [ax[1] / L, -ax[0] / L], lens = [[], []];
    for (let i = 0; i <= 40; i++) for (const q of [0, 1]) { const ox = sh[0] + ax[0] * i / 40, oy = sh[1] + ax[1] * i / 40, sg = q ? -1 : 1; let r = 0; while (r < N * .3 && inside(ox + nrm[0] * sg * r, oy + nrm[1] * sg * r)) r++; lens[q].push(r); }
    c.arm = { sh, ax, nrm, lens, mid: lens.map((l) => [...l].sort((a, b) => a - b)[20]) };
    c.body = { cx, half, top: top + bh * .05, hem: hem - 3, halves, bottom };
  } else if (type === 'pants') {
    const a = new Float32Array(N), b = new Float32Array(N);
    for (let y = 0; y < N; y++) { let u = cx | 0; while (u < N && !inside(u, y)) u++; let v = u; while (v < N - 1 && inside(v + 1, y)) v++; a[y] = u - cx; b[y] = v - cx; }
    c.legs = { cx, top: box.y0 + 2, hem: box.y1 - 4, a, b };
  }
  c.style = style; c.size = (REAL_H[type === 'top' ? style : type] || .7) * N / bh;
}
// 부풀린 앞·뒤 메쉬. 뒤판은 앞판을 뒤집어 만든다
function geometry(c, type) {
  const px = c.size / N, bag = type === 'bag', T = bag ? .03 : type === 'pants' ? .04 : .046, R = bag ? .028 : .085, H = new Float32Array(N * N);
  for (let i = 0; i < H.length; i++) if (c.sdf[i] > 0) { const t = 1 - Math.min(1, c.sdf[i] * px / R); H[i] = T * Math.sqrt(1 - t * t); }
  const g = meshFrom(H, c.sdf, c.size, bag ? 300 : 84, true).translate(0, -c.size / 2 + c.box.y0 * px, 0), A = g.attributes, index = new Uint32Array(g.index.array), flip = index.slice(), z = A.position.array.slice(), n = A.normal.array.slice();
  for (let i = 2; i < z.length; i += 3) { z[i] *= -.75; n[i] *= -1; } for (let i = 0; i < flip.length; i += 3) { const t = flip[i + 1]; flip[i + 1] = flip[i + 2]; flip[i + 2] = t; }
  return [{ position: A.position.array, normal: A.normal.array, uv: A.uv.array, index }, { position: z, normal: n, uv: A.uv.array.slice(), index: flip }];
}

// ── 결과 캐시 (IndexedDB) ─────────────────────────────
let dbp;
const db = () => (dbp ||= new Promise((res, rej) => { const q = indexedDB.open('nova-cutouts', 1); q.onupgradeneeded = () => q.result.createObjectStore('c'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onblocked = rej; }));
const tx = async (mode, f) => { const s = (await db()).transaction('c', mode).objectStore('c'); return new Promise((res, rej) => { const q = f(s); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; };
const toBlob = (px) => { const g = ctx(N, N); g.putImageData(new ImageData(px, N, N), 0, 0); const c = g.canvas; return c.convertToBlob ? c.convertToBlob({ type: 'image/webp', quality: .95 }) : new Promise((r) => c.toBlob(r, 'image/webp', .95)); };
const fromBlob = async (b) => { const im = await createImageBitmap(b), g = ctx(N, N); g.drawImage(im, 0, 0); im.close(); return g.getImageData(0, 0, N, N).data; };

/** job: { src(절대 주소), type, style, name, outline }. 배경을 뗄 수 없으면 null */
export async function analyze(job) {
  const key = hash(JSON.stringify([VERSION, job.src, job.type, job.style || '', job.name || '', job.outline || 0]));
  if (!job.src.startsWith('blob:')) try {
    const hit = await tx('readonly', (s) => s.get(key));
    if (hit) { if (hit.none) return null; const [px, backPx] = await Promise.all([fromBlob(hit.front), hit.back ? fromBlob(hit.back) : null]), sdf = new Float32Array(N * N); for (let i = 0; i < sdf.length; i++) sdf[i] = hit.sdf[i] / 32; return { ...hit.meta, px, backPx, sdf, cached: true }; }
  } catch { /* 캐시를 못 쓰면 그냥 계산 */ }
  const r = await fetch(job.src); if (!r.ok) throw new Error('사진을 불러오지 못했어요');
  const img = await createImageBitmap(await r.blob()), c = cutout(img, job); img.close();
  if (c) { measure(c, job); if (job.type !== 'cap') c.geos = geometry(c, job.type); }
  return c;
}
/** 화면에 먼저 보여 준 뒤 저장한다 */
export async function remember(job, c) {
  if (job.src.startsWith('blob:')) return; // 임시 주소는 다시 쓰이지 않음
  try {
    const key = hash(JSON.stringify([VERSION, job.src, job.type, job.style || '', job.name || '', job.outline || 0]));
    let rec = { none: true };
    if (c) { const { px, backPx, sdf, ...meta } = c, q = new Int16Array(sdf.length); for (let i = 0; i < q.length; i++) q[i] = clamp(sdf[i] * 32, -32767, 32767); rec = { front: await toBlob(px), back: backPx && await toBlob(backPx), sdf: q, meta }; }
    if (await tx('readonly', (s) => s.count()) > 150) await tx('readwrite', (s) => s.clear());
    await tx('readwrite', (s) => s.put(rec, key));
  } catch { /* 저장 공간 부족 등: 다음에 다시 계산 */ }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data: { id, job } }) => {
    try {
      const c = await analyze(job); let keep = null;
      if (!c) keep = { c: null }; else if (!c.cached) keep = { c: { ...c, px: c.px.slice(), backPx: c.backPx?.slice() ?? null, sdf: c.sdf.slice(), geos: c.geos?.map((g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.slice()]))) } };
      const move = c ? [c.px.buffer, c.sdf.buffer, ...(c.backPx ? [c.backPx.buffer] : []), ...(c.geos || []).flatMap((g) => Object.values(g).map((v) => v.buffer))] : [];
      self.postMessage({ id, ok: true, c }, move);
      if (keep) { await new Promise((r) => setTimeout(r, 1500)); await remember(job, keep.c); } // 다른 사진 분석을 먼저 끝낸 뒤 저장
    } catch (e) { self.postMessage({ id, ok: false, error: e.message }); }
  };
}
