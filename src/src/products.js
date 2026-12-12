import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fabric, plastic, metal, textTexture } from './materials.js';

// ── 상품 데이터 (오리지널 브랜드 "NOVA DEPT.") ─────────────────────────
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

let _logoTex;
function logoTex() {
  if (!_logoTex) _logoTex = textTexture('NOVA', { w: 512, h: 160, font: '900 120px "Helvetica Neue", Arial', color: '#fff', bg: '#d22', letter: 6 });
  return _logoTex;
}
export function logoPatch(w = 0.16) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.31), new THREE.MeshStandardMaterial({ map: logoTex(), roughness: 0.7 }));
}

function hanger() {
  const g = new THREE.Group();
  const m = metal(0xcfcfcf, 0.25);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.46, 8), m);
  bar.rotation.z = Math.PI / 2; bar.position.y = -0.09; g.add(bar);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI * 1.3), m);
  hook.position.y = -0.01; hook.rotation.z = -0.3; g.add(hook);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.25, 8), m);
    arm.position.set(s * 0.11, -0.065, 0); arm.rotation.z = s * 1.2; g.add(arm);
  }
  return g;
}

// 걸려 있는 상의/하의 (원점 = 행거 고리)
function buildTop(p) {
  const g = new THREE.Group();
  const mat = fabric(p.color);
  const dark = fabric(new THREE.Color(p.color).multiplyScalar(0.8));
  g.add(hanger());
  const isTee = p.style === 'tee';
  const len = isTee ? 0.64 : 0.68;
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.54, len, isTee ? 0.08 : 0.13, 4, isTee ? 0.03 : 0.05), mat);
  body.position.y = -0.1 - len / 2; g.add(body);
  if (isTee) {
    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.24, 0.07, 3, 0.03), mat);
      sl.position.set(s * 0.3, -0.22, 0); sl.rotation.z = s * 0.9; g.add(sl);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), dark);
    collar.position.set(0, -0.12, 0.03); collar.rotation.x = Math.PI / 2 - 0.4; g.add(collar);
    const logo = logoPatch(0.22); logo.position.set(0, -0.3, 0.042); g.add(logo);
  } else {
    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.52, 4, 12), mat);
      sl.position.set(s * 0.31, -0.42, 0); sl.rotation.z = s * 0.12; g.add(sl);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 12), dark);
      cuff.position.set(s * 0.345, -0.72, 0); g.add(cuff);
    }
    const hem = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.07, 0.135, 2, 0.02), dark);
    hem.position.y = -0.1 - len + 0.035; g.add(hem);
    if (p.style === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), mat);
      hood.scale.set(1, 0.9, 0.6); hood.rotation.x = Math.PI * 0.55; hood.position.set(0, -0.13, -0.05); g.add(hood);
      const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.15, 0.02, 2, 0.008), dark);
      pocket.position.set(0, -0.62, 0.07); g.add(pocket);
      const logo = logoPatch(0.18); logo.position.set(0, -0.3, 0.067); g.add(logo);
    } else {
      // 재킷: 칼라, 지퍼, 가슴 포켓
      for (const s of [-1, 1]) {
        const col = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.1, 0.02, 2, 0.008), dark);
        col.position.set(s * 0.07, -0.15, 0.07); col.rotation.z = s * 0.6; g.add(col);
        const pk = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.13, 0.015, 2, 0.006), dark);
        pk.position.set(s * 0.14, -0.33, 0.07); g.add(pk);
      }
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, len - 0.05, 0.01), metal(0x999999, 0.3));
      zip.position.set(0, -0.12 - len / 2, 0.068); g.add(zip);
    }
  }
  return g;
}

function buildPants(p) {
  const g = new THREE.Group();
  const mat = fabric(p.color);
  const dark = fabric(new THREE.Color(p.color).multiplyScalar(0.78));
  g.add(hanger());
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.03), metal(0xcfcfcf));
  clip.position.y = -0.12; g.add(clip);
  const waist = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.07, 0.1, 2, 0.02), dark);
  waist.position.y = -0.16; g.add(waist);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.98, 0.1, 3, 0.035), mat);
    leg.position.set(s * 0.1, -0.68, 0); leg.rotation.z = s * 0.03; g.add(leg);
    const pk = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.17, 0.03, 2, 0.01), dark);
    pk.position.set(s * 0.15, -0.72, 0.035); g.add(pk);
  }
  return g;
}

