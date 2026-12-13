import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { textTexture, plastic, fabric, plaster, gravel, metalPanel, cloudCeiling, brick } from './materials.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStatic, instanceDisplays } from './geomUtil.js';
import { PRODUCTS, productById, buildDisplay, buildFolded } from './products.js';

export const W = 20, D = 22, H = 4.7; // 매장 크기 (m)

// 색이 든 유리 구슬
function orb(parent, color, x, y, z, r) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r * .6, 24, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: .3 })), s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshPhysicalMaterial({ color, roughness: .03, transparent: true, opacity: .34, clearcoat: 1, depthWrite: false }));
  for (const m of [o, s]) { m.position.set(x, y, z); m.scale.y = 1.2; m.userData.keep = true; parent.add(m); }
}
// 공중을 헤엄치는 거북이: 투명한 등껍질 안에 빛나는 구슬
function turtle(cols) {
  const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: .85 }), ball = (r, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), skin); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  ball(.5, .86, .26, 1.16, 0, -.05, 0); ball(.15, .85, .72, 1.2, 0, 0, .8); ball(.13, .75, .75, 1.6, 0, -.02, .62); ball(.05, .5, .5, 1.8, 0, -.04, -.64);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(.5, 64, 32, 0, Math.PI * 2, 0, Math.PI * .55), new THREE.MeshPhysicalMaterial({ color: 0xbfd2e4, roughness: .02, metalness: .1, transparent: true, opacity: .3, clearcoat: 1, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false })); shell.scale.set(.84, .72, 1.14); g.add(shell);
  [[0, .12, .3, .11], [.2, .1, .08, .12], [-.2, .1, .1, .11], [.02, .16, -.04, .13], [.17, .1, -.24, .1], [-.17, .1, -.22, .12], [0, .1, -.4, .08]].forEach(([x, y, z, r], i) => orb(g, cols[i % cols.length], x, y, z, r));
  const fin = (L, W2) => { const s = new THREE.Shape(); s.moveTo(0, -W2 * .5); s.bezierCurveTo(L * .35, -W2 * .95, L * .75, -W2 * 1.0, L, -W2 * 1.9); s.bezierCurveTo(L * .95, -W2 * .7, L * .6, W2 * .5, 0, W2 * .55); const f = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelSize: .02, bevelThickness: .018, bevelSegments: 4, curveSegments: 18 }); f.rotateX(Math.PI / 2); return f; };
  const A = fin(.82, .2), C = fin(.4, .17); g.userData.fins = [[A, 1, .3, .42], [A, -1, .3, .42], [C, 1, .26, -.42], [C, -1, .26, -.42]].map(([geo, s, x, z]) => { const p = new THREE.Group(), m = new THREE.Mesh(geo, skin); p.scale.x = s; p.position.set(s * x, -.04, z); m.castShadow = true; m.material.side = THREE.DoubleSide; p.add(m); p.userData = { z: -.12 * s, s }; g.add(p); return p; });
  g.scale.setScalar(1.25); return g;
}

