import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { noiseTexture, textTexture, metal, plastic } from './materials.js';
import { PRODUCTS, buildDisplay } from './products.js';

export const W = 22, D = 30, H = 5; // 매장 크기 (m)

export function buildStore(scene) {
  const colliders = [];   // XZ 평면 AABB
  const interactables = []; // 클릭 가능한 상품 오브젝트 (데모 상품)
  const box = (x, z, w, d) => colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  // ── 바닥 / 벽 / 천장 ─────────────────────────────
  const floorTex = noiseTexture({ base: '#8a8a88', spread: 18, repeat: 4, specks: 2500 });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wallTex = noiseTexture({ base: '#e9e6e0', spread: 8, repeat: 2 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  const darkWall = new THREE.MeshStandardMaterial({ map: noiseTexture({ base: '#2a2a2c', spread: 10, repeat: 2 }), roughness: 0.9 });
  const wall = (w, h, mat, pos, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.copy(pos); m.rotation.y = rotY; m.receiveShadow = true; scene.add(m); return m;
  };
  wall(D, H, wallMat, new THREE.Vector3(-W / 2, H / 2, 0), Math.PI / 2);
  wall(D, H, wallMat, new THREE.Vector3(W / 2, H / 2, 0), -Math.PI / 2);
  wall(W, H, darkWall, new THREE.Vector3(0, H / 2, -D / 2), 0);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  // 바닥 몰딩
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, D), plastic(0x222222, 0.6));
    b.position.set(s * (W / 2 - 0.02), 0.06, 0); scene.add(b);
  }
  // 정면: 유리 쇼윈도 + 프레임
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshPhysicalMaterial({ color: 0x9fb4c0, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.18, metalness: 0.2 }));
  glass.position.set(0, H / 2, D / 2); glass.rotation.y = Math.PI; scene.add(glass);
  const frameMat = metal(0x1c1c1c, 0.4);
  for (let x = -W / 2; x <= W / 2 + 0.01; x += W / 6) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, H, 0.08), frameMat); f.position.set(x, H / 2, D / 2); scene.add(f);
  }
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, 0.1), frameMat); fTop.position.set(0, 3.2, D / 2); scene.add(fTop);
  // 바깥 거리 (밤)
  const street = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.6 }));
  street.rotation.x = -Math.PI / 2; street.position.set(0, -0.01, D / 2 + 15); scene.add(street);
  for (let i = -3; i <= 3; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    lamp.position.set(i * 8, 4.5, D / 2 + 9); scene.add(lamp);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5), frameMat); pole.position.set(i * 8, 2.25, D / 2 + 9); scene.add(pole);
  }

  // 벽/외곽 충돌
  box(-W / 2 - 0.5, 0, 1, D); box(W / 2 + 0.5, 0, 1, D); box(0, -D / 2 - 0.5, W, 1); box(0, D / 2 + 0.5, W, 1);

  // ── 조명 ─────────────────────────────
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x303034, 0.55));
  const key = new THREE.DirectionalLight(0xfff1df, 1.1);
  key.position.set(4, 12, 6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 16, bottom: -16, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  // 천장 라인 조명 (발광 바)
  const barMat = new THREE.MeshBasicMaterial({ color: 0xfff6e8 });
  for (const x of [-6, 0, 6]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, D - 4), barMat);
    bar.position.set(x, H - 0.03, 0); scene.add(bar);
  }
  const spot = (x, y, z, tx, ty, tz, intensity = 30, color = 0xffe7c4) => {
    const s = new THREE.SpotLight(color, intensity, 12, 0.55, 0.6, 1.6);
    s.position.set(x, y, z); s.target.position.set(tx, ty, tz);
    scene.add(s, s.target);
  };
  spot(7.5, 4.8, -4, 10.5, 1.4, -4); spot(7.5, 4.8, 4, 10.5, 1.4, 4);
  spot(-7.5, 4.8, -4, -10.5, 1.4, -4); spot(-7.5, 4.8, 4, -10.5, 1.4, 4);
  spot(0, 4.8, -4, 0, 1, -4, 45); spot(-3, 4.8, 3, -3, 0.9, 3, 25); spot(3, 4.8, 3, 3, 0.9, 3, 25);
  const neonLight = new THREE.PointLight(0xff3344, 8, 9, 1.5); neonLight.position.set(0, 3.6, -D / 2 + 1.2); scene.add(neonLight);

  // ── 네온 사인 (뒷벽) ─────────────────────────────
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75),
    new THREE.MeshBasicMaterial({ map: textTexture('NOVA DEPT.', { glow: '#ff2a3a', color: '#ffe6e8', font: 'italic 900 170px "Helvetica Neue", Arial', letter: 4 }), transparent: true, toneMapped: false }));
  neon.position.set(0, 3.7, -D / 2 + 0.02); scene.add(neon);
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.5),
    new THREE.MeshBasicMaterial({ map: textTexture('SEOUL · FW26 DROP', { color: '#d9d9d9', font: '600 90px "Helvetica Neue", Arial', letter: 24 }), transparent: true }));
  sub.position.set(0, 2.75, -D / 2 + 0.02); scene.add(sub);

  // ── 진열: 오른쪽 벽 행거 레일 (상의/하의) ─────────────────────
  const railMat = metal(0xd0d0d0, 0.2);
  const hanging = PRODUCTS.filter((p) => p.type === 'top' || p.type === 'pants');
  const railLen = 11;
  const railX = W / 2 - 0.55;
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, railLen, 12), railMat);
  rail.rotation.x = Math.PI / 2; rail.position.set(railX, 1.95, 0); scene.add(rail);
  for (const z of [-railLen / 2, railLen / 2]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), railMat);
    arm.rotation.z = Math.PI / 2; arm.position.set(railX + 0.27, 1.95, z); scene.add(arm);
  }
  hanging.forEach((p, i) => {
    const o = buildDisplay(p);
    o.position.set(railX, 1.97, -railLen / 2 + 0.4 + i * 0.75);
    o.rotation.y = -Math.PI / 2;
    scene.add(o); interactables.push(o);
  });
  box(railX, 0, 1.0, railLen);
  // 레일 아래 바닥 단
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.12, railLen, 2, 0.03), plastic(0x2a2a2a, 0.5));
  plinth.position.set(railX + 0.05, 0.06, 0); plinth.receiveShadow = true; scene.add(plinth);

  // ── 진열: 왼쪽 벽 스니커즈 선반 ─────────────────────
  const shoes = PRODUCTS.filter((p) => p.type === 'shoes');
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 });
  const shelfGlow = new THREE.MeshBasicMaterial({ color: 0xfff3e0 });
  const shelfX = -W / 2 + 0.3;
  const rows = [1.0, 1.55, 2.1];
  const cols = [-4.5, -1.5, 1.5, 4.5];
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.4, 11), new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.6 }));
  panel.position.set(-W / 2 + 0.03, 1.6, 0); scene.add(panel);
  for (const y of rows) {
    for (const z of cols) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 1.4), shelfMat);
      sh.position.set(shelfX, y, z); sh.castShadow = sh.receiveShadow = true; scene.add(sh);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 1.35), shelfGlow);
      led.position.set(shelfX + 0.19, y - 0.02, z); scene.add(led);
    }
  }
  shoes.forEach((p, i) => {
    // 각 상품을 중간 줄에 크게, 나머지 줄엔 장식용 사본
    const z = cols[i % cols.length];
    const o = buildDisplay(p);
    o.position.set(shelfX + 0.02, rows[1] + 0.015, z);
    o.rotation.y = Math.PI / 2 - 0.35; o.scale.setScalar(1.25);
    scene.add(o); interactables.push(o);
    for (const y of [rows[0], rows[2]]) {
      const c = buildDisplay(p); c.position.set(shelfX + 0.02, y + 0.015, z); c.rotation.y = Math.PI / 2 + 0.3;
      scene.add(c); interactables.push(c);
    }
  });
  box(-W / 2 + 0.35, 0, 0.7, 11);

  // ── 중앙 테이블: 캡 / 가방 ─────────────────────
  const tableTop = new THREE.MeshPhysicalMaterial({ color: 0x3b2a1f, roughness: 0.45, clearcoat: 0.4 });
  const makeTable = (x, z) => {
    const t = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.08, 1.2, 3, 0.02), tableTop);
    t.position.set(x, 0.86, z); t.castShadow = t.receiveShadow = true; scene.add(t);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.82, 0.9), new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.5 }));
    base.position.set(x, 0.41, z); base.castShadow = base.receiveShadow = true; scene.add(base);
    box(x, z, 2.4, 1.2);
  };
  makeTable(-3, 3); makeTable(3, 3);
  PRODUCTS.filter((p) => p.type === 'cap').forEach((p, i) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.06, 0.22, 12), metal(0xbbbbbb));
    const x = -3.75 + i * 0.75;
    stand.position.set(x, 1.01, 3); scene.add(stand);
    const o = buildDisplay(p); o.position.set(x, 1.12, 3); o.rotation.y = 0.4; o.scale.setScalar(1.5);
    scene.add(o); interactables.push(o);
  });
  PRODUCTS.filter((p) => p.type === 'bag').forEach((p, i) => {
    const o = buildDisplay(p); o.position.set(2.4 + i * 1.1, 0.99, 3); o.rotation.y = -0.25 + i * 0.5; o.scale.setScalar(1.2);
    scene.add(o); interactables.push(o);
  });

  // ── 센터 마네킹 (히어로 아이템) ─────────────────────
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.25, 48), new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.2, clearcoat: 1 }));
  ped.position.set(0, 0.125, -4); ped.castShadow = ped.receiveShadow = true; scene.add(ped);
  box(0, -4, 1.6, 1.6);

  // ── 계산대 ─────────────────────
  const counter = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.05, 0.9, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: 0xe8e4dc, roughness: 0.3, clearcoat: 0.6 }));
  counter.position.set(-7, 0.525, -11); counter.castShadow = counter.receiveShadow = true; scene.add(counter);
  const reg = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.3, 0.3, 2, 0.03), plastic(0x111111, 0.3));
  reg.position.set(-7.6, 1.2, -11); scene.add(reg);
  const cLogo = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: textTexture('NOVA', { color: '#c81d25', font: '900 170px "Helvetica Neue", Arial', letter: 10 }), transparent: true }));
  cLogo.position.set(-7, 0.6, -10.54); scene.add(cLogo);
  box(-7, -11, 3.2, 0.9);

  // ── 피팅 존: 거울 ─────────────────────
  const mirror = new Reflector(new THREE.PlaneGeometry(2.4, 2.8), {
    textureWidth: 1024, textureHeight: 1024, color: 0xc8c8c8, clipBias: 0.003,
  });
  mirror.position.set(6.5, 1.45, -D / 2 + 0.06); scene.add(mirror);
  const mFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 0.06), metal(0x111111, 0.4));
  mFrame.position.set(6.5, 1.45, -D / 2 + 0.02); scene.add(mFrame);
  const fitSign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.35), new THREE.MeshBasicMaterial({ map: textTexture('FITTING MIRROR', { color: '#ffffff', font: '700 90px "Helvetica Neue", Arial', letter: 18 }), transparent: true }));
  fitSign.position.set(6.5, 3.15, -D / 2 + 0.05); scene.add(fitSign);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(6.5, 0.005, -12.5); rug.receiveShadow = true; scene.add(rug);
  spot(6.5, 4.8, -11, 6.5, 1, -13, 35, 0xfff1e0);

  // 화분 (분위기)
  for (const [x, z] of [[-9.5, 13], [9.5, 13], [-9.5, -13.5]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.6, 24), plastic(0x1b1b1b, 0.6));
    pot.position.set(x, 0.3, z); pot.castShadow = true; scene.add(pot);
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2f5a2c, roughness: 0.8 }));
      leaf.position.set(x + (Math.random() - 0.5) * 0.5, 0.9 + Math.random() * 0.9, z + (Math.random() - 0.5) * 0.5);
      leaf.scale.set(1, 1.4, 0.4); leaf.rotation.y = Math.random() * 3; leaf.castShadow = true; scene.add(leaf);
    }
    box(x, z, 0.7, 0.7);
  }

  // 실제 상품 진열 위치 (realMerch.js 에서 사용)
  const slots = {
    rail: Array.from({ length: 12 }, (_, i) => ({ pos: new THREE.Vector3(railX, 1.95, -railLen / 2 + 0.5 + i * ((railLen - 1) / 11)), rotY: -Math.PI / 2 })),
    shelf: rows.flatMap((y) => cols.map((z) => ({ pos: new THREE.Vector3(shelfX + 0.02, y + 0.015, z), rotY: Math.PI / 2 }))),
    tableL: [-3.75, -3, -2.25].map((x) => ({ pos: new THREE.Vector3(x, 0.9, 3), rotY: 0 })),
    tableR: [2.25, 3, 3.75].map((x) => ({ pos: new THREE.Vector3(x, 0.9, 3), rotY: 0 })),
  };
  // 브랜드 무드 적용 (로고 복제 없이 색감·공간 연출만): 화이트 갤러리 + 시그니처 블루 포인트
  function applyBrandTheme({ brand = '', accent = 0x1f3fd1 } = {}) {
    const acc = new THREE.Color(accent);
    darkWall.map = noiseTexture({ base: '#f1f0ec', spread: 6, repeat: 2 }); darkWall.needsUpdate = true;
    ceil.material.color.set(0xf3f3f1);
    barMat.color.set(0xffffff);
    neonLight.color.copy(acc); neonLight.intensity = 6;
    neon.material.map = textTexture('NOVA DEPT.', { glow: '#' + acc.getHexString(), color: '#ffffff', font: 'italic 900 170px "Helvetica Neue", Arial', letter: 4 });
    neon.material.needsUpdate = true;
    sub.material.map = textTexture(brand ? `${brand.toUpperCase()} — COLLECTION` : 'COLLECTION', { color: '#' + acc.getHexString(), font: '700 90px "Helvetica Neue", Arial', letter: 20 });
    sub.material.needsUpdate = true;
    const blue = new THREE.MeshStandardMaterial({ color: acc, roughness: 0.35 });
    // 바닥 블루 라인 + 마네킹 블루 단 + 설치물 블록
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, D - 2), new THREE.MeshBasicMaterial({ color: acc }));
    line.rotation.x = -Math.PI / 2; line.position.set(0, 0.004, 0); scene.add(line);
    ped.material = blue;
    for (const [x, z, w, h, d] of [[-6.5, -4.5, 0.6, 1.6, 0.6], [6.2, 8.5, 1.2, 0.45, 1.2], [-6.2, 9.5, 0.45, 2.4, 0.45]]) {
      const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.04), blue);
      b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
      box(x, z, w + 0.1, d + 0.1);
    }
    // 블루 천장 라인 조명
    for (const x of [-9, 9]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, D - 4), new THREE.MeshBasicMaterial({ color: acc }));
      bar.position.set(x, H - 0.03, 0); scene.add(bar);
    }
    scene.background = new THREE.Color(0xdfe3ea);
  }
  return { colliders, interactables, mirror, slots, applyBrandTheme, mannequinSpot: new THREE.Vector3(0, 0.25, -4) };
}
