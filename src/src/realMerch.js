import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { registerProduct, won } from './products.js';
import { metal } from './materials.js';

const texLoader = new THREE.TextureLoader();
export const proxied = (url) => (url.startsWith('/') ? url : '/api/img?url=' + encodeURIComponent(url));

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

// 상품 사진에서 대표 색 추출 (흰 배경 제외) → 3D 아바타 리컬러용
function dominantColor(img) {
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, 48, 48);
  const d = g.getImageData(8, 8, 32, 32).data;
  let r = 0, gg = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const mn = Math.min(d[i], d[i + 1], d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]);
    if (mn > 225 && mx - mn < 18) continue; // 흰 배경
    r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) return 0xdddddd;
  return new THREE.Color(r / n / 255, gg / n / 255, b / n / 255).convertSRGBToLinear().getHex();
}

function labelTexture(p, w = 512, h = 150) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#888'; g.font = '600 24px -apple-system, "Apple SD Gothic Neo", sans-serif';
  g.fillText((p.brand || p.mallName || '').slice(0, 28), 18, 34);
  g.fillStyle = '#111'; g.font = '600 26px -apple-system, "Apple SD Gothic Neo", sans-serif';
  const name = p.name.length > 26 ? p.name.slice(0, 25) + '…' : p.name;
  g.fillText(name, 18, 72);
  g.fillStyle = '#e0232f'; g.font = '800 38px -apple-system, "Apple SD Gothic Neo", sans-serif';
  g.fillText(p.priceLabel || won(p.price), 18, 124);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// 사진 카드 진열물: 카드(배경) + 상품 사진 + 이름/가격 라벨
function buildCard(p, tex, { w, kind }) {
  const g = new THREE.Group();
  const photoH = w * 0.92, labelH = w * 0.29, pad = w * 0.04;
  const H = photoH + labelH + pad * 3;
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const card = new THREE.Mesh(new RoundedBoxGeometry(w + pad * 2, H, 0.015, 2, 0.006), cardMat);
  card.castShadow = true; card.receiveShadow = true;
  card.userData.baseEmissive = cardMat.emissive.clone();
  g.add(card);
  const img = tex.image;
  const ar = img.width / img.height;
  const pw = ar >= 1 ? w : w * ar, ph = ar >= 1 ? w / ar : w;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.92, ph * 0.92), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  photo.position.set(0, H / 2 - pad - photoH / 2, 0.009); g.add(photo);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(w, labelH), new THREE.MeshBasicMaterial({ map: labelTexture(p), toneMapped: false }));
  label.position.set(0, -H / 2 + pad + labelH / 2, 0.009); g.add(label);

  if (kind === 'hang') {
    // 레일에 거는 고리
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 16, Math.PI * 1.3), metal(0xcfcfcf, 0.25));
    hook.position.y = H / 2 + 0.05; hook.rotation.z = -0.3; g.add(hook);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.05), metal(0xcfcfcf));
    wire.position.y = H / 2 + 0.02; g.add(wire);
    g.userData.offsetY = -(H / 2 + 0.07);
  } else {
    // 받침대에 기대 세우기
    const stand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.02, 0.12), metal(0x222222, 0.5));
    stand.position.set(0, -H / 2 - 0.01, 0.02); g.add(stand);
    g.rotation.order = 'YXZ'; g.rotation.x = -0.12;
    g.userData.offsetY = H / 2 + 0.02;
  }
  return g;
}

/**
 * 실제 상품 목록(/api/products)을 불러와 매장에 진열.
 * 키가 없으면 null 을 돌려주고 데모 상품을 그대로 둡니다.
 */
export async function loadRealMerch({ scene, slots, interactables, demoObjects, W = 22 }) {
  const r = await fetch('/api/products');
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'products API error');
  if (j.demo || !j.products.length) return null;

  // 데모 상품 치우기
  for (const o of demoObjects) { o.removeFromParent(); const i = interactables.indexOf(o); if (i >= 0) interactables.splice(i, 1); }

  const used = { rail: 0, shelf: 0, tableL: 0, tableR: 0 };
  const placed = [];
  await Promise.all(j.products.map(async (p) => {
    const list = slots[p.slot];
    const idx = used[p.slot]++;
    if (!list || idx >= list.length) return;
    try {
      const src = proxied(p.image);
      const [tex, img] = await Promise.all([texLoader.loadAsync(src), loadImage(src)]);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      p.color = dominantColor(img);
      p.colorName = '';
      registerProduct(p);
      const kind = p.slot === 'rail' ? 'hang' : 'stand';
      const w = p.slot === 'rail' ? 0.62 : p.slot === 'shelf' ? 0.34 : 0.4;
      const card = buildCard(p, tex, { w, kind });
      const s = list[idx];
      card.position.copy(s.pos); card.position.y += card.userData.offsetY;
      card.rotation.y = s.rotY;
      card.userData.productId = p.id;
      scene.add(card); interactables.push(card); placed.push(p);
    } catch (e) { console.warn('상품 이미지 실패', p.name, e); }
  }));
  // ── 룩북 월: 웹사이트의 모델 착용 사진을 벽에 크게 걸어서 걸어다니며 보는 느낌 ─────────
  const pairs = [];
  const withModel = placed.filter((p) => p.modelImages?.length);
  for (let k = 0; k < 4 && pairs.length < 9; k++) for (const p of withModel) if (p.modelImages[k] && pairs.length < 9) pairs.push([p, p.modelImages[k]]);
  // [x, z, 회전]: 입구 쪽 양 옆벽 3개씩 + 뒷벽 3개
  const spots = [
    [-(W / 2 - 0.04), 6.9, Math.PI / 2], [W / 2 - 0.04, 6.9, -Math.PI / 2],
    [-(W / 2 - 0.04), 9.6, Math.PI / 2], [W / 2 - 0.04, 9.6, -Math.PI / 2],
    [-(W / 2 - 0.04), 12.3, Math.PI / 2], [W / 2 - 0.04, 12.3, -Math.PI / 2],
    [-9.0, -14.96, 0], [-5.9, -14.96, 0], [9.4, -14.96, 0],
  ];
  await Promise.all(pairs.map(async ([p, url], i) => {
    const [x, z, rot] = spots[i];
    try {
      const tex = await texLoader.loadAsync(proxied(url)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const ar = tex.image.width / tex.image.height;
      const h = 2.5, w = Math.min(2.4, h * ar);
      const g = new THREE.Group();
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      photo.position.z = 0.021;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(w, 1.4), 0.25), new THREE.MeshBasicMaterial({ map: labelTexture(p, 640, 112), toneMapped: false }));
      cap.position.set(0, -h / 2 - 0.18, 0.021);
      g.add(frame, photo, cap);
      g.position.set(x, 2.15, z); g.rotation.y = rot;
      g.userData.productId = p.id;
      scene.add(g); interactables.push(g);
      const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      const spot = new THREE.SpotLight(0xffffff, 16, 7, 0.5, 0.6, 1.5);
      spot.position.set(x + n.x * 2.2, 4.6, z + n.z * 2.2); spot.target.position.set(x, 2, z);
      scene.add(spot, spot.target);
    } catch (e) { console.warn('룩북 이미지 실패', e); }
  }));
  return placed;
}
