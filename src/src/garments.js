// ── 2D 패턴(실루엣·봉제선·주름)에서 입체 의류를 만드는 모듈 ─────────────────
// 옷마다 (1) 실루엣 조각 → 부풀린 높이맵 → 메쉬 + 노멀맵, (2) 색상·음영·프린트 텍스처를 만든다.
// 높이맵과 메쉬는 스타일별로 한 번만 만들고, 색상 텍스처만 상품별로 만든다.
import * as THREE from 'three';
import { fbm } from './geomUtil.js';
import { N, distance, blur, meshFrom } from './cutout.worker.js';
import { fabric } from './materials.js';

const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
const P = (s) => new Path2D(s);
const mirror = (s) => s.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, x, y) => `${(1 - x).toFixed(4)} ${y}`);

const SLEEVE = 'M .285 .175 C .2 .2 .165 .34 .14 .5 C .12 .62 .105 .72 .1 .795 C .125 .81 .165 .815 .187 .81 C .2 .7 .235 .52 .3 .38 Z';
const BODY = (hem, w = 0) => `M .41 .135 C .45 .16 .55 .16 .59 .135 L .735 .18 C ${.748 + w} .3 ${.742 + w} .5 ${.745 + w} ${hem - .01} C .62 ${hem + .006} .38 ${hem + .006} ${.255 - w} ${hem - .01} C ${.258 - w} .5 ${.252 - w} .3 .265 .18 Z`;
const HOOD = 'M .345 .19 C .3 .09 .38 .035 .5 .035 C .62 .035 .7 .09 .655 .19 C .61 .245 .55 .262 .5 .27 C .45 .262 .39 .245 .345 .19 Z';
const HOOD_IN = 'M .41 .15 C .405 .085 .45 .07 .5 .07 C .55 .07 .595 .085 .59 .15 C .57 .2 .53 .225 .5 .24 C .47 .225 .43 .2 .41 .15 Z';

const line = (g, s, w, v) => { g.lineWidth = w; g.strokeStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.stroke(P(s)); };
const seam = (g, s) => { line(g, s, 0.005, -0.55); g.save(); g.setLineDash([0.006, 0.004]); g.translate(0, 0.008); line(g, s, 0.002, -0.4); g.restore(); };
const rib = (g, x0, x1, y0, y1, step = 0.0085) => { for (let x = x0; x < x1; x += step) line(g, `M ${x} ${y0} L ${x} ${y1}`, 0.0035, -0.4); };