// 캡 (원점 = 바닥 중앙, 챙이 +z)
export function buildCap(p) {
  const g = new THREE.Group();
  const mat = fabric(p.color, { roughness: 0.85 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  crown.scale.set(1, 0.85, 1.08); g.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 32, 1, false, -Math.PI / 2, Math.PI), mat);
  brim.scale.set(1, 1, 0.85); brim.position.set(0, 0.004, 0.06); brim.rotation.x = 0.12; g.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), mat);
  btn.position.y = 0.085; g.add(btn);
  const logo = logoPatch(0.07); logo.position.set(0, 0.045, 0.104); logo.rotation.x = -0.35; g.add(logo);
  return g;
}

// 한 짝 스니커즈 (원점 = 바닥, 앞코 +z)
export function buildShoe(p) {
  const g = new THREE.Group();
  const upper = plastic(p.color, 0.6);
  const acc = plastic(p.accent ?? 0xffffff, 0.5);
  const sole = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.035, 0.29, 3, 0.015), plastic(p.type === 'shoes' && p.color === 0x1a1a1a ? 0x222222 : 0xf5f3ee, 0.7));
  sole.position.y = 0.0175; g.add(sole);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.17, 6, 16), upper);
  body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.8); body.position.set(0, 0.068, -0.005); g.add(body);
  const heel = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.1, 0.07, 3, 0.03), upper);
  heel.position.set(0, 0.09, -0.1); g.add(heel);
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.05, 0.02, 2, 0.008), acc);
  tab.position.set(0, 0.13, -0.135); g.add(tab);
  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.035, 0.13, 2, 0.003), acc);
    panel.position.set(s * 0.05, 0.065, -0.01); panel.rotation.x = -0.15; g.add(panel);
  }
  for (let i = 0; i < 4; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.008), plastic(0xffffff, 0.8));
    lace.position.set(0, 0.112 - i * 0.008, -0.03 + i * 0.03); g.add(lace);
  }
  return g;
}

export function buildShoePair(p) {
  const g = new THREE.Group();
  const a = buildShoe(p); a.position.x = -0.065; a.rotation.y = 0.08; g.add(a);
  const b = buildShoe(p); b.position.set(0.065, 0, 0.03); b.rotation.y = -0.08; g.add(b);
  return g;
}

// 크로스백 (원점 = 가방 중앙)
export function buildBag(p, { strap = true } = {}) {
  const g = new THREE.Group();
  const mat = plastic(p.color, 0.75);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.17, 0.08, 4, 0.035), mat);
  g.add(body);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.006, 0.006), metal(0x888888));
  zip.position.set(0, 0.05, 0.041); g.add(zip);
  const logo = logoPatch(0.08); logo.position.set(0.07, -0.02, 0.041); g.add(logo);
  if (strap) {
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 32, Math.PI), plastic(0x111111, 0.8));
    st.position.y = 0.06; st.scale.set(0.85, 1, 1); g.add(st);
  }
  return g;
}

// 매장 진열용 오브젝트 생성
export function buildDisplay(p) {
  let obj;
  if (p.type === 'top') obj = buildTop(p);
  else if (p.type === 'pants') obj = buildPants(p);
  else if (p.type === 'cap') obj = buildCap(p);
  else if (p.type === 'shoes') obj = buildShoePair(p);
  else obj = buildBag(p);
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      o.material = o.material.clone();
      o.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : null;
    }
  });
  obj.userData.productId = p.id;
  return obj;
}

export function setHighlight(obj, on) {
  obj.traverse((o) => {
    if (o.isMesh && o.material.emissive) {
      if (!o.userData.baseEmissive) o.userData.baseEmissive = o.material.emissive.clone();
      if (on) o.material.emissive.setRGB(0.12, 0.1, 0.06);
      else o.material.emissive.copy(o.userData.baseEmissive);
    }
  });
}

export const won = (n) => '₩' + n.toLocaleString('ko-KR');
export const priceText = (p) => (p.priceLabel ? `${p.priceLabel} · 약 ${won(p.price)}` : won(p.price));
