import { withBrand } from './brand.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { registerProduct, buildDisplay, buildFolded, won } from './products.js';
import { metal } from './materials.js';
import { instanceDisplays } from './geomUtil.js';
import { preparePhoto, proxied } from './photoGarment.js';

// 사진은 화면 밖에서 디코딩하고 벽에 거는 크기로 줄여서 올린다 (원본 1920px 을 그대로 올리면 화면이 끊김)
async function photoTexture(url, max = 1024) {
  const r = await fetch(proxied(url)); if (!r.ok) throw new Error('사진을 불러오지 못했어요');
  const b = await r.blob(), full = await createImageBitmap(b), k = Math.min(1, max / Math.max(full.width, full.height)), width = full.width, height = full.height; full.close();
  const im = await createImageBitmap(b, { resizeWidth: Math.round(width * k), resizeHeight: Math.round(height * k), resizeQuality: 'high', imageOrientation: 'flipY' });
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// 다음 화면이 그려질 때까지 쉰다 (숨은 탭에서도 멈추지 않게 타이머를 같이 건다)
const breathe = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; setTimeout(r); } }; requestAnimationFrame(go); setTimeout(go, 120); });
let slice = 0; // 한 화면에 쓰는 시간을 10ms 안팎으로 제한
const budget = async () => { if (performance.now() - slice > 10) { await breathe(); slice = performance.now(); } };
const COLOR = { BK: 'Black', GR: 'Grey', BL: 'Blue', PK: 'Pink', LY: 'Light Yellow', WH: 'White', IV: 'Ivory', NV: 'Navy' }; // 상품 코드 끝 두 글자

function labelTexture(p, w = 512, h = 150) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#888'; g.font = '600 24px -apple-system, "Apple SD Gothic Neo", sans-serif';
  g.fillText((p.brand || p.mallName || '').slice(0, 28), 18, 34);
  g.fillStyle = '#111'; g.font = '600 26px -apple-system, "Apple SD Gothic Neo", sans-serif';
  const name = p.name.length > 26 ? p.name.slice(0, 25) + '…' : p.name;
  g.fillText(name, 18, 72);
  g.fillStyle = '#17171a'; g.font = '800 38px -apple-system, "Apple SD Gothic Neo", sans-serif';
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

// 벽에 걸 모델 사진: 서로 다른 상품부터 한 장씩
function lookbookOf(placed, n) {
  const seen = new Set(), all = placed.filter((p) => p.modelImages?.length), firsts = all.filter((p) => !seen.has(p.name) && seen.add(p.name)), list = [...firsts, ...all.filter((p) => !firsts.includes(p))], out = [];
  for (let k = 0; k < 4; k++) for (const p of list) if (p.modelImages[k] && out.length < n) out.push([p, p.modelImages[k]]);
  return out;
}

/**
 * 실제 상품 목록(/api/products)을 불러와 매장에 진열. 목록이 없으면 null 을 돌려주고 데모 상품을 그대로 둡니다.
 * 흰 배경 단독컷은 사진에서 오린 입체 상품으로, 배경을 뗄 수 없는 사진은 카드로 진열합니다.
 */
