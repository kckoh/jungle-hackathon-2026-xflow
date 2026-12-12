// ── 매장 안 가격표 ─────────────────────────────
// 진열 위치에 맞춰 벽·선반·테이블에 이름과 가격을 붙인다. 같은 상품의 같은 크기 가격표는 인스턴스로 묶는다.
import * as THREE from 'three';
import { productById, won } from './products.js';
import { W } from './store.js';

const FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const cache = new Map();
function material(p) {
  const key = p.id + p.price; if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = 640; c.height = 320; const g = c.getContext('2d');
  g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, 640, 320); g.textBaseline = 'alphabetic';
  g.fillStyle = '#5d564c'; g.font = `600 38px ${FONT}`; g.fillText([p.brand || 'XFLOW DEPT.', p.colorName].filter(Boolean).join(' · ').slice(0, 32), 36, 66);
  g.fillStyle = '#1b1916'; let s = 66; do g.font = `700 ${s}px ${FONT}`; while (g.measureText(p.name).width > 568 && --s > 26); g.fillText(p.name, 36, 152, 568);
  g.font = `800 108px ${FONT}`; g.fillText(p.priceLabel || (p.price ? won(p.price) : '가격 미정'), 34, 278, 572);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 }); cache.set(key, m); return m;
}
const geos = {}; // 크기별 얇은 카드
const card = (w) => (geos[w] ||= new THREE.PlaneGeometry(w, w / 2));

export function createPriceTags(scene, interactables) {
  const group = new THREE.Group(); scene.add(group);
  const back = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: .7 });
  function update() {
    group.clear(); const by = new Map(), o3 = new THREE.Object3D(); o3.rotation.order = 'YXZ';
    const put = (p, w, x, y, z, ry, rx = 0) => {
      o3.position.set(x, y, z); o3.rotation.set(rx, ry, 0); o3.updateMatrix(); const k = p.id + w; if (!by.has(k)) by.set(k, { p, w, list: [] }); by.get(k).list.push(o3.matrix.clone());
    };
    for (const o of interactables) {
      const p = productById[o.userData.productId], h = o.userData.home; if (!p || !h || o.userData.noTag) continue;
      const bx = o.userData.box ||= new THREE.Box3().setFromObject(o), s = bx.getSize(new THREE.Vector3());
      if (o.isGroup && s.y > 1.5 && h.y < .5) put(p, .44, h.x, .27, h.z + .62, 0, -.5);                                  // 마네킹 앞
      else if (h.x > W / 2 - 1 && h.y > 2 && s.z > .4) put(p, .46, W / 2 - .085, bx.min.y - .2, (bx.min.z + bx.max.z) / 2, -Math.PI / 2); // 벽 행거: 옷 아래 벽면
      else if (h.x < -W / 2 + 1 && s.y < 1) put(p, .3, -W / 2 + .4, h.y - .08, h.z, Math.PI / 2, -.12);                  // 선반 앞턱
      else if (h.y > .8 && h.y < 1.2 && Math.abs(h.x) < 5) put(p, .26, h.x, .955, bx.max.z + .07, 0, -.3);                 // 테이블 위
    }
    for (const { p, w, list } of by.values()) {
      for (const [m, dz] of [[material(p), 0], [back, -.004]]) { const im = new THREE.InstancedMesh(card(w), m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, dz)))); im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); if (m === back) im.material.side = THREE.BackSide; }
    }
  }
  return { update };
}
