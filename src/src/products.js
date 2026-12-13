import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fabric, plastic, metal, textTexture } from './materials.js';
import { buildGarment, inkFor } from './garments.js';
import { fbm, smoothNormals } from './geomUtil.js';
import { photoMesh, photoBeanie } from './photoGarment.js';

// ── 상품 데이터 (오리지널 브랜드 "XFLOW DEPT.") ─────────────────────────
// type: 아바타에 어떻게 입혀지는지 (top / pants / cap / shoes / bag)
export const PRODUCTS = [
  { id: 'hd-blk', name: 'Orbit 헤비웨이트 후디', color: 0x1b1b1d, colorName: 'Jet Black', type: 'top', style: 'hoodie', price: 139000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'hd-red', name: 'Orbit 헤비웨이트 후디', color: 0xb3241f, colorName: 'Ember Red', type: 'top', style: 'hoodie', price: 139000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'hd-gry', name: 'Orbit 헤비웨이트 후디', color: 0x8d8f93, colorName: 'Fog Grey', type: 'top', style: 'hoodie', price: 139000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'tee-ivr', name: 'Box 로고 티셔츠', color: 0xece6d8, colorName: 'Ivory', type: 'top', style: 'tee', price: 59000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'tee-cob', name: 'Box 로고 티셔츠', color: 0x2346a8, colorName: 'Cobalt', type: 'top', style: 'tee', price: 59000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'jk-olv', name: 'Nightshift 워크 재킷', color: 0x4f5a3a, colorName: 'Olive', type: 'top', style: 'jacket', price: 229000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'jk-blk', name: 'Nightshift 워크 재킷', color: 0x222326, colorName: 'Black', type: 'top', style: 'jacket', price: 229000, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'pt-khk', name: 'Utility 카고 팬츠', color: 0x9a8a68, colorName: 'Khaki', type: 'pants', price: 119000, sizes: ['28', '30', '32', '34'] },
  { id: 'pt-blk', name: 'Utility 카고 팬츠', color: 0x1e1f22, colorName: 'Black', type: 'pants', price: 119000, sizes: ['28', '30', '32', '34'] },
  { id: 'cp-blk', name: 'Six-Panel 캡', color: 0x151515, colorName: 'Black', type: 'cap', price: 49000, sizes: ['FREE'] },
  { id: 'cp-red', name: 'Six-Panel 캡', color: 0xa8201c, colorName: 'Red', type: 'cap', price: 49000, sizes: ['FREE'] },
  { id: 'cp-crm', name: 'Six-Panel 캡', color: 0xe3dac4, colorName: 'Cream', type: 'cap', price: 49000, sizes: ['FREE'] },
  { id: 'sn-wht', name: 'Runner 01 스니커즈', color: 0xf2f2f0, accent: 0xc8261e, colorName: 'White / Red', type: 'shoes', price: 189000, sizes: ['250', '260', '270', '280'] },
  { id: 'sn-blk', name: 'Runner 01 스니커즈', color: 0x1a1a1a, accent: 0xe8e8e8, colorName: 'Triple Black', type: 'shoes', price: 189000, sizes: ['250', '260', '270', '280'] },
  { id: 'sn-trl', name: 'Trail 02 스니커즈', color: 0x7b7f84, accent: 0xff7a1a, colorName: 'Grey / Orange', type: 'shoes', price: 209000, sizes: ['250', '260', '270', '280'] },
  { id: 'sn-crm', name: 'Trail 02 스니커즈', color: 0xd9cdb4, accent: 0x3a5a40, colorName: 'Sand / Forest', type: 'shoes', price: 209000, sizes: ['250', '260', '270', '280'] },
  { id: 'bg-blk', name: 'Transit 크로스백', color: 0x18181a, colorName: 'Black', type: 'bag', price: 89000, sizes: ['FREE'] },
  { id: 'bg-org', name: 'Transit 크로스백', color: 0xd9581c, colorName: 'Safety Orange', type: 'bag', price: 89000, sizes: ['FREE'] },
];

export const productById = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
export function registerProduct(p) { productById[p.id] = p; }

const shade = (c, k) => new THREE.Color(c).multiplyScalar(k);
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