export function buildStore(scene) {
  const colliders = [], interactables = [];
  const box = (x, z, w, d) => colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const add = (geo, mat, x, y, z, { ry = 0, rx = 0, rz = 0, cast = true, parent = scene } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const B = (w, h, d, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d));
  // 진열품: 원점 위치에 두고 클릭 가능하게 등록
  const show = (p, x, y, z, ry = 0, k = 1, obj = null) => {
    const folded = !!obj; obj ||= buildDisplay(p);
    obj.position.set(x, y, z); obj.rotation.y = ry; obj.scale.setScalar(k); obj.userData.productId = p.id; obj.userData.folded = folded; obj.userData.home = obj.position.clone();
    scene.add(obj); interactables.push(obj); return obj;
  };

  // ── 재질: 은백색 금속 패널, 유리, 검정 (성수 플래그십 쇼룸을 참고) ─────────────────────────────
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: .3, metalness: .9 }), steelV = new THREE.MeshStandardMaterial({ color: 0xb4bac1, roughness: .38, metalness: .9 });
  const black = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: .42, metalness: .4 }), white = plastic(0xf2f5f8, .35), glossBlack = new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, roughness: .12, clearcoat: 1, clearcoatRoughness: .06 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ea, roughness: .04, metalness: 0, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), glassEdge = new THREE.MeshStandardMaterial({ color: 0x7fc4c9, roughness: .2, emissive: 0x2f6f76, emissiveIntensity: .35 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xeaf2ff }); glow.color.multiplyScalar(1.3);
  const pane = (w, h, d, x, y, z) => { const g = add(B(w, h, d), glassM, x, y, z, { cast: false }); g.receiveShadow = false; for (const s of [-1, 1]) { add(B(w, h * .8, .004), glassEdge, x, y, z + s * d / 2, { cast: false }); add(B(.004, h * .8, d), glassEdge, x + s * w / 2, y, z, { cast: false }); } };
  // 아치 구멍이 뚫린 벽. holes: [가운데 x, 폭, 높이]
  const archWall = (len, holes, depth, m) => {
    const sh = new THREE.Shape([[-len / 2, 0], [len / 2, 0], [len / 2, H], [-len / 2, H]].map(([a, b]) => new THREE.Vector2(a, b)));
    for (const [x, w, h] of holes) { const p = new THREE.Path(), r = w * .22; p.moveTo(x - w / 2, .02); p.lineTo(x - w / 2, h - r); p.bezierCurveTo(x - w * .46, h - r * .25, x - w * .2, h, x, h); p.bezierCurveTo(x + w * .2, h, x + w * .46, h - r * .25, x + w / 2, h - r); p.lineTo(x + w / 2, .02); p.closePath(); sh.holes.push(p); }
    return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 20 }), m);
  };

  // ── 바닥 / 벽 / 천장 ─────────────────────────────
  add(new THREE.PlaneGeometry(W, D), gravel({ rx: W / 2, ry: D / 2 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
  { // 바닥에 박힌 검정·흰색 타원
    const g = new THREE.CircleGeometry(1, 36); g.rotateX(-Math.PI / 2); const spots = []; for (let r = 0; r < 12; r++) for (let c = 0; c < 13; c++) spots.push([-9 + c * 1.5 + (r % 2) * .75, -5.6 + r * 1.42, (r * 5 + c * 3) % 7]);
    for (const [m, f] of [[new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: .55 }), (k) => k < 3], [new THREE.MeshStandardMaterial({ color: 0xf6f7f5, roughness: .3 }), (k) => k >= 3 && k < 5]]) {
      const l = spots.filter((q) => f(q[2]) && Math.abs(q[0]) < 9.3), im = new THREE.InstancedMesh(g, m, l.length), o = new THREE.Object3D(); l.forEach(([x, z, k], n) => { o.position.set(x + Math.sin(n * 7) * .12, .004, z + Math.cos(n * 5) * .12); o.rotation.y = Math.sin(n * 3) * .5; o.scale.set(.17 + (n % 3) * .025, 1, .105 + (n % 2) * .02); o.updateMatrix(); im.setMatrixAt(n, o.matrix); }); im.receiveShadow = true; scene.add(im);
    }
  }
  // 안쪽 스크린 앞은 거울처럼 비치는 흰 바닥
  add(B(14.6, .03, 4.4), new THREE.MeshPhysicalMaterial({ color: 0xf4f7fa, roughness: .1, clearcoat: 1, clearcoatRoughness: .05 }), -2.7, .012, -D / 2 + 2.2, { cast: false });
  const panels = (len) => metalPanel({ rx: len / 5, ry: 1 });
  add(new THREE.PlaneGeometry(D, H), panels(D), -W / 2, H / 2, 0, { ry: Math.PI / 2, cast: false });
  add(new THREE.PlaneGeometry(W, H), panels(W), 0, H / 2, -D / 2, { cast: false });
  add(B(.03, .08, D), steelV, -W / 2 + .015, .04, 0, { cast: false }); add(B(W, .08, .03), steelV, 0, .04, -D / 2 + .015, { cast: false });
  // 구름처럼 번지는 발광 천장
  add(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: cloudCeiling(W / 5, D / 5), color: new THREE.Color(1.5, 1.52, 1.56) }), 0, H, 0, { rx: Math.PI / 2, cast: false }).receiveShadow = false;
  // 오른쪽: 아치 창이 이어지는 콘크리트 벽
  const concrete = plaster({ base: [196, 199, 203], rx: .35, ry: .35, amp: 15 }), arches = [-8.4, -5.1, -1.8, 1.5, 4.8, 8.1].map((x) => [x, 2.3, 3.5]);
  const side = archWall(D, arches, .34, concrete); side.position.set(W / 2 + .34, 0, 0); side.rotation.y = -Math.PI / 2; side.receiveShadow = true; scene.add(side);
  const frost = document.createElement('canvas'); frost.width = 64; frost.height = 256; { const g = frost.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#eef5ff'); q.addColorStop(.55, '#c3d3e6'); q.addColorStop(1, '#8da0b8'); g.fillStyle = q; g.fillRect(0, 0, 64, 256); }
  const frostT = new THREE.CanvasTexture(frost); frostT.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(D, H), new THREE.MeshBasicMaterial({ map: frostT }), W / 2 + .3, H / 2, 0, { ry: -Math.PI / 2, cast: false });
  for (const [x, w, h] of arches) for (const q of [-.5, 0, .5]) add(B(.04, h, .045), black, W / 2 + .26, h / 2, x + q * w * .98, { cast: false });

  // ── 정면: 붉은 벽돌 아치 + 밤거리 ─────────────────────────────
  const front = archWall(W, [[-6.4, 4.6, 3.5], [0, 5.2, 3.7], [6.4, 4.6, 3.5]], .5, brick()); front.position.set(0, 0, D / 2); front.receiveShadow = true; scene.add(front);
  const glass = add(new THREE.PlaneGeometry(W, H), new THREE.MeshPhysicalMaterial({ color: 0xbfd0d6, roughness: .04, transparent: true, opacity: .1 }), 0, H / 2, D / 2 + .3, { ry: Math.PI, cast: false }); glass.receiveShadow = false;
  for (const x of [-1.3, 0, 1.3]) add(B(.04, 2.9, .05), steel, x, 1.45, D / 2 + .28); add(B(5.2, .05, .06), steel, 0, 2.9, D / 2 + .28);
  for (const x of [-3.35, 3.35, -9.2, 9.2]) { const l = add(new THREE.CircleGeometry(.11, 24), new THREE.MeshBasicMaterial({ color: 0xffb066 }), x, .03, D / 2 - .18, { rx: -Math.PI / 2, cast: false }); l.receiveShadow = false; }
  for (const x of [-3.35, 3.35]) { const l = new THREE.PointLight(0xff9a4a, 5, 3.6, 1.6); l.position.set(x, .35, D / 2 - .35); scene.add(l); }
  const st = document.createElement('canvas'); st.width = 2048; st.height = 768;
  { const g = st.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 560); sky.addColorStop(0, '#05070d'); sky.addColorStop(1, '#1b2232'); g.fillStyle = sky; g.fillRect(0, 0, 2048, 768);
    let x = 0, k = 0; while (x < 2048) { const w = 150 + (k * 73) % 150, h = 230 + (k * 131) % 240; g.fillStyle = ['#2a1714', '#17191f', '#33201a', '#1d2028'][k % 4]; g.fillRect(x, 640 - h, w, h); for (let yy = 655 - h; yy < 520; yy += 38) for (let xx = x + 14; xx < x + w - 22; xx += 34) { g.fillStyle = Math.sin(xx * 12.9 + yy * 78) > .35 ? 'rgba(255,206,140,.8)' : 'rgba(20,24,34,.8)'; g.fillRect(xx, yy, 18, 22); } g.fillStyle = ['#ffdca8', '#dfeaff', '#ffc98a'][k % 3]; g.fillRect(x + 12, 562, w - 24, 66); x += w + 4; k++; }
    g.fillStyle = '#16181d'; g.fillRect(0, 636, 2048, 132); g.fillStyle = '#2c2f36'; g.fillRect(0, 636, 2048, 20); }
  const stT = new THREE.CanvasTexture(st); stT.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(34, 12.75), new THREE.MeshBasicMaterial({ map: stT, fog: false }), 0, 4.1, D / 2 + 9, { ry: Math.PI, cast: false });
  add(new THREE.PlaneGeometry(34, 9), new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: .8 }), 0, -.02, D / 2 + 4.95, { rx: -Math.PI / 2, cast: false });

  box(-W / 2 - .5, 0, 1, D); box(W / 2 + .5, 0, 1, D); box(0, -D / 2 - .5, W, 1); box(0, D / 2 + .5, W, 1);

  // ── 조명 ─────────────────────────────
  scene.add(new THREE.HemisphereLight(0xf4f8ff, 0xc9ccce, 1.05));
  const key = new THREE.DirectionalLight(0xf6f9ff, 1.15);
  key.position.set(2.2, 12, 3.4); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 13, bottom: -13, near: 1, far: 22 });
  key.shadow.bias = -.0003; key.shadow.normalBias = .025; key.shadow.radius = 9; scene.add(key);
  const spot = (x, z, tx, ty, tz, I, ang = .7) => { const l = new THREE.SpotLight(0xf3f7ff, I, 9, ang, .9, 1.6); l.position.set(x, H - .1, z); l.target.position.set(tx, ty, tz); scene.add(l, l.target); };
  for (const z of [-5, 2.6]) { spot(W / 2 - 2.9, z, W / 2 - .3, 1.3, z, 26, .95); spot(-W / 2 + 2.9, z, -W / 2 + .2, 1.3, z, 18, .95); }
  spot(0, 1, 0, 1.2, -1.3, 26, .5);

  // ── 오른쪽 벽: 의류 ─────────────────────
  const tops = PRODUCTS.filter((p) => p.type === 'top' || p.type === 'pants'), railX = W / 2 - .42, railY = 2.28, railLen = 16, railZ = -.4;
  // 천장에서 내려온 은색 봉
  add(new THREE.CylinderGeometry(.015, .015, railLen, 14), steel, railX, railY, railZ, { rx: Math.PI / 2 });
  for (let i = 0; i <= 6; i++) add(new THREE.CylinderGeometry(.009, .009, H - railY, 10), steel, railX, (H + railY) / 2, railZ - railLen / 2 + i * railLen / 6);
  const gap = railLen / tops.length;
  tops.forEach((p, i) => {
    const z = railZ - railLen / 2 + gap * (i + .5);
    show(p, railX, railY, z + .18, -Math.PI / 2 + .12);                                  // 정면 진열 1벌
    for (let k = 0; k < 4; k++) show(p, railX, railY, z - .28 - k * .062, Math.sin(i * 7 + k * 3) * .07); // 옆으로 걸린 여러 벌
  });
  // 하단 벤치 + 접은 옷
  add(B(.6, .05, railLen, .008), steel, W / 2 - .36, .47, railZ); for (let i = 0; i <= 6; i++) add(B(.5, .445, .012), steelV, W / 2 - .36, .222, railZ - railLen / 2 + .1 + i * (railLen - .2) / 6);
  tops.forEach((p, i) => { const z = railZ - railLen / 2 + gap * (i + .5); for (const q of [-1, 1]) show(p, W / 2 - .36, .495, z + q * .22, -Math.PI / 2 + q * .03, 1, buildFolded(p, 3 + (i + (q > 0 ? 1 : 0)) % 3)); });
  box(W / 2 - .36, railZ, .78, railLen);

  // ── 왼쪽 벽: 신발 ─────────────────────
  const shoes = PRODUCTS.filter((p) => p.type === 'shoes'), shelfX = -W / 2 + .2, rows = [.62, 1.24, 1.86], cols = [-4.5, -1.5, 1.5, 4.5].map((z) => z * .98 - .4), SL = 11.9;
  for (const y of [...rows, 2.5]) { add(B(.38, .014, SL), steel, shelfX, y + .01, -.4); add(B(.012, .006, SL - .1), glow, shelfX - .16, y - .004, -.4, { cast: false }); }
  for (let i = 0; i <= 4; i++) add(B(.02, 2.5, .012), steelV, -W / 2 + .02, 1.35, -.4 - SL / 2 + i * SL / 4);
  shoes.forEach((p, i) => rows.forEach((y, r) => { for (let k = 0; k < 2; k++) { const q = shoes[(i + (r % 2)) % shoes.length]; show(q, shelfX + .02, y + .018, cols[i] + (k - .5) * 1.4, Math.PI / 2 + (k % 2 ? .35 : -.5), 1); } }));
  box(shelfX + .02, -.4, .5, SL);

  // ── 중앙 테이블: 캡 / 가방 + 접은 옷 ─────────────────────
  // 유리 상판 + 삼각 날개 다리
  const leg = new THREE.ExtrudeGeometry(new THREE.Shape([[-.2, .86], [.2, .86], [.055, .5], [.02, 0], [-.02, 0], [-.055, .5]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: .012, bevelEnabled: false });
  const table = (x, z) => { pane(2.3, .018, 1.05, x, .874, z); pane(2.0, .014, .8, x, .303, z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const r of [0, 1.25]) add(leg, steel, x + sx * .9, 0, z + sz * .34, { ry: r + sx * sz * .5 }); box(x, z, 2.1, 1.0); };
  const tx = 1.1, tz = .8; table(-1.9 - tx, 4.4 + tz); table(1.9 + tx, 4.4 + tz);
  const id = (k) => productById[k];
  PRODUCTS.filter((p) => p.type === 'cap').forEach((p, i) => { const x = -2.6 - tx + i * .7; add(new THREE.CylinderGeometry(.075, .08, .1, 28), steelV, x, .935, 4.62 + tz); show(p, x, .975, 4.62 + tz, .35); });
  [['tee-ivr', -2.65], ['tee-cob', -1.9], ['hd-gry', -1.15]].forEach(([k, x], i) => show(id(k), x - tx, .885, 4.12 + tz, .04 * (i - 1), 1, buildFolded(id(k), 5 - i)));
  PRODUCTS.filter((p) => p.type === 'bag').forEach((p, i) => { add(B(.4, .06, .24, .01), white, 1.45 + tx + i * .85, .915, 4.55 + tz); show(p, 1.45 + tx + i * .85, 1.045, 4.55 + tz, -.2 + i * .4); });
  [['jk-olv', 1.1], ['pt-khk', 1.9], ['pt-blk', 2.7]].forEach(([k, x], i) => show(id(k), x + tx, .885, 4.08 + tz, .05 * (i - 1), 1, buildFolded(id(k), 3 + i)));
  for (const [x, k] of [[-2.4, 'hd-blk'], [-1.4, 'hd-red'], [1.4, 'jk-blk'], [2.4, 'tee-ivr']]) show(id(k), x + Math.sign(x) * tx, .315, 4.4 + tz, .03, 1, buildFolded(id(k), 5));

  // ── 이동식 행거 2개 ─────────────────────
  const rack = (x, z, list) => {
    const L = 1.7; for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.012, .012, 1.62, 12), steel, x + s * L / 2, .83, z); add(B(.03, .03, .55), steel, x + s * L / 2, .03, z); }
    add(new THREE.CylinderGeometry(.012, .012, L, 12), steel, x, 1.64, z, { rz: Math.PI / 2 }); pane(L, .014, .4, x, .2, z);
    list.forEach((k, i) => show(id(k), x - L / 2 + .16 + i * (L - .32) / (list.length - 1), 1.64, z, Math.PI / 2 + Math.sin(i * 5) * .12));
    box(x, z, L + .1, .6);
  };
  rack(-3.9, -1.6, ['hd-gry', 'hd-blk', 'hd-red', 'tee-ivr', 'tee-cob', 'jk-blk', 'jk-olv']);
  rack(3.9, -1.6, ['jk-olv', 'jk-blk', 'hd-blk', 'hd-gry', 'tee-cob', 'tee-ivr', 'hd-red']);

  // ── 마네킹 단 ─────────────────────
  const ped = add(new RoundedBoxGeometry(3.6, .16, 1.7, 3, .02), white, 0, .08, -1.4); box(0, -1.4, 3.6, 1.7);

  // ── 뒷벽: 대형 스크린 ─────────────────────
  const SW = 8.6, SH = 3.8, sc = document.createElement('canvas'); sc.width = 2048; sc.height = 905; const sg = sc.getContext('2d');
  const screenT = new THREE.CanvasTexture(sc); screenT.colorSpace = THREE.SRGBColorSpace; screenT.anisotropy = 8;
  /** 스크린에 모델 착용 사진을 건다. images: 위아래가 뒤집힌 ImageBitmap */
  function setCampaign(images = []) {
    const q = sg.createLinearGradient(0, 0, 2048, 905); q.addColorStop(0, '#8fd0f5'); q.addColorStop(.5, '#d8efff'); q.addColorStop(1, '#5aa5e6'); sg.globalCompositeOperation = 'source-over'; sg.fillStyle = q; sg.fillRect(0, 0, 2048, 905);
    sg.globalCompositeOperation = 'multiply'; const n = images.length; images.forEach((im, i) => { const h = 1060 + (i % 2) * 260, w = h * im.width / im.height, x = 2048 * (i + .5) / n - w / 2; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.translate(0, h); g.scale(1, -1); g.drawImage(im, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighten'; const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, '#fff'); e.addColorStop(.22, 'rgba(255,255,255,0)'); e.addColorStop(.78, 'rgba(255,255,255,0)'); e.addColorStop(1, '#fff'); g.fillStyle = e; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'color-dodge'; g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, w, h); sg.drawImage(c, x, -30 - (i % 2) * 60); });
    sg.globalCompositeOperation = 'source-over'; if (!n) { sg.fillStyle = '#fff'; sg.font = '900 200px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Helvetica Neue", Arial, sans-serif'; sg.textAlign = 'center'; sg.fillText('옷입히기.com', 1024, 530); } screenT.needsUpdate = true;
  }
  setCampaign(); const SX = -1.3;
  const screen = add(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: screenT }), SX, SH / 2 + .14, -D / 2 + .07, { cast: false }); screen.receiveShadow = false; add(B(SW + .06, SH + .06, .05), black, SX, SH / 2 + .14, -D / 2 + .035);
  // 공 위에 기울어 얹힌 검은 삼각판
  { const g = new THREE.Group(); g.position.set(SX - .5, .03, -D / 2 + 2.3); scene.add(g); add(new THREE.SphereGeometry(.42, 48, 32), glossBlack, -.5, .42, 0, { parent: g });
    const w = new THREE.ExtrudeGeometry(new THREE.Shape([[-2.3, -.62], [2.9, .1], [-2.3, .85]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: .07, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 }); add(w, black, 0, .74, 0, { parent: g, rx: -Math.PI / 2 }).rotation.set(-Math.PI / 2 + .42, -.17, 0, 'ZYX'); box(SX - .4, -D / 2 + 2.3, 4.6, 1.2); }
  // 포털: 가장자리가 청록으로 번지는 검은 타원
  const portal = new THREE.Group(); portal.position.set(4.3, 0, -D / 2 + 1.25); portal.rotation.y = -.35;
  { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), q = g.createRadialGradient(256, 256, 0, 256, 256, 256); for (const [t, v] of [[0, 'rgba(2,3,6,1)'], [.62, 'rgba(3,8,12,1)'], [.76, 'rgba(8,58,70,.98)'], [.87, 'rgba(70,170,184,.72)'], [.95, 'rgba(200,240,246,.35)'], [1, 'rgba(255,255,255,0)']]) q.addColorStop(t, v); g.fillStyle = q; g.fillRect(0, 0, 512, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }); for (const [z, k] of [[0, 1], [.16, .97]]) { const d = add(new THREE.PlaneGeometry(1.25 * k, 2.9 * k), m, 0, 1.72, z, { parent: portal, cast: false }); d.receiveShadow = false; }
    for (const [z, k] of [[-.1, 1.12], [.28, 1.2]]) { const r = add(new THREE.TorusGeometry(1, .008, 10, 96), steel, 0, 1.72, z, { parent: portal }); r.scale.set(.56 * k, 1.3 * k, 1); }
    add(B(.34, .05, .7, .01), steel, 0, .03, .08, { parent: portal }); for (const s of [-1, 1]) add(B(.02, .62, .1), steelV, s * .12, .32, .08, { parent: portal, rz: s * .12 }); box(4.3, -D / 2 + 1.25, 1.1, .8); }
  // 계산대
  add(B(2.5, .95, .7), panels(5), -7.75, .475, -9.0); add(B(2.6, .03, .8), steel, -7.75, .965, -9.0); add(B(.3, .2, .012, .004), black, -7.2, 1.13, -8.98, { rx: -.3, ry: Math.PI }); add(B(.1, .05, .1), black, -7.2, 1.0, -9.0); box(-7.75, -9.0, 2.6, .8);
  const sign = add(new THREE.PlaneGeometry(2.8, .7), new THREE.MeshBasicMaterial({ map: textTexture('옷입히기.com', { color: '#101114', font: '900 140px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Helvetica Neue", Arial, sans-serif' }), transparent: true }), -7.75, 2.75, -D / 2 + .02, { cast: false }); sign.receiveShadow = false;
  const sub = add(new THREE.PlaneGeometry(2.2, .27), new THREE.MeshBasicMaterial({ map: textTexture('SEOUL · SEONGSU', { color: '#4b525b', font: '500 80px "Helvetica Neue", Arial', letter: 22 }), transparent: true }), -7.75, 2.36, -D / 2 + .02, { cast: false }); sub.receiveShadow = false;

  // ── 피팅 존: 거울 + 빛나는 구슬 ─────────────────────
  const fx = 7.2, fz = -D / 2;
  const mirror = new Reflector(new THREE.PlaneGeometry(1.7, 2.5), { textureWidth: 1400, textureHeight: 2048, color: 0xd8d8d8, clipBias: .003, multisample: 4 });
  mirror.position.set(fx, 1.38, fz + .09); scene.add(mirror);
  for (const s of [-1, 1]) add(B(.03, 2.56, .07), steel, fx + s * .865, 1.38, fz + .06); for (const y of [.115, 2.645]) add(B(1.76, .03, .07), steel, fx, y, fz + .06);
  const sgn = add(new THREE.PlaneGeometry(1.5, .2), new THREE.MeshBasicMaterial({ map: textTexture('FITTING ROOM', { color: '#101114', font: '600 88px "Helvetica Neue", Arial', letter: 20 }), transparent: true }), fx, 2.86, fz + .02, { cast: false }); sgn.receiveShadow = false;
  const orbCols = [0x7a5cff, 0x2fb7ff, 0x39d9c0, 0xff4f9a, 0xffb02e, 0x2746ff, 0xff6a3d];
  orbCols.slice(0, 5).forEach((c, i) => { const x = fx - 1.5 + i * .75, y = 3.45; add(new THREE.CylinderGeometry(.018, .018, .16, 12), black, x, y, fz + .08, { rx: Math.PI / 2 }); orb(scene, c, x, y, fz + .22, .085); });
  for (const [x, z] of [[9.2, -9.6], [9.2, -8.7]]) { add(new THREE.CylinderGeometry(.36, .36, .42, 6), fabric(0x17181c, { roughness: 1 }), x, .21, z); box(x, z, .7, .7); }
  add(new THREE.CylinderGeometry(1.1, 1.1, .012, 64), new THREE.MeshPhysicalMaterial({ color: 0xf6f8fa, roughness: .12, clearcoat: 1 }), fx, .008, fz + 1.75, { cast: false });

  // 실제 상품(사진) 진열 위치 (realMerch.js 에서 사용)
  const slots = {
    rail: Array.from({ length: 12 }, (_, i) => ({ pos: new THREE.Vector3(railX, railY, railZ - railLen / 2 + railLen / 12 * (i + .5)), rotY: -Math.PI / 2 })),
    shelf: rows.slice(0, 3).flatMap((y) => cols.map((z) => ({ pos: new THREE.Vector3(shelfX + .04, y + .018, z), rotY: Math.PI / 2 }))),
    tableL: [-3.7, -3, -2.3].map((x) => ({ pos: new THREE.Vector3(x, .885, 4.4 + tz), rotY: 0 })),
    tableR: [2.3, 3, 3.7].map((x) => ({ pos: new THREE.Vector3(x, .885, 4.4 + tz), rotY: 0 })),
  };
  // 실물 크기 모델 사진 패널 위치 [x, z, 회전]
  const lookbook = [[-6.7, 2.3, .42], [6.5, 1.9, -.42], [-6.7, -4.9, .42], [6.5, -4.6, -.42], [-W / 2 + .12, 7.9, Math.PI / 2], [-W / 2 + .12, 9.95, Math.PI / 2], [-W / 2 + .12, -7.75, Math.PI / 2]];
  function applyBrandTheme({ brand = '' } = {}) { if (!brand) return; sub.material.map = textTexture(brand.toUpperCase() + ' COLLECTION', { color: '#4b525b', font: '500 58px "Helvetica Neue", Arial', letter: 8 }); sub.material.needsUpdate = true; }

  const displays = instanceDisplays(scene, interactables); mergeStatic(scene, mergeGeometries); scene.add(portal);
  const swim = turtle(orbCols); swim.position.set(.2, 3.25, 2.2); scene.add(swim);
  const tick = (t, show = true) => { swim.visible = show; swim.position.y = 3.25 + Math.sin(t * .5) * .08; swim.rotation.set(.95 + Math.sin(t * .4) * .06, Math.PI - .55 + Math.sin(t * .17) * .2, Math.sin(t * .33) * .08); swim.userData.fins.forEach((f, i) => { f.rotation.z = f.userData.z + Math.sin(t * 1.1 + (i > 1 ? 1.4 : 0)) * .22 * f.userData.s; }); };
  return {
    displays, colliders, interactables, mirror, slots, lookbook, applyBrandTheme, setCampaign, tick,
    mannequinSpots: [new THREE.Vector3(-.8, .16, -1.5), new THREE.Vector3(.8, .16, -1.4)],
    // 직원 자리: 입구 왼쪽, 들어오는 손님 쪽을 보고 서 있음 (staffAvatar.js)
    staffSpot: { pos: new THREE.Vector3(-1.7, 0, 6.5), rotY: Math.atan2(1.7, 2.2) },
    entrance: new THREE.Vector3(0, 0, 9.2), fittingSpot: new THREE.Vector3(fx, .012, fz + 1.75), ped, mannequins: [],
  };
}