export async function loadRealMerch({ scene, shop, interactables, demoObjects, onProgress = () => {} }) {
  const r = await fetch(withBrand('/api/products'));
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'products API error');
  if (j.demo || !j.products.length) return null;
  const { slots, lookbook } = shop; let skipped = 0;
  const mine = [], ready = [], cards = [];
  let seen = 0;
  await Promise.all(j.products.map(async (p) => { // 분석은 워커에서 동시에
    p.color ??= 0xdddddd; p.colorName ||= COLOR[/([A-Z]{2})(?:_|\/)/.exec(String(p.image).split('/').slice(-2).join('/'))?.[1]] || '';
    if (isMine(p)) return;
    try { p.ok = await preparePhoto(p); } catch (e) { p.ok = null; skipped++; console.warn('상품 사진 실패', p.name, e); }
    onProgress(.45 * ++seen / j.products.length);
  }));
  for (const p of j.products) { if (isMine(p)) mine.push(p); else if (p.ok !== null) { (p.ok ? ready : cards).push(p); registerProduct(p); } delete p.ok; }
  const placed = [...ready, ...cards], shots = new Map(), early = (u) => { if (!shots.has(u)) { const t = photoTexture(u); t.catch(() => {}); shots.set(u, t); } return shots.get(u); };
  const book = lookbookOf(placed, lookbook.length); book.forEach(([, u]) => early(u)); // 벽 사진은 미리 받아 둔다
  const addMine = async () => { for (const p of mine) { try { await addMerch({ scene, shop, interactables }, p); placed.push(p); } catch (e) { skipped++; console.warn('상품 진열 실패', p.name, e); } await breathe(); } };
  if (!placed.length) { await addMine(); placed.skipped = skipped; return placed.length ? placed : null; } // 직접 넣은 상품뿐이면 데모 매장은 그대로 둔다

  const of = (...t) => ready.filter((p) => t.includes(p.type)), wear = of('top', 'pants'), hats = of('cap'), bags = of('bag'), shoes = of('shoes'), next = {}, objs = [];
  const cyc = (key, list) => list.length && list[(next[key] = (next[key] ?? -1) + 1) % list.length];
  const plan = new Map(), put = (p, pos, ry, folded) => { if (!plan.has(p)) plan.set(p, []); plan.get(p).push([pos, ry, folded]); };
  const rail = slots.rail, x = rail[0].pos.x, y = rail[0].pos.y, len = rail[1].pos.z - rail[0].pos.z, span = len * rail.length, z0 = rail[0].pos.z - len / 2;
  const n = Math.min(14, wear.length), gap = span / (n || 1);
  for (let i = 0; i < n; i++) { // 벽 행거: 정면 1벌 + 옆으로 걸린 여러 벌
    const p = wear[i], z = z0 + gap * (i + .5), side = Math.max(1, Math.min(4, Math.floor((gap - .84) / .062)));
    put(p, new THREE.Vector3(x, y, z + .1), -Math.PI / 2 + .1);
    for (let k = 0; k < side; k++) put(p, new THREE.Vector3(x, y, z - gap / 2 + .03 + k * .062), Math.sin(i * 7 + k * 3) * .06);
    put(p, new THREE.Vector3(x + .06, .495, z), -Math.PI / 2 + Math.sin(i * 3) * .05, 3 + i % 3);
  }
  let s = 0;
  for (const o of demoObjects) {
    const h = o.userData.home, ry = o.rotation.y, id = o.userData.productId; if (h.x > 5) continue; // 오른쪽 벽은 위에서 처리
    if (id.startsWith('sn-')) { // 신발 선반: 신발이 없으면 갠 옷과 모자로
      const k = s++; if (shoes.length) put(cyc('shoes', shoes), h, ry);
      else if (k % 3 === 2 && hats.length) put(cyc('hats', hats), h, Math.PI / 2); else if (wear.length) put(cyc('shelf', wear), h, Math.PI / 2, 4 + k % 3);
    } else if (id.startsWith('cp-')) { if (hats.length) put(cyc('tableHat', hats), h, ry); } else if (id.startsWith('bg-')) { if (bags.length) put(cyc('bags', bags), h, ry); } else if (wear.length) { if (o.userData.folded) put(cyc('fold', wear), h, ry, 5); else put(cyc('rack', wear), h, ry); }
  }
  // 상품별로 나눠 만들고(화면이 멈추지 않게), 다 되면 데모 진열품과 바꾼다
  const groups = [], all = new THREE.Group(), made = new Map();
  for (const [p, list] of plan) {
    const mineObjs = [];
    for (const [pos, ry, folded] of list) { const o = folded ? buildFolded(p, folded) : buildDisplay(p); o.position.copy(pos); o.rotation.y = ry; o.userData = { productId: p.id, home: pos.clone() }; scene.add(o); o.visible = false; mineObjs.push(o); await budget(); }
    made.set(p, mineObjs); onProgress(.45 + .4 * made.size / plan.size);
  }
  for (const list of made.values()) { list.forEach((o) => { o.visible = true; }); const g = instanceDisplays(scene, list); g.visible = false; groups.push(g); objs.push(...list); all.sync ||= g.sync; await budget(); }
  for (const o of demoObjects) { const i = interactables.indexOf(o); if (i >= 0) interactables.splice(i, 1); }
  shop.displays.removeFromParent(); all.add(...groups); scene.add(all); shop.displays = all;
  interactables.push(...objs); demoObjects.splice(0, demoObjects.length, ...objs);
  for (const [i, g] of groups.entries()) { g.visible = true; if (i % 2) await breathe(); } // 텍스처 업로드를 여러 화면에 나눔
  // 배경을 뗄 수 없는 사진: 테이블 위 카드
  await Promise.all(cards.map(async (p, i) => {
    const spots = [...slots.tableL, ...slots.tableR], s = spots[i]; if (!s) { skipped++; return; }
    try {
      const tex = await photoTexture(p.image, 768);
      const card = buildCard(p, tex, { w: .4, kind: 'stand' }); card.position.copy(s.pos); card.position.y += card.userData.offsetY; card.position.z += .3; card.rotation.y = s.rotY;
      card.userData.productId = p.id; card.userData.home = card.position.clone(); scene.add(card); interactables.push(card);
    } catch (e) { skipped++; console.warn('상품 이미지 실패', p.name, e); }
  }));
  // ── 전시: 모델 착용 사진을 실물 크기 패널로 세우고, 안쪽 스크린에도 건다 ─────────
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: .28, metalness: .9 }), shown = [];
  await Promise.all(book.map(async ([p, url], i) => {
    const [x, z, rot] = lookbook[i];
    try {
      const tex = await early(url), h = 2.36, w = Math.min(1.9, h * tex.image.width / tex.image.height), g = new THREE.Group(), y = h / 2 + .06; shown[i] = tex.image;
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); photo.position.z = .026;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .03, h + .03, .05), chrome), foot = new THREE.Mesh(new THREE.BoxGeometry(w * .8, .03, .42), chrome); foot.position.y = -y + .015; frame.castShadow = true;
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(.62, .19), new THREE.MeshBasicMaterial({ map: labelTexture(p, 512, 156), toneMapped: false })); cap.position.set(-w / 2 + .37, -h / 2 + .15, .03);
      const rear = new THREE.Mesh(photo.geometry, photo.material); rear.position.z = -.026; rear.rotation.y = Math.PI; g.add(frame, photo, rear, cap, foot); g.position.set(x, y, z); g.rotation.y = rot; g.userData = { productId: p.id, home: g.position.clone(), noTag: true };
      scene.add(g); interactables.push(g); if (Math.abs(x) < 9) shop.colliders.push({ minX: x - w * .46, maxX: x + w * .46, minZ: z - .42, maxZ: z + .42 });
    } catch (e) { console.warn('모델 사진 실패', e); }
  }));
  shop.setCampaign(shown.filter(Boolean).slice(0, 5)); onProgress(.97);
  // 마네킹은 한 벌에 0.1~0.2초씩 걸려서 진열을 마친 뒤 뒤에서 갈아입힌다
  const pick = (type, re) => ready.find((p) => p.type === type && re.test(p.style + p.name + p.colorName)) || ready.find((p) => p.type === type);
  const looks = [{ top: pick('top', /hoodie.*Grey/i), pants: pick('pants', /./) }, { top: pick('top', /shirt.*Blue/), pants: pick('pants', /./), bag: pick('bag', /Black/) }];
  looks.forEach((set, i) => { const m = shop.mannequins[i]; if (m) m.root.userData.productId = (set.top || set.pants || placed[0]).id; });
  (async () => { for (const [i, set] of looks.entries()) {
    const m = shop.mannequins[i]; if (!m) continue;
    for (const t of ['top', 'pants', 'cap', 'bag', 'shoes']) { if (set[t] ? m.worn[t] === set[t] : !m.worn[t]) continue; if (set[t]) m.wear(set[t]); else m.takeOff(t); await breathe(); } // 바뀌는 것만 갈아입힘
  } })().catch((e) => console.warn('마네킹', e));
  await addMine();
  placed.skipped = skipped; // 자리가 없어 진열하지 못한 수
  return placed;
}