const hangerWood = new THREE.MeshStandardMaterial({ color: 0xa9794d, roughness: 0.45 });
const steel = metal(0xc9c9c9, 0.25);
function hanger(p) {
  const g = new THREE.Group();
  const hook = mesh(new THREE.TorusGeometry(0.026, 0.0028, 8, 20, Math.PI * 1.25), steel); hook.position.y = 0.0; hook.rotation.z = -0.35; g.add(hook);
  const stem = mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.07, 8), steel); stem.position.y = -0.06; g.add(stem);
  if (p.type === 'pants') {
    const bar = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 10), steel); bar.rotation.z = Math.PI / 2; bar.position.y = -0.09; g.add(bar);
    for (const s of [-1, 1]) { const c = mesh(new RoundedBoxGeometry(0.03, 0.06, 0.028, 2, 0.006), hangerWood); c.position.set(s * 0.15, -0.1, 0); g.add(c); }
  } else {
    const curve = new THREE.CatmullRomCurve3([[-.21, -.165, 0], [-.13, -.125, .004], [0, -.09, 0], [.13, -.125, .004], [.21, -.165, 0]].map((v) => new THREE.Vector3(...v)));
    const arm = mesh(new THREE.TubeGeometry(curve, 24, 0.011, 10), hangerWood); arm.scale.z = 0.8; if (p.photo && p.style === 'hoodie') arm.position.y = -.1; g.add(arm);
  }
  return g;
}
function buildHanging(p) {
  const g = new THREE.Group(), cloth = p.photo ? photoMesh(p) : buildGarment(p);
  cloth.position.y = p.photo ? (p.type === 'pants' ? -.09 : p.style === 'hoodie' ? .0 : -.1) : p.type === 'pants' ? -0.085 : p.style === 'hoodie' ? -0.03 : -0.045;
  g.add(hanger(p), cloth); return g;
}

// 접어 쌓은 옷
const foldCache = new Map();
export function buildFolded(p, n = 4) {
  const key = p.id + n; if (foldCache.has(key)) return foldCache.get(key).clone();
  const g = new THREE.Group(), cloth = fabric(p.photo ? 0xffffff : p.color, { tint: p.color }); if (p.photo) cloth.map = p.photo.swatch;
  for (let i = 0; i < n; i++) {
    const geo = new RoundedBoxGeometry(0.3, 0.034, 0.36, 3, 0.0165), P = geo.attributes.position;
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k); P.setY(k, P.getY(k) * (1 + fbm(x * 9 + i * 7, z * 9, 2) * .35) + fbm(x * 5 + i * 3, z * 5 + 2, 2) * .004); }
    geo.computeVertexNormals();
    const m = mesh(geo, cloth); m.position.set(Math.sin(i * 9) * .006, 0.018 + i * 0.034, Math.cos(i * 7) * .006); m.rotation.y = Math.sin(i * 5) * 0.035; g.add(m);
  }
  const tag = mesh(new THREE.BoxGeometry(0.035, 0.0015, 0.055), plastic(0xf4f0e6, 0.8)); tag.position.set(0.11, 0.018 + n * 0.034, 0.13); tag.rotation.y = .2; g.add(tag);
  foldCache.set(key, bake(g)); return foldCache.get(key).clone();
}

// 매개변수 곡면 메쉬. f(u,v) → [x,y,z]
function surface(f, nu, nv, mat) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  smoothNormals(g); return mesh(g, mat);
}
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const hex = (c) => '#' + new THREE.Color(c).getHexString();

