// ── HATCHINGROOM 매장 공간 ─────────────────────────────
// 성수 플래그십(노출 콘크리트 천장 + 철제 격자와 줄지은 튜브 조명 + 격자에 매단 행거 + 브러시드 스틸 가구)의
// 분위기를 참고했어요. 진열 위치와 돌려주는 값은 store.js 와 같아서 main.js / realMerch.js 를 그대로 씁니다.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { textTexture, fabric, plaster, metalPanel } from './materials.js';
import { mergeStatic, instanceDisplays } from './geomUtil.js';
import { PRODUCTS, productById, buildDisplay, buildFolded } from './products.js';
import { W, D, H } from './store.js';

const GRID_Y = 3.82; // 천장 철제 격자 높이

export function buildStore(scene) {
  const colliders = [], interactables = [];
  const box = (x, z, w, d) => colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const add = (geo, mat, x, y, z, { ry = 0, rx = 0, rz = 0, cast = true, parent = scene } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rod = (r, len) => new THREE.CylinderGeometry(r, r, len, 10);
  const flat = (m) => { m.receiveShadow = false; return m; };
  // 진열품: 클릭할 수 있게 등록
  const show = (p, x, y, z, ry = 0, k = 1, obj = null) => {
    const folded = !!obj; obj ||= buildDisplay(p);
    obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(k); obj.userData.productId = p.id; obj.userData.folded = folded; obj.userData.home = obj.position.clone();
    scene.add(obj); interactables.push(obj); return obj;
  };
  const id = (k) => productById[k];

  // ── 재질: 콘크리트, 흰 벽, 브러시드 스틸, 검정 ─────────────────────────────
  const steel = new THREE.MeshStandardMaterial({ color: 0xc4c8cc, roughness: .34, metalness: .9 });       // 행거 봉
  const brushed = new THREE.MeshStandardMaterial({ color: 0xb9bdc1, roughness: .46, metalness: .82 });    // 가구 덩어리
  const gridM = new THREE.MeshStandardMaterial({ color: 0x8a8e93, roughness: .5, metalness: .75 });       // 천장 격자
  const black = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: .5, metalness: .35 });
  const pipe = new THREE.MeshStandardMaterial({ color: 0x6f7377, roughness: .6, metalness: .5 });
  const tube = new THREE.MeshBasicMaterial({ color: 0xffffff }); tube.color.multiplyScalar(1.7);         // 튜브 조명
  const whiteWall = (len) => { const m = plaster({ base: [238, 238, 236], rx: len / 6, ry: H / 6, amp: 4 }); m.roughness = .9; return m; };
  const concrete = (rx, ry, base = [150, 149, 146]) => plaster({ base, rx, ry, amp: 16 });
  const panels = (len) => metalPanel({ rx: len / 5, ry: 1 });
  // 은박 커튼: 세로 주름을 잡은 판
  const curtain = (w, h) => { const g = new THREE.PlaneGeometry(w, h, Math.round(w * 60), 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42) * .03); g.computeVertexNormals(); return g; };
  const foil = new THREE.MeshStandardMaterial({ color: 0xdfe3e7, roughness: .22, metalness: .95, side: THREE.DoubleSide });

  // ── 바닥 / 벽 / 천장 ─────────────────────────────
  const floorM = concrete(W / 5, D / 5, [186, 186, 183]); floorM.roughness = .58; floorM.bumpScale = .25; // 살짝 광이 도는 콘크리트
  add(new THREE.PlaneGeometry(W, D), floorM, 0, 0, 0, { rx: -Math.PI / 2, cast: false });
  add(new THREE.PlaneGeometry(D, H), whiteWall(D), -W / 2, H / 2, 0, { ry: Math.PI / 2, cast: false });
  add(new THREE.PlaneGeometry(D, H), whiteWall(D), W / 2, H / 2, 0, { ry: -Math.PI / 2, cast: false });
  add(new THREE.PlaneGeometry(W, H), whiteWall(W), 0, H / 2, -D / 2, { cast: false });
  // 벽 패널 이음매
  const seam = new THREE.MeshStandardMaterial({ color: 0xc9c9c6, roughness: .8 });
  for (let z = -D / 2 + 1.2; z < D / 2; z += 2.4) for (const s of [-1, 1]) add(B(.004, H, .006), seam, s * (W / 2 - .003), H / 2, z, { cast: false });
  for (let x = -W / 2 + 1.2; x < W / 2; x += 2.4) add(B(.006, H, .004), seam, x, H / 2, -D / 2 + .003, { cast: false });
  // 노출 콘크리트 천장 + 배관
  add(new THREE.PlaneGeometry(W, D), concrete(W / 4, D / 4, [124, 122, 118]), 0, H, 0, { rx: Math.PI / 2, cast: false });
  for (const [x, r] of [[-6.4, .05], [-6.1, .035], [4.7, .06], [7.9, .03]]) add(rod(r, D), pipe, x, H - .16 - r, 0, { rx: Math.PI / 2, cast: false });
  for (const z of [-6.2, 3.4]) add(rod(.045, W), pipe, 0, H - .32, z, { rz: Math.PI / 2, cast: false });
  for (const [x, z] of [[2.2, -3.2], [-3.4, 5.6]]) { // 천장형 에어컨
    add(B(.95, .22, .95), new THREE.MeshStandardMaterial({ color: 0xe9e9e6, roughness: .6 }), x, H - .11, z, { cast: false });
    for (let i = -3; i <= 3; i++) add(B(.7, .012, .03), pipe, x, H - .228, z + i * .1, { cast: false });
  }
  // 콘크리트 기둥
  const col = concrete(.5, 2.2, [158, 157, 153]);
  for (const [x, z, w, d] of [[-5.6, -7.2, .62, .62], [W / 2 - .3, -D / 2 + .3, .6, .6], [-W / 2 + .3, -D / 2 + .3, .6, .6]]) { add(B(w, H, d), col, x, H / 2, z); box(x, z, w, d); }

  // ── 천장 철제 격자 + 줄지은 튜브 조명 ─────────────────────────────
  const xs = Array.from({ length: 13 }, (_, i) => -9 + i * 1.5), zs = Array.from({ length: 9 }, (_, i) => -10 + i * 2.5);
  for (const x of xs) add(B(.04, .06, D - .6), gridM, x, GRID_Y, 0, { cast: false });
  for (const z of zs) add(B(W - .6, .06, .04), gridM, 0, GRID_Y + .06, z, { cast: false });
  for (const x of xs.filter((_, i) => i % 2 === 0)) for (const z of zs.filter((_, i) => i % 2 === 0)) add(rod(.006, H - GRID_Y), gridM, x, (H + GRID_Y) / 2, z, { cast: false }); // 천장에 매단 봉
  for (const x of xs) for (let z = -D / 2 + .7; z < D / 2 - 2; z += 2.5) flat(add(rod(.017, 2.15), tube, x, GRID_Y - .055, z + 1.08, { rx: Math.PI / 2, cast: false }));
  // 격자에서 내려온 가는 봉으로 행거를 매단다
  const hang = (x, y, z) => add(rod(.005, GRID_Y - y), steel, x, (GRID_Y + y) / 2, z, { cast: false });

  // ── 정면: 콘크리트 기둥 사이 통유리 + 밤거리 ─────────────────────────────
  const dark = concrete(.5, 2.2, [70, 70, 70]);
  for (const x of [-W / 2 + .45, -3.4, 3.4, W / 2 - .45]) add(B(.9, H, .5), dark, x, H / 2, D / 2 + .1);
  add(B(W, H - 3.45, .5), dark, 0, (H + 3.45) / 2, D / 2 + .1);
  flat(add(new THREE.PlaneGeometry(W, 3.45), new THREE.MeshPhysicalMaterial({ color: 0xbfd0d6, roughness: .04, transparent: true, opacity: .1 }), 0, 1.725, D / 2 + .2, { ry: Math.PI, cast: false }));
  for (const x of [-1.3, 1.3]) add(B(.04, 3.45, .05), black, x, 1.725, D / 2 + .18); // 가운데 출입문 틀
  const winSign = new THREE.MeshBasicMaterial({ map: textTexture('HATCHINGROOM', { color: '#8a7a4e', font: '700 118px "Helvetica Neue", Arial', letter: 4 }), transparent: true });
  flat(add(new THREE.PlaneGeometry(2.4, .3), winSign, 0, 1.75, D / 2 + .23, { cast: false })); // 유리에 붙인 로고 (거리에서 보임)
  const st = document.createElement('canvas'); st.width = 2048; st.height = 768;
  { const g = st.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 560); sky.addColorStop(0, '#04050a'); sky.addColorStop(1, '#141922'); g.fillStyle = sky; g.fillRect(0, 0, 2048, 768);
    let x = 0, k = 0; while (x < 2048) { const w = 160 + (k * 73) % 150, h = 240 + (k * 131) % 230; g.fillStyle = ['#15171c', '#1b1d22', '#101216'][k % 3]; g.fillRect(x, 640 - h, w, h); for (let yy = 655 - h; yy < 540; yy += 40) for (let xx = x + 14; xx < x + w - 22; xx += 36) { g.fillStyle = Math.sin(xx * 12.9 + yy * 78) > .5 ? 'rgba(226,232,240,.7)' : 'rgba(16,19,26,.8)'; g.fillRect(xx, yy, 18, 22); } x += w + 4; k++; }
    g.fillStyle = '#0d0f13'; g.fillRect(0, 636, 2048, 132); }
  const stT = new THREE.CanvasTexture(st); stT.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(34, 12.75), new THREE.MeshBasicMaterial({ map: stT, fog: false }), 0, 4.1, D / 2 + 9, { ry: Math.PI, cast: false });
  add(new THREE.PlaneGeometry(34, 9), new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: .35 }), 0, -.02, D / 2 + 4.95, { rx: -Math.PI / 2, cast: false }); // 젖은 보도

  box(-W / 2 - .5, 0, 1, D); box(W / 2 + .5, 0, 1, D); box(0, -D / 2 - .5, W, 1); box(0, D / 2 + .5, W, 1);

  // ── 조명: 차갑고 고른 흰빛 ─────────────────────────────
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfc1c3, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.position.set(1.6, 12, 2.6); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 13, bottom: -13, near: 1, far: 22 });
  key.shadow.bias = -.0003; key.shadow.normalBias = .025; key.shadow.radius = 9; scene.add(key);
  const spot = (x, z, tx, ty, tz, I, ang = .7) => { const l = new THREE.SpotLight(0xffffff, I, 9, ang, .9, 1.6); l.position.set(x, GRID_Y - .1, z); l.target.position.set(tx, ty, tz); scene.add(l, l.target); };
  for (const z of [-5, 2.6]) { spot(W / 2 - 2.9, z, W / 2 - .3, 1.3, z, 22, .95); spot(-W / 2 + 2.9, z, -W / 2 + .2, 1.3, z, 16, .95); }
  spot(0, 1, 0, 1.2, -1.3, 22, .5);

  // ── 오른쪽 벽: 격자에 매단 긴 행거 + 스틸 단 ─────────────────────
  const tops = PRODUCTS.filter((p) => p.type === 'top' || p.type === 'pants'), railX = W / 2 - .42, railY = 2.28, railLen = 16, railZ = -.4;
  add(rod(.014, railLen), steel, railX, railY, railZ, { rx: Math.PI / 2 });
  for (let i = 0; i <= 8; i++) hang(railX, railY, railZ - railLen / 2 + i * railLen / 8);
  const gap = railLen / tops.length;
  tops.forEach((p, i) => {
    const z = railZ - railLen / 2 + gap * (i + .5);
    show(p, railX, railY, z + .18, -Math.PI / 2 + .12);
    for (let k = 0; k < 4; k++) show(p, railX, railY, z - .28 - k * .062, Math.sin(i * 7 + k * 3) * .07);
  });
  add(B(.62, .47, railLen), brushed, W / 2 - .36, .235, railZ); // 접은 옷을 올리는 낮은 스틸 단
  tops.forEach((p, i) => { const z = railZ - railLen / 2 + gap * (i + .5); for (const q of [-1, 1]) show(p, W / 2 - .36, .495, z + q * .22, -Math.PI / 2 + q * .03, 1, buildFolded(p, 3 + (i + (q > 0 ? 1 : 0)) % 3)); });
  box(W / 2 - .36, railZ, .78, railLen);

  // ── 왼쪽 벽: 스틸 선반 (신발) ─────────────────────
  const shoes = PRODUCTS.filter((p) => p.type === 'shoes'), shelfX = -W / 2 + .2, rows = [.62, 1.24, 1.86], cols = [-4.5, -1.5, 1.5, 4.5].map((z) => z * .98 - .4), SL = 11.9;
  for (const y of [...rows, 2.5]) add(B(.38, .012, SL), steel, shelfX, y + .01, -.4);
  for (let i = 0; i <= 6; i++) { const z = -.4 - SL / 2 + i * SL / 6; add(B(.03, 2.6, .03), gridM, -W / 2 + .36, 1.3, z); add(B(.03, 2.6, .03), gridM, -W / 2 + .03, 1.3, z); }
  shoes.forEach((p, i) => rows.forEach((y, r) => { for (let k = 0; k < 2; k++) { const q = shoes[(i + (r % 2)) % shoes.length]; show(q, shelfX + .02, y + .018, cols[i] + (k - .5) * 1.4, Math.PI / 2 + (k % 2 ? .35 : -.5), 1); } }));
  box(shelfX + .02, -.4, .5, SL);

  // ── 중앙 스틸 테이블: 모자 / 가방 + 접은 옷 ─────────────────────
  const table = (x, z) => {
    add(B(2.3, .03, 1.05), brushed, x, .859, z); add(B(2.0, .02, .8), brushed, x, .295, z);
    for (const s of [-1, 1]) add(B(.03, .845, 1.05), brushed, x + s * 1.135, .4225, z);
    box(x, z, 2.3, 1.05);
  };
  const tx = 1.1, tz = .8; table(-1.9 - tx, 4.4 + tz); table(1.9 + tx, 4.4 + tz);
  PRODUCTS.filter((p) => p.type === 'cap').forEach((p, i) => { const x = -2.6 - tx + i * .7; add(new THREE.CylinderGeometry(.075, .08, .1, 28), black, x, .935, 4.62 + tz); show(p, x, .975, 4.62 + tz, .35); });
  [['tee-ivr', -2.65], ['tee-cob', -1.9], ['hd-gry', -1.15]].forEach(([k, x], i) => show(id(k), x - tx, .885, 4.12 + tz, .04 * (i - 1), 1, buildFolded(id(k), 5 - i)));
  PRODUCTS.filter((p) => p.type === 'bag').forEach((p, i) => { add(B(.4, .06, .24), black, 1.45 + tx + i * .85, .915, 4.55 + tz); show(p, 1.45 + tx + i * .85, 1.045, 4.55 + tz, -.2 + i * .4); });
  [['jk-olv', 1.1], ['pt-khk', 1.9], ['pt-blk', 2.7]].forEach(([k, x], i) => show(id(k), x + tx, .885, 4.08 + tz, .05 * (i - 1), 1, buildFolded(id(k), 3 + i)));
  for (const [x, k] of [[-2.4, 'hd-blk'], [-1.4, 'hd-red'], [1.4, 'jk-blk'], [2.4, 'tee-ivr']]) show(id(k), x + Math.sign(x) * tx, .315, 4.4 + tz, .03, 1, buildFolded(id(k), 5));

  // ── 격자에 매단 행거 2개 + 아래 낮은 스틸 단 ─────────────────────
  const rack = (x, z, list) => {
    const L = 1.9; add(rod(.012, L), steel, x, 1.64, z, { rz: Math.PI / 2 });
    for (const s of [-1, 1]) hang(x + s * (L / 2 - .08), 1.64, z);
    add(B(L, .26, .62), brushed, x, .13, z);
    list.forEach((k, i) => show(id(k), x - L / 2 + .26 + i * (L - .52) / (list.length - 1), 1.64, z, Math.PI / 2 + Math.sin(i * 5) * .12));
    box(x, z, L + .1, .66);
  };
  rack(-3.9, -1.6, ['hd-gry', 'hd-blk', 'hd-red', 'tee-ivr', 'tee-cob', 'jk-blk', 'jk-olv']);
  rack(3.9, -1.6, ['jk-olv', 'jk-blk', 'hd-blk', 'hd-gry', 'tee-cob', 'tee-ivr', 'hd-red']);

  // ── 마네킹 단 + 바닥에 놓인 낮은 스틸 단 ─────────────────────
  const ped = add(B(3.6, .16, 1.7), brushed, 0, .08, -1.4); box(0, -1.4, 3.6, 1.7);
  for (const [x, z, w, d] of [[-1.7, -8.3, 2.6, 1.5], [6.2, 6.4, 1.7, 1.15]]) { add(B(w, .3, d), brushed, x, .15, z); box(x, z, w, d); }

  // ── 뒷벽: 흰 벽에 건 캠페인 사진 ─────────────────────
  const SW = 8.6, SH = 3.8, SX = -1.3, sc = document.createElement('canvas'); sc.width = 2048; sc.height = 905; const sg = sc.getContext('2d');
  const screenT = new THREE.CanvasTexture(sc); screenT.colorSpace = THREE.SRGBColorSpace; screenT.anisotropy = 8;
  /** 뒷벽에 모델 착용 사진을 건다. images: 위아래가 뒤집힌 ImageBitmap */
  function setCampaign(images = []) {
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.fillStyle = '#ececea'; sg.fillRect(0, 0, 2048, 905);
    const n = Math.min(4, images.length), h = 905, gapX = 14;
    if (n) {
      const ws = images.slice(0, n).map((im) => h * im.width / im.height), total = ws.reduce((a, b) => a + b, 0) + gapX * (n - 1); let x = (2048 - total) / 2;
      images.slice(0, n).forEach((im, i) => { sg.save(); sg.translate(x, h); sg.scale(1, -1); sg.drawImage(im, 0, 0, ws[i], h); sg.restore(); x += ws[i] + gapX; });
    } else { sg.fillStyle = '#141416'; sg.font = '700 150px "Helvetica Neue", Arial'; sg.textAlign = 'center'; sg.fillText('HATCHINGROOM', 1024, 500); }
    screenT.needsUpdate = true;
  }
  setCampaign();
  flat(add(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: screenT, toneMapped: false }), SX, SH / 2 + .14, -D / 2 + .05, { cast: false }));
  add(B(SW + .05, SH + .05, .03), steel, SX, SH / 2 + .14, -D / 2 + .025);

  // ── 왼쪽 안: 알루미늄 패널 카운터 + 은박 커튼 ─────────────────────
  add(new THREE.PlaneGeometry(4.3, 3.1), panels(4.3), -7.85, 1.55, -D / 2 + .03, { cast: false });
  add(curtain(1.15, 2.5), foil, -9.2, 1.3, -D / 2 + .1);
  add(B(2.5, .95, .7), panels(5), -7.75, .475, -9.0); add(B(2.6, .03, .8), steel, -7.75, .965, -9.0);
  add(B(.3, .2, .012), black, -7.2, 1.13, -8.98, { rx: -.3, ry: Math.PI }); add(B(.1, .05, .1), black, -7.2, 1.0, -9.0); box(-7.75, -9.0, 2.6, .8);
  flat(add(new THREE.PlaneGeometry(2.7, .34), new THREE.MeshBasicMaterial({ map: textTexture('HATCHINGROOM', { color: '#141416', font: '700 118px "Helvetica Neue", Arial', letter: 4 }), transparent: true }), -7.2, 2.5, -D / 2 + .04, { cast: false }));
  const sub = flat(add(new THREE.PlaneGeometry(2.0, .25), new THREE.MeshBasicMaterial({ map: textTexture('SEOUL · SEONGSU', { color: '#4b4f55', font: '500 80px "Helvetica Neue", Arial', letter: 22 }), transparent: true }), -7.2, 2.18, -D / 2 + .04, { cast: false }));

  // ── 피팅 존: 거울 + 은박 커튼 + 검정 스툴 ─────────────────────
  const fx = 7.2, fz = -D / 2;
  const mirror = new Reflector(new THREE.PlaneGeometry(1.7, 2.5), { textureWidth: 1400, textureHeight: 2048, color: 0xd8d8d8, clipBias: .003, multisample: 4 });
  mirror.position.set(fx, 1.38, fz + .09); scene.add(mirror);
  for (const s of [-1, 1]) add(B(.03, 2.56, .07), steel, fx + s * .865, 1.38, fz + .06);
  for (const y of [.115, 2.645]) add(B(1.76, .03, .07), steel, fx, y, fz + .06);
  add(rod(.012, 4.6), steel, fx, 2.86, fz + .2, { rz: Math.PI / 2 }); for (const s of [-1, 1]) hang(fx + s * 2.2, 2.86, fz + .2); // 커튼 레일
  for (const s of [-1, 1]) add(curtain(1.1, 2.7), foil, fx + s * 1.6, 1.5, fz + .2);
  flat(add(new THREE.PlaneGeometry(1.5, .2), new THREE.MeshBasicMaterial({ map: textTexture('FITTING ROOM', { color: '#141416', font: '600 88px "Helvetica Neue", Arial', letter: 20 }), transparent: true }), fx, 3.2, fz + .02, { cast: false }));
  for (const [x, z] of [[9.2, -9.6], [9.2, -8.7]]) { add(B(.4, .44, .4), black, x, .22, z); box(x, z, .5, .5); }
  add(B(2.3, .012, 2.3), brushed, fx, .006, fz + 1.75, { cast: false }); // 거울 앞 스틸 바닥판
  // 검정 철 기둥 오브제
  [[0, 0, 1.75], [.12, .05, 1.2], [-.1, .1, .95], [.05, -.12, 1.45], [-.14, -.06, .7]].forEach(([dx, dz, h]) => add(B(.06, h, .06), black, 4.3 + dx, h / 2 + .03, -9.75 + dz));
  add(B(.5, .03, .5), black, 4.3, .015, -9.75); box(4.3, -9.75, .6, .6);
  // 대기 라운지: 벽을 따라 놓인 검정 벤치
  const cushion = fabric(0x151517, { roughness: 1 });
  add(B(.7, .3, 2.5), black, W / 2 - .42, .15, 9.25); for (const dz of [-.63, .63]) add(B(.66, .14, 1.2), cushion, W / 2 - .42, .37, 9.25 + dz); box(W / 2 - .42, 9.25, .8, 2.6);

  // 실제 상품(사진) 진열 위치 (realMerch.js 에서 사용)
  const slots = {
    rail: Array.from({ length: 12 }, (_, i) => ({ pos: new THREE.Vector3(railX, railY, railZ - railLen / 2 + railLen / 12 * (i + .5)), rotY: -Math.PI / 2 })),
    shelf: rows.flatMap((y) => cols.map((z) => ({ pos: new THREE.Vector3(shelfX + .04, y + .018, z), rotY: Math.PI / 2 }))),
    tableL: [-3.7, -3, -2.3].map((x) => ({ pos: new THREE.Vector3(x, .885, 4.4 + tz), rotY: 0 })),
    tableR: [2.3, 3, 3.7].map((x) => ({ pos: new THREE.Vector3(x, .885, 4.4 + tz), rotY: 0 })),
  };
  // 실물 크기 모델 사진 패널 위치 [x, z, 회전]
  const lookbook = [[-6.7, 2.3, .42], [6.5, 1.9, -.42], [-6.7, -4.9, .42], [6.5, -4.6, -.42], [-W / 2 + .12, 7.9, Math.PI / 2], [-W / 2 + .12, 9.95, Math.PI / 2], [-W / 2 + .12, -7.75, Math.PI / 2]];
  function applyBrandTheme({ brand = '' } = {}) { if (!brand) return; sub.material.map = textTexture('SEOUL · SEONGSU', { color: '#4b4f55', font: '500 80px "Helvetica Neue", Arial', letter: 22 }); sub.material.needsUpdate = true; }

  const displays = instanceDisplays(scene, interactables); mergeStatic(scene, mergeGeometries);
  return {
    displays, colliders, interactables, mirror, slots, lookbook, applyBrandTheme, setCampaign, tick: () => {},
    mannequinSpots: [new THREE.Vector3(-.8, .16, -1.5), new THREE.Vector3(.8, .16, -1.4)],
    // 직원 자리: 입구 왼쪽, 들어오는 손님 쪽을 보고 서 있음 (staffAvatar.js)
    staffSpot: { pos: new THREE.Vector3(-1.7, 0, 6.5), rotY: Math.atan2(1.7, 2.2) },
    entrance: new THREE.Vector3(0, 0, 9.2), fittingSpot: new THREE.Vector3(fx, .012, fz + 1.75), ped, mannequins: [],
  };
}