// ── 직접 가져온 상품 ─────────────────────────────
const isMine = (p) => p.mine || String(p.id).startsWith('my-');
const bar = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: .45, metalness: .6 }), top = new THREE.MeshStandardMaterial({ color: 0xe9e2d5, roughness: .7 });
const Z = [2.5, .75], SIDE = 3, PER_RACK = 15, PER_TABLE = 10; // 입구에서 테이블 너머로 바로 보이는 자리
/** 왼쪽: 옷 행거, 오른쪽: 모자·가방·신발·사진 카드 받침대. 처음 쓸 때 만든다 */
function corner(scene, shop, kind, n) {
  const all = (shop.mine ||= { rack: [], table: [], units: new Map() }), key = kind + n; if (all.units.has(key)) return; all.units.set(key, true);
  const g = new THREE.Group(), x = kind === 'rack' ? -SIDE : SIDE, z = Z[n], add = (geo, m, px, py, pz, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); };
  if (kind === 'rack') { for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.012, .012, 1.7, 12), bar, s * .98, .86, 0); add(new THREE.BoxGeometry(.03, .03, .5), bar, s * .98, .02, 0); } add(new THREE.CylinderGeometry(.012, .012, 1.96, 12), bar, 0, 1.7, 0, Math.PI / 2); } else add(new RoundedBoxGeometry(1.9, .92, .62, 3, .015), top, 0, .46, 0);
  g.position.set(x, 0, z); scene.add(g); const w = 2, d = kind === 'rack' ? .5 : .66; shop.colliders?.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}