// 캡 (원점 = 밑단 중앙, 챙이 +z). 실제 크기: 폭 약 18cm
export const isBeanie = (p) => !!p.photo && /beanie|비니/i.test(p.name);
export function buildCap(p) {
  if (isBeanie(p)) return photoBeanie(p);
  const g = new THREE.Group();
  const map = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = hex(p.color); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.05)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    for (let i = 0; i < 6; i++) { const x = (i + .5) / 6 * w; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 1.5, 0, 3, h); c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 9) { c.fillRect(x - 9, y, 2, 5); c.fillRect(x + 8, y, 2, 5); } c.beginPath(); c.arc(i / 6 * w, h * .66, 5, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, h * .07, w, 3);
    c.translate(w * .25, h * .36); c.scale(-1, 1.25); c.fillStyle = inkFor(p.color); c.font = 'italic 900 84px "Helvetica Neue", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, 0);
  });
  const mat = fabric(0xffffff, { tint: p.color }); mat.map = map; mat.side = THREE.DoubleSide;
  // u: 둘레(앞 = .25), v: 정수리 → 밑단
  g.add(surface((u, v) => {
    const a = -u * Math.PI * 2 + Math.PI, t = v * Math.PI / 2, r = Math.sin(t) ** .78, f = Math.max(0, Math.cos(a - Math.PI / 2));
    const panel = 1 - .012 * Math.cos(u * Math.PI * 12 + Math.PI) ** 8;
    return [Math.cos(a) * r * .09 * panel, Math.cos(t) ** .72 * .115 + f * Math.sin(v * Math.PI) * .012, Math.sin(a) * r * .103 * panel];
  }, 60, 18, mat));
  const brimMat = fabric(p.color); brimMat.side = THREE.DoubleSide;
  for (const [dy, w] of [[0, 1], [-.0035, .99]]) g.add(surface((u, v) => {
    const a = (u - .5) * 2.5, x = Math.sin(a) * .089, z = Math.cos(a) * .101, out = v * .07 * w * Math.max(0, Math.cos(a / 1.25 * Math.PI / 2)) ** .45;
    const X = x * (1 + v * .04), Z = z + out; return [X, .006 + dy - (X / .09) ** 2 * .02 * v - v * .006, Z];
  }, 40, 8, brimMat));
  const btn = mesh(new THREE.SphereGeometry(0.007, 12, 8), brimMat); btn.scale.y = .6; btn.position.y = 0.116; g.add(btn);
  return g;
}