// size: 캔버스 한 변의 실제 크기(m). layers: [경로, 두께(m), 가장자리 반경(m), 기준 높이(m)]
const STYLES = {
  tee: {
    size: 1.0, fold: 0.011,
    layers: [['M .275 .18 C .2 .21 .13 .31 .095 .395 L .215 .458 C .25 .4 .275 .35 .29 .32 Z', .018, .04, 0], [BODY(.8), .026, .06, .004]],
    detail(g, front) {
      seam(g, 'M .13 .365 L .235 .42'); seam(g, 'M .87 .365 L .765 .42'); seam(g, 'M .256 .772 C .4 .785 .6 .785 .744 .772');
      line(g, 'M .272 .19 C .285 .25 .29 .3 .285 .345', .006, -.5); line(g, 'M .728 .19 C .715 .25 .71 .3 .715 .345', .006, -.5);
      if (front) { line(g, 'M .405 .138 C .43 .235 .57 .235 .595 .138', .024, .45); line(g, 'M .395 .14 C .42 .255 .58 .255 .605 .14', .004, -.7); }
    },
    dark: (front) => front && 'M .418 .12 C .445 .208 .555 .208 .582 .12 Z',
  },
  hoodie: {
    size: 1.0, fold: 0.017,
    layers: [[SLEEVE, .034, .05, -.004], [BODY(.8, .012), .05, .1, .004], [HOOD, .05, .06, .03]],
    detail(g, front) {
      rib(g, .235, .77, .748, .81); line(g, 'M .235 .745 C .4 .757 .6 .757 .765 .745', .007, -.6);
      for (const s of [0, 1]) { g.save(); if (s) { g.translate(1, 0); g.scale(-1, 1); } for (let i = 0; i < 12; i++) line(g, `M ${.102 + i * .0075} .75 L ${.098 + i * .0075} .82`, .003, -.4); line(g, 'M .104 .745 L .197 .752', .006, -.6); line(g, 'M .275 .19 C .3 .25 .31 .32 .305 .39', .007, -.5); g.restore(); }
      if (front) {
        line(g, 'M .385 .555 L .615 .555 L .675 .66 L .675 .742 L .325 .742 L .325 .66 Z', .006, -.75);
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fill(P('M .385 .555 L .615 .555 L .675 .66 L .675 .742 L .325 .742 L .325 .66 Z'));
        line(g, 'M .397 .565 L .34 .664', .003, -.5); line(g, 'M .603 .565 L .66 .664', .003, -.5);
        for (const x of [.455, .545]) { line(g, `M ${x} .232 C ${x - .012} .3 ${x + .008} .35 ${x} .425`, .009, .9); line(g, `M ${x} .405 L ${x} .428`, .013, .9); }
        line(g, HOOD_IN, .016, .4);
      } else line(g, 'M .5 .04 L .5 .26', .005, -.5);
    },
    dark: (front) => front && HOOD_IN,
  },
  jacket: {
    size: 1.0, fold: 0.012,
    layers: [[SLEEVE, .03, .045, -.004], [BODY(.77, .015), .044, .09, .004], ['M .4 .1 C .45 .12 .55 .12 .6 .1 L .645 .2 L .5 .235 L .355 .2 Z', .022, .02, .036]],
    detail(g, front) {
      seam(g, 'M .24 .715 C .4 .727 .6 .727 .76 .715');
      for (const s of [0, 1]) { g.save(); if (s) { g.translate(1, 0); g.scale(-1, 1); } seam(g, 'M .108 .742 L .195 .75'); line(g, 'M .275 .19 C .3 .25 .31 .32 .305 .39', .007, -.6); seam(g, 'M .265 .3 L .48 .3'); g.restore(); }
      if (front) {
        line(g, 'M .478 .2 L .478 .77', .004, -.6); line(g, 'M .522 .2 L .522 .77', .005, -.8);
        for (const x of [.31, .56]) {
          const q = `M ${x} .33 L ${x + .13} .33 L ${x + .13} .455 L ${x + .065} .48 L ${x} .455 Z`, f = `M ${x - .004} .325 L ${x + .134} .325 L ${x + .134} .358 L ${x + .065} .378 L ${x - .004} .358 Z`;
          g.fillStyle = 'rgba(255,255,255,.22)'; g.fill(P(q)); line(g, q, .004, -.65); g.fill(P(f)); line(g, f, .004, -.65);
        }
        line(g, 'M .4 .1 L .44 .255 L .5 .2 L .56 .255 L .6 .1', .006, -.8);
      } else seam(g, 'M .5 .3 L .5 .715');
    },
    dark: (front) => front && 'M .435 .09 C .46 .13 .54 .13 .565 .09 L .5 .2 Z',
    trim(g, front) { if (!front) return; g.fillStyle = '#b9a988'; for (let y = .26; y < .74; y += .093) { g.beginPath(); g.arc(.5, y, .0085, 0, 7); g.fill(); } for (const x of [.375, .625]) { g.beginPath(); g.arc(x, .363, .006, 0, 7); g.fill(); } },
  },
  pants: {
    size: 1.15, fold: 0.015,
    layers: [['M .335 .07 L .51 .07 L .508 .36 C .5 .55 .492 .75 .485 .955 L .3 .955 C .285 .7 .285 .4 .312 .2 Z', .048, .085, 0]],
    detail(g, front) {
      line(g, 'M .32 .118 L .68 .118', .006, -.7); seam(g, 'M .3 .93 L .486 .93'); seam(g, 'M .7 .93 L .514 .93');
      line(g, front ? 'M .5 .118 L .5 .36' : 'M .5 .07 L .5 .36', .006, -.7);
      if (front) line(g, 'M .5 .12 L .535 .12 C .54 .2 .53 .25 .502 .27', .003, -.5);
      for (const x of [.36, .43, .57, .64]) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - .007, .066, .014, .058); line(g, `M ${x - .008} .066 L ${x - .008} .124`, .003, -.5); line(g, `M ${x + .008} .066 L ${x + .008} .124`, .003, -.5); }
      for (const s of [0, 1]) {
        g.save(); if (s) { g.translate(1, 0); g.scale(-1, 1); }
        seam(g, front ? 'M .345 .12 C .355 .18 .33 .215 .306 .225' : 'M .35 .19 L .455 .19 L .455 .29 L .402 .315 L .35 .29 Z');
        const q = 'M .293 .455 L .405 .455 L .405 .6 L .291 .6 Z', f = 'M .29 .445 L .41 .445 L .41 .49 L .29 .49 Z';
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(P(q)); line(g, q, .005, -.7); g.fill(P(f)); line(g, f, .005, -.7); line(g, 'M .348 .49 L .348 .6', .004, -.45);
        line(g, 'M .3 .4 C .36 .41 .44 .405 .5 .395', .004, -.3); g.restore();
      }
    },
    dark: () => null,
  },
};