function arrange(list, kind) {
  const per = kind === 'rack' ? PER_RACK : PER_TABLE, max = per * Z.length;
  list.forEach((o, k) => { // k=0 이 가장 최근 상품
    const unit = Math.min(Z.length - 1, (k / per) | 0), i = k - unit * per, z = Z[unit], h = o.userData.home; o.visible = k < max; o.rotation.y = 0;
    if (kind === 'rack') { const s = i % 2 ? 1 : -1, q = (i - 1) >> 1; h.set(-SIDE + (i ? s * (.47 + Math.min(q, 6) * .075) : 0), 1.7, z); if (i) o.rotation.y = Math.PI / 2 + Math.sin(k * 5) * .08; } // 최신은 정면, 나머지는 옆으로
    else { const c = [2, 1, 3, 0, 4][i % 5], back = i >= 5; h.set(SIDE + (c - 2) * .37, .92 + (o.userData.lift0 || 0), z + (back ? -.17 : .14)); }
    o.position.copy(h); o.updateMatrixWorld(true); o.userData.box = o.visible ? new THREE.Box3().setFromObject(o) : new THREE.Box3();
  });
}
/** 새로 가져온 상품 하나를 준비해 입구 앞 자리에 바로 진열한다. 같은 id 를 다시 넣으면 바꿔 건다 */
export async function addMerch({ scene, shop, interactables }, p) {
  p.color ??= 0xdddddd; p.colorName ||= ''; p.mine = true;
  let cut = false; try { cut = await preparePhoto(p); } catch (e) { console.warn('사진 분석 실패', p.name, e); }
  const kind = cut && (p.type === 'top' || p.type === 'pants') ? 'rack' : 'table'; let o;
  if (cut) { o = buildDisplay(p); if (p.type === 'bag') { o.scale.setScalar(.8); } } else {
    let tex; try { tex = await photoTexture(p.image, 768); } catch (e) { console.warn('상품 사진 실패', p.name, e); return false; }
    o = buildCard(p, tex, { w: .3, kind: 'stand' }); o.userData = {};
  }
  registerProduct(p); corner(scene, shop, kind, 0); const all = shop.mine;
  for (const k of ['rack', 'table']) { const i = all[k].findIndex((q) => q.userData.productId === p.id); if (i >= 0) { const [old] = all[k].splice(i, 1); old.removeFromParent(); const n = interactables.indexOf(old); if (n >= 0) interactables.splice(n, 1); arrange(all[k], k); } }
  if (kind === 'table') { const b = new THREE.Box3().setFromObject(o); o.userData.lift0 = -b.min.y + .002; }
  o.userData.productId = p.id; o.userData.home = new THREE.Vector3(); all[kind].unshift(o); if (all[kind].length > (kind === 'rack' ? PER_RACK : PER_TABLE)) corner(scene, shop, kind, 1);
  arrange(all[kind], kind); scene.add(o); interactables.push(o); return true;
}