// 한 짝 스니커즈 (원점 = 바닥 중앙, 앞코 +z). 길이 약 28.5cm
export function buildShoe(p) {
  const g = new THREE.Group(), L = .285;
  const end = (t) => { const q = t < .13 ? (.13 - t) / .13 : t > .76 ? (t - .76) / .24 : 0; return Math.max(.02, 1 - q ** 2.4) ** .5; }; // 뒤꿈치·앞코를 둥글게
  const half = (t) => .5 * (.07 + .031 * Math.exp(-(((t - .7) / .2) ** 2)) + .004 * Math.exp(-(((t - .1) / .12) ** 2))) * end(Math.min(1, Math.max(0, t)));
  const bend = (t) => .007 * Math.sin((t - .15) * 3.2);
  const top = (t) => (t < .34 ? .112 - .016 * Math.sin(t / .34 * Math.PI) + (t < .1 ? (.1 - t) * .12 : 0) : t < .78 ? .112 - .054 * ((t - .34) / .44) ** 1.1 : .058 - .026 * ((t - .78) / .22) ** 2);
  const acc = p.accent ?? 0xffffff, solid = p.color;
  const map = canvasTex(1024, 1024, (c, w, h) => { // x: 뒤꿈치→앞코, y: 바깥 밑 → 발등 → 안쪽 밑
    c.fillStyle = hex(solid); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.13)'; for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 4; x < w; x += 8) c.fillRect(x, y, 3, 3); // 메쉬 원단
    for (const s of [0, 1]) {
      c.save(); if (s) { c.translate(0, h); c.scale(1, -1); }
      const suede = hex(shade(solid, .82)); c.fillStyle = suede;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * .3); c.bezierCurveTo(w * .86, h * .3, w * .82, h * .12, w * .62, h * .1); c.bezierCurveTo(w * .4, h * .09, w * .33, h * .22, w * .2, h * .26); c.lineTo(0, h * .3); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 3; c.stroke();
      c.strokeStyle = hex(acc); c.lineWidth = 30; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * .25, h * .3); c.bezierCurveTo(w * .42, h * .3, w * .5, h * .17, w * .64, h * .08); c.stroke(); c.lineWidth = 11; c.beginPath(); c.moveTo(w * .31, h * .36); c.bezierCurveTo(w * .46, h * .34, w * .56, h * .22, w * .7, h * .13); c.stroke();
      c.fillStyle = suede; c.fillRect(w * .38, h * .37, w * .36, h * .055); c.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * (.42 + i * .057), h * .397, 6, 0, 7); c.fill(); }
      c.restore();
    }
    c.fillStyle = hex(acc); c.fillRect(0, h * .36, w * .07, h * .28);
  });
  const upper = new THREE.MeshPhysicalMaterial({ map, roughness: .78, sheen: .2, side: THREE.DoubleSide });
  const z = (t) => (t - .5) * L;
  g.add(surface((u, v) => {
    const t = .012 + u * .976, w = half(t) * .965, a = v * Math.PI, open = t < .36 ? 1 : 0; const h = top(t) - .026;
    let x = Math.cos(a), y = Math.sin(a) ** .62; x = Math.sign(x) * Math.abs(x) ** .75;
    const k = t < .4 ? Math.min(1, (.4 - t) / .05) : 0, lim = 1 - k * .0; // 발목 쪽은 위가 열려 있음
    const taper = 1 - .3 * y * y * (t < .45 ? .7 : .35);
    let Y = .026 + bend(t) + h * y * lim; if (k && Math.abs(Math.cos(a)) < .72) Y -= k * .055 * (1 - Math.abs(Math.cos(a)) / .72) ** .35 * (t > .05 ? 1 : t / .05); void open;
    return [x * w * taper, Y, z(t)];
  }, 44, 26, upper));
  const soleMat = new THREE.MeshStandardMaterial({ color: p.id === 'sn-blk' ? 0x1c1c1e : 0xf1ede2, roughness: .72 }), outMat = plastic(p.id === 'sn-blk' ? 0x0e0e0f : acc, .85);
  const sole = (y0, y1, grow, mat) => { // 밑창 옆면 + 윗면
    g.add(surface((u, v) => { const a = u * Math.PI * 2, t = .5 - .5 * Math.cos(a), w = half(t) * (1 + grow * (1 - v * .4)), s = Math.sin(a) >= 0 ? 1 : -1, b = Math.sin(v * Math.PI) * .0025; return [s * (w + b), bend(t) + y0 + (y1 + (t < .3 ? .007 : 0) - y0) * v, z(t) * 1.035]; }, 64, 4, mat));
    for (const v of [0, 1]) { const o = surface((u, q) => { const w = half(u) * (1 + grow * (1 - v * .4)); return [(q * 2 - 1) * w, bend(u) + (v ? y1 + (u < .3 ? .007 : 0) : y0), z(u) * 1.035]; }, 32, 2, mat); o.material.side = THREE.DoubleSide; g.add(o); }
  };
  sole(.007, .031, .09, soleMat); sole(0, .0075, .1, outMat);
  const lace = plastic(p.id === 'sn-blk' ? 0x2a2a2c : 0xf4f1ea, .9);
  for (let i = 0; i < 6; i++) {
    const t = .43 + i * .055, y = top(t) + bend(t) + .0015, w = .019 + i * .0006;
    const c = new THREE.CatmullRomCurve3([[-w, y - .009, z(t)], [-w * .4, y + .002, z(t + .012)], [w * .4, y + .002, z(t + .012)], [w, y - .009, z(t)]].map((q) => new THREE.Vector3(...q)));
    const m = mesh(new THREE.TubeGeometry(c, 8, .0028, 5), lace); g.add(m);
  }
  const tongue = mesh(new RoundedBoxGeometry(.05, .06, .011, 4, .005), fabric(shade(solid, .9))); tongue.position.set(0, .122, z(.37)); tongue.rotation.x = -.5; g.add(tongue);
  const label = mesh(new THREE.PlaneGeometry(.026, .014), plastic(acc, .7)); label.position.set(0, .134, z(.37) + .0005); label.rotation.x = -.5; g.add(label);
  return g;
}

export function buildShoePair(p) {
  const g = new THREE.Group();
  const one = buildShoe(p), a = one; a.position.x = -0.068; a.rotation.y = 0.12; g.add(a);
  const b = one.clone(); b.position.set(0.068, 0, 0.02); b.rotation.y = -0.06; g.add(b);
  return g;
}