function raster(draw) { const c = mk(), g = c.getContext('2d', { willReadFrequently: true }); g.scale(N, N); g.lineCap = 'round'; g.lineJoin = 'round'; draw(g); return { c, d: g.getImageData(0, 0, N, N).data }; }

function buildSide(st, front) {
  const px = st.size / N;
  const H = new Float32Array(N * N).fill(-1);
  for (const [path, T, R, base] of st.layers) {
    const both = raster((g) => { g.fill(P(path)); g.fill(P(mirror(path))); }).d;
    const d = distance((i) => both[i * 4 + 3] > 127);
    for (let i = 0; i < H.length; i++) if (d[i] > 0) { const t = 1 - Math.min(1, d[i] * px / R); H[i] = Math.max(H[i], base + T * Math.sqrt(1 - t * t)); }
  }
  const inD = distance((i) => H[i] > -1), outD = distance((i) => H[i] <= -1);
  const sdf = new Float32Array(N * N);
  for (let i = 0; i < sdf.length; i++) { sdf[i] = inD[i] - outD[i]; if (H[i] <= -1) H[i] = 0; }
  // 중력 방향으로 늘어진 주름: 위쪽은 대각선, 아래로 갈수록 세로
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (sdf[i] <= 0) continue;
    const u = x / N, v = y / N, s = front ? 0 : 40, k = Math.min(1, sdf[i] * px / 0.03);
    const side = Math.abs(u - .5);
    const lean = Math.tanh((u - .5) * 7), f1 = fbm(u * 15 + s - lean * v * 4, v * 2.6, 2), f2 = fbm(u * 7 + lean * v * 7 + s, v * 9, 3);
    const ridge = (n) => 1 - Math.abs(n) * 2;
    H[i] += st.fold * k * (ridge(f1) * .34 * (.4 + v) + ridge(f2) * .22 * (.5 + side));
  }
  const det = raster((g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, 1, 1); st.detail(g, front); }).d;
  for (let i = 0; i < H.length; i++) H[i] += (det[i * 4] - 128) / 128 * 0.0035;
  const low = blur(blur(H, 7), 7), wide = blur(blur(H, 26), 26);
  // 노멀맵 (고주파만) + 원단 결
  const nc = mk(), ng = nc.getContext('2d'), nd = ng.createImageData(N, N), ac = mk(), ag = ac.getContext('2d'), ad = ag.createImageData(N, N);
  const at = (x, y) => { const i = Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x)); return H[i] - low[i]; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = i * 4, flip = front ? 1 : -1;
    const edge = Math.min(1, Math.max(0, sdf[i]) / 7);
    let nx = -(at(x + 1, y) - at(x - 1, y)) / (2 * px) * 1.1 * edge + (Math.random() - .5) * .16, ny = (at(x, y + 1) - at(x, y - 1)) / (2 * px) * 1.1 * edge + (Math.random() - .5) * .16;
    nx *= flip; const l = Math.hypot(nx, ny, 1);
    nd.data[j] = (nx / l * .5 + .5) * 255; nd.data[j + 1] = (ny / l * .5 + .5) * 255; nd.data[j + 2] = (1 / l * .5 + .5) * 255; nd.data[j + 3] = 255;
    const ao = Math.min(1, Math.max(.35, .97 + (H[i] - low[i]) * 55 * edge + Math.min(0.06, (H[i] - wide[i]) * 9) + (Math.random() - .5) * .05 - (1 - edge) * .25));
    ad.data[j] = ad.data[j + 1] = ad.data[j + 2] = ao * 255; ad.data[j + 3] = 255;
  }
  ng.putImageData(nd, 0, 0); ag.putImageData(ad, 0, 0);
  const normalMap = new THREE.CanvasTexture(nc); normalMap.anisotropy = 8;
  const clipped = meshFrom(H, sdf, st.size, 54, front);
  clipped.translate(0, -st.size / 2 + 0.06 * st.size, 0); // 원점 = 행거 고리
  return { geo: clipped, normalMap, ao: ac };
}