// 크로스백 (원점 = 가방 중앙)
export function buildBag(p, { strap = true } = {}) {
  const g = new THREE.Group();
  if (p.photo) { const m = photoMesh(p); m.position.y = m.userData.height - .1; g.add(m); return g; } // 바닥이 -0.1
  const soft = (w, h, d, r, mat) => { const geo = new RoundedBoxGeometry(w, h, d, 8, r), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, P.getZ(i) * (1 + .25 * (1 - (2 * x / w) ** 2) * (1 - (2 * y / h) ** 2)) + fbm(x * 16, y * 16, 2) * .003); } geo.computeVertexNormals(); return mesh(geo, mat); };
  const mat = new THREE.MeshPhysicalMaterial({ color: p.color, roughness: .55, sheen: .3 }), dark = new THREE.MeshStandardMaterial({ color: shade(p.color, .7), roughness: .6 });
  g.add(soft(.3, .2, .085, .035, mat));
  const pocket = soft(.25, .105, .035, .015, mat); pocket.position.set(0, -.035, .055); g.add(pocket);
  for (const [y, zz, w] of [[.068, .052, .25], [.012, .071, .22]]) { const tape = mesh(new RoundedBoxGeometry(w, .012, .006, 2, .002), dark); tape.position.set(0, y, zz); g.add(tape); const zip = mesh(new THREE.BoxGeometry(w - .01, .0028, .003), steel); zip.position.set(0, y, zz + .003); g.add(zip); const pull = mesh(new RoundedBoxGeometry(.006, .026, .003, 2, .001), steel); pull.position.set(w / 2 - .02, y - .014, zz + .006); g.add(pull); }
  const lbl = mesh(new THREE.PlaneGeometry(.05, .016), new THREE.MeshStandardMaterial({ roughness: .8, map: textTexture('XFLOW', { w: 256, h: 82, font: 'italic 900 46px "Helvetica Neue", Arial', color: '#151515', bg: '#efeadf' }) })); lbl.position.set(-.07, -.06, .0775); g.add(lbl);
  if (strap) {
    const c = new THREE.CatmullRomCurve3([[-.145, .05, 0], [-.15, .13, 0], [-.09, .21, -.01], [.02, .225, -.02], [.11, .18, -.01], [.15, .12, 0], [.145, .05, 0]].map((v) => new THREE.Vector3(...v)));
    const s = new THREE.Shape(); s.moveTo(-.002, -.014); s.lineTo(.002, -.014); s.lineTo(.002, .014); s.lineTo(-.002, .014);
    g.add(mesh(new THREE.ExtrudeGeometry(s, { steps: 60, extrudePath: c, bevelEnabled: false }), dark));
    for (const q of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(.013, .0025, 8, 20), steel); r.position.set(q * .146, .055, 0); r.rotation.y = Math.PI / 2; g.add(r); }
  }
  return g;
}

// 재질별로 메쉬를 합쳐 그리기 호출을 줄인다
function bake(src) {
  src.updateMatrixWorld(true); const by = new Map(), out = new THREE.Group();
  src.traverse((o) => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.clone() : o.geometry.clone()).applyMatrix4(o.matrixWorld), q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index || [...Array(g.attributes.position.count).keys()]); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q); });
  for (const [m, gs] of by) { const x = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], m); x.castShadow = x.receiveShadow = true; out.add(x); }
  return out;
}
const displayCache = new Map();
// 매장 진열용 오브젝트 생성 (같은 상품은 지오메트리·재질을 공유)
export function buildDisplay(p) {
  if (!displayCache.has(p)) displayCache.set(p, bake(p.type === 'top' || p.type === 'pants' ? buildHanging(p) : p.type === 'cap' ? buildCap(p) : p.type === 'shoes' ? buildShoePair(p) : buildBag(p)));
  const obj = displayCache.get(p).clone(); obj.userData = { productId: p.id }; return obj;
}

// 바라보는 상품을 살짝 앞으로 꺼내 강조 (재질은 여러 진열품이 공유하므로 건드리지 않음)
export function setHighlight(obj, on) { obj.userData.hot = on; }

export const won = (n) => '₩' + n.toLocaleString('ko-KR');
export const priceText = (p) => (p.priceLabel ? `${p.priceLabel} · 약 ${won(p.price)}` : p.price ? won(p.price) : '가격 미정');