const styleCache = {}, matCache = new Map();
function styleSides(key) { return styleCache[key] ||= [buildSide(STYLES[key], true), buildSide(STYLES[key], false)]; }

export const inkFor = (color) => { const c = new THREE.Color(color).getHSL({}, THREE.SRGBColorSpace); return c.l > .55 ? '#17171a' : '#f3efe6'; };
/** 상품 프린트(로고). 단위: 가로 폭 1 기준. 매장 옷과 아바타 옷이 같은 그림을 쓴다. */
export function drawPrint(g, p, w) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = p.ink || inkFor(p.color);
  if (p.style === 'tee') {
    g.font = `italic 900 ${w * .22}px "Helvetica Neue", Arial`; g.fillText('XFLOW', 0, 0);
    g.font = `600 ${w * .052}px "Helvetica Neue", Arial`; g.fillText('DEPARTMENT STORE — SEOUL', 0, w * .19);
    g.fillRect(-w * .46, w * .26, w * .92, w * .012);
  } else if (p.style === 'hoodie') { g.font = `900 ${w * .2}px "Helvetica Neue", Arial`; g.fillText('ORBIT', 0, 0); g.lineWidth = w * .014; g.strokeStyle = g.fillStyle; g.beginPath(); g.ellipse(0, 0, w * .48, w * .15, -.18, 0, 7); g.stroke(); }
}

function materialsFor(p, key) {
  const id = key + p.color;
  if (matCache.has(id)) return matCache.get(id);
  const st = STYLES[key];
  const mats = styleSides(key).map((side, k) => {
    const front = k === 0, c = mk(), g = c.getContext('2d');
    g.fillStyle = '#' + new THREE.Color(p.color).getHexString(); g.fillRect(0, 0, N, N);
    g.save(); g.scale(N, N);
    if (front && (p.style === 'tee' || p.style === 'hoodie')) { g.save(); g.scale(1 / N, 1 / N); g.translate(.5 * N, (p.style === 'tee' ? .38 : .47) * N); drawPrint(g, p, (p.style === 'tee' ? .3 : .25) * N); g.restore(); }
    const dk = st.dark(front); if (dk) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fill(P(dk)); }
    st.trim?.(g, front); g.restore();
    g.globalCompositeOperation = 'multiply'; g.drawImage(side.ao, 0, 0);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const m = fabric(0xffffff, { tint: p.color }); m.map = map; m.normalMap = side.normalMap; m.side = THREE.DoubleSide; m.userData.shared = true;
    return m;
  });
  matCache.set(id, mats); return mats;
}

// 걸려 있는 상의/하의 (원점 = 행거 고리 위치)
export function buildGarment(p) {
  const key = p.type === 'pants' ? 'pants' : STYLES[p.style] ? p.style : 'tee';
  const g = new THREE.Group(), mats = materialsFor(p, key);
  styleSides(key).forEach((s, i) => { const m = new THREE.Mesh(s.geo, mats[i]); m.castShadow = m.receiveShadow = true; g.add(m); });
  return g;
}
