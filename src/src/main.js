import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStore, W, D } from './store.js';
import { RealAvatar } from './realAvatar.js';
import { productById, setHighlight, won, priceText } from './products.js';
import { loadRealMerch, proxied } from './realMerch.js';
import { createFittingRoom } from './fitting.js';
import { initManage } from './manage.js';
initManage();

// ── 렌더러 / 씬 ─────────────────────────────
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07080b);
scene.fog = new THREE.Fog(0x07080b, 25, 60);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
camera.layers.enable(0);

const { colliders, interactables, mirror, slots, mannequinSpot, applyBrandTheme } = buildStore(scene);
const demoObjects = [...interactables];

// ── 플레이어 ─────────────────────────────
const AVATAR_LAYER = 1;
let player = null;          // RealAvatar (입장 시 생성)
const avatars = {};         // 성별별 캐시
// 거울에는 1인칭에서도 내 아바타가 보이게
mirror.getReflectionCamera(camera).layers.enableAll();

// 센터 마네킹: 여성 아바타에 히어로 코디
let mannequin = null;
RealAvatar.create('female').then((m) => {
  mannequin = m;
  ['jk-olv', 'pt-blk', 'sn-trl', 'cp-blk'].forEach((id) => m.wear(productById[id]));
  m.setHeight(172);
  m.root.position.copy(mannequinSpot); m.root.rotation.y = 0.35;
  m.root.userData.productId = 'jk-olv';
  scene.add(m.root); interactables.push(m.root);
});

async function getAvatar(key) {
  if (!avatars[key]) {
    const a = await RealAvatar.create(key);
    a.setLayer(AVATAR_LAYER);
    avatars[key] = a;
  }
  return avatars[key];
}

const state = {
  yaw: 0, pitch: -0.05, thirdPerson: false, locked: false, started: false,
  keys: {}, vel: new THREE.Vector3(), speed: 0,
  focus: null, current: null, sizeIdx: 0,
  cart: [],
};

// ── 입력 ─────────────────────────────
const $ = (id) => document.getElementById(id);
addEventListener('keydown', (e) => {
  state.keys[e.code] = true;
  if (!state.locked) return;
  if (e.code === 'KeyV') setThirdPerson(!state.thirdPerson);
  if (e.code === 'KeyE') tryOn();
  if (e.code === 'KeyC') addToCart();
  if (e.code === 'KeyF') openFitting();
  if (e.code === 'KeyB') openBuy();
  if (/^Digit[1-4]$/.test(e.code)) { state.sizeIdx = +e.code.slice(5) - 1; renderProduct(); }
});
addEventListener('keyup', (e) => { state.keys[e.code] = false; });
addEventListener('mousemove', (e) => {
  if (!state.locked) return;
  state.yaw -= e.movementX * 0.0022;
  state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * 0.0022, -1.2, 1.1);
});
canvas.addEventListener('click', () => { if (state.started && !state.locked) canvas.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
  state.locked = document.pointerLockElement === canvas;
  if (!state.locked && state.started && !state.fittingOpen) { $('intro').classList.remove('hidden'); $('enter').textContent = '계속하기'; }
});

function setThirdPerson(on) {
  state.thirdPerson = on;
  if (on) camera.layers.enable(AVATAR_LAYER); else camera.layers.disable(AVATAR_LAYER);
  $('mode').textContent = on ? '3인칭' : '1인칭';
}
setThirdPerson(false);

// ── 입장 화면 ─────────────────────────────
let gender = 'male';
document.querySelectorAll('#gender button').forEach((b) => b.addEventListener('click', () => {
  gender = b.dataset.g;
  document.querySelectorAll('#gender button').forEach((x) => x.classList.toggle('on', x === b));
  $('height').value = gender === 'male' ? 175 : 163;
}));
$('enter').addEventListener('click', async () => {
  const h = THREE.MathUtils.clamp(+$('height').value || 175, 140, 210);
  const build = +$('build').value;
  $('enter').disabled = true; $('enter').textContent = '아바타 불러오는 중…';
  const next = await getAvatar(gender);
  if (player !== next) {
    const prevPos = player ? player.root.position.clone() : new THREE.Vector3(0, 0, D / 2 - 3);
    const prevWorn = player ? Object.values(player.worn).filter(Boolean) : [];
    if (player) scene.remove(player.root);
    player = next;
    player.root.position.copy(prevPos);
    prevWorn.forEach((p) => player.wear(p));
    scene.add(player.root);
  }
  player.setHeight(h); player.setBuild(build);
  renderWearing();
  state.started = true;
  $('enter').disabled = false;
  $('intro').classList.add('hidden');
  $('hud').classList.remove('hidden');
  canvas.requestPointerLock();
  toast(`${player.preset.label} · 키 ${h}cm 아바타로 입장했어요`);
});

// ── 상품 상호작용 ─────────────────────────────
const ray = new THREE.Raycaster();
ray.layers.set(0);
const center = new THREE.Vector2(0, 0);

function findProduct(obj) {
  while (obj) { if (obj.userData.productId) return obj; obj = obj.parent; }
  return null;
}

function updateFocus() {
  ray.setFromCamera(center, camera);
  ray.far = state.thirdPerson ? 6.5 : 3.6;
  const hit = ray.intersectObjects(interactables, true)[0];
  let target = hit ? findProduct(hit.object) : null;
  if (target && hit.point.distanceTo(player.root.position) > 3.8) target = null;
  if (target !== state.focus) {
    if (state.focus) setHighlight(state.focus, false);
    state.focus = target;
    if (target) {
      setHighlight(target, true);
      const p = productById[target.userData.productId];
      if (p !== state.current) { state.current = p; state.sizeIdx = recommendedSizeIdx(p); renderProduct(); }
    }
    $('cross').classList.toggle('on', !!target);
  }
}

function recommendedSizeIdx(p) {
  const h = player.heightCm;
  if (p.sizes.length === 1) return 0;
  if (p.type === 'shoes') return h < 165 ? 0 : h < 175 ? 1 : h < 184 ? 2 : 3;
  return h < 165 ? 0 : h < 176 ? 1 : h < 185 ? 2 : 3;
}

function renderProduct() {
  const p = state.current; if (!p) return;
  $('product').classList.remove('hidden');
  $('pName').textContent = p.name;
  $('pColor').textContent = p.colorName || '';
  $('pBrand').textContent = p.brand || (p.mallName ? '' : 'NOVA DEPT.');
  $('pMall').textContent = p.mallName ? `${p.mallName} 판매 중` : '';
  $('pImg').classList.toggle('on', !!p.image);
  if (p.image) $('pImg').src = proxied(p.image);
  const mshot = p.modelImages?.[0];
  $('pModel').classList.toggle('on', !!mshot);
  if (mshot) $('pModel').src = proxied(mshot);
  $('pPrice').textContent = priceText(p);
  const rec = recommendedSizeIdx(p);
  $('pSizes').innerHTML = p.sizes.map((s, i) => `<span class="${i === state.sizeIdx ? 'on' : ''}">${s}</span>`).join('');
  $('pRec').textContent = p.sizes.length > 1 ? `키 ${player.heightCm}cm 기준 추천 사이즈: ${p.sizes[rec]}` : '';
}

function tryOn() {
  const p = state.current;
  if (!p) return toast('상품을 바라보고 E를 눌러주세요');
  player.wear(p);
  renderWearing();
  if (!state.thirdPerson) setThirdPerson(true);
  toast(`${p.name.slice(0, 24)} 3D 착용 · 실사로 보려면 F`);
}

function addToCart() {
  const p = state.current; if (!p) return;
  state.cart.push({ ...p, size: p.sizes[state.sizeIdx] });
  $('cartCount').textContent = state.cart.length;
  $('cartTotal').textContent = won(state.cart.reduce((a, b) => a + b.price, 0));
  toast(`장바구니에 담았어요 · ${p.name} ${p.sizes[state.sizeIdx]}`);
}

function renderWearing() {
  const labels = { top: '상의', pants: '하의', cap: '모자', shoes: '신발', bag: '가방' };
  const items = Object.entries(player.worn).filter(([, v]) => v);
  const total = items.reduce((a, [, v]) => a + v.price, 0);
  $('wearing').innerHTML = items.length
    ? '착용 중<br>' + items.map(([k, v]) => `${labels[k]} · ${v.name}`).join('<br>') + `<br><b style="color:#fff">코디 합계 ${won(total)}</b>`
    : '';
}

let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ── 이동 / 충돌 ─────────────────────────────
const RADIUS = 0.3;
function collide(pos) {
  for (const c of colliders) {
    const cx = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
    const cz = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
    const dx = pos.x - cx, dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < RADIUS * RADIUS) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x = cx + (dx / d) * RADIUS; pos.z = cz + (dz / d) * RADIUS; }
      else {
        // 박스 안쪽: 가장 가까운 면으로 밀어냄
        const pen = [pos.x - c.minX, c.maxX - pos.x, pos.z - c.minZ, c.maxZ - pos.z];
        const i = pen.indexOf(Math.min(...pen));
        if (i === 0) pos.x = c.minX - RADIUS; else if (i === 1) pos.x = c.maxX + RADIUS;
        else if (i === 2) pos.z = c.minZ - RADIUS; else pos.z = c.maxZ + RADIUS;
      }
    }
  }
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector3();
function updatePlayer(dt) {
  if (!player) return;
  const k = state.keys;
  fwd.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  right.set(-fwd.z, 0, fwd.x);
  wish.set(0, 0, 0);
  if (state.locked) {
    if (k.KeyW || k.ArrowUp) wish.add(fwd);
    if (k.KeyS || k.ArrowDown) wish.sub(fwd);
    if (k.KeyD || k.ArrowRight) wish.add(right);
    if (k.KeyA || k.ArrowLeft) wish.sub(right);
  }
  const maxSpeed = k.ShiftLeft || k.ShiftRight ? 4.2 : 2.0;
  if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(maxSpeed);
  state.vel.lerp(wish, 1 - Math.exp(-dt * 10));
  const pos = player.root.position;
  pos.addScaledVector(state.vel, dt);
  collide(pos);
  state.speed = state.vel.length();

  // 아바타는 이동 방향(3인칭) 또는 시선 방향을 바라봄
  const targetRot = state.yaw + Math.PI + (state.debugFace ? Math.PI : 0);
  let diff = targetRot - player.root.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.root.rotation.y += diff * Math.min(1, dt * 10);
  player.update(dt, state.speed);
}

const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
function updateCamera(dt) {
  if (state.camOverride) { const o = state.camOverride; camera.position.set(...o.pos); camera.lookAt(...o.target); return; }
  if (!player) { camera.position.set(0, 1.65, D / 2 - 3); camera.rotation.set(-0.05, 0, 0, 'YXZ'); return; }
  const pos = player.root.position;
  const eye = player.eyeHeight;
  if (!state.thirdPerson) {
    const bob = state.speed > 0.1 ? Math.sin(player.walkPhase * 2) * 0.02 : 0;
    camera.position.set(pos.x, eye + bob, pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  } else {
    const dist = 2.6;
    const dir = new THREE.Vector3(
      Math.sin(state.yaw) * Math.cos(state.pitch),
      -Math.sin(state.pitch),
      Math.cos(state.yaw) * Math.cos(state.pitch)
    );
    camTarget.set(pos.x, eye - 0.15, pos.z);
    camPos.copy(camTarget).addScaledVector(dir, dist);
    camPos.x += right.x * 0.45; camPos.z += right.z * 0.45; // 어깨 너머 시점
    camPos.x = THREE.MathUtils.clamp(camPos.x, -W / 2 + 0.25, W / 2 - 0.25);
    camPos.z = THREE.MathUtils.clamp(camPos.z, -D / 2 + 0.25, D / 2 - 0.25);
    camPos.y = THREE.MathUtils.clamp(camPos.y, 0.3, 4.7);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 14));
    camera.lookAt(camTarget.x + right.x * 0.45, camTarget.y, camTarget.z + right.z * 0.45);
  }
}

// ── 실제 상품 / 연결 상태 ─────────────────────────────
let realCount = 0;
fetch('/api/status').then((r) => r.json()).then((st) => {
  const el = $('status');
  el.textContent = `상품 목록: ${st.supremeFile ? `${st.brand || '실제'} 상품 진열` : '아직 없음 → 데모 상품 (상품 관리에서 추가)'} · 실사 피팅(OpenAI): ${st.openai ? '연결됨' : '키 없음'}`;
  if (st.supremeFile && st.openai) el.classList.add('ok');
  if (st.brand) { applyBrandTheme({ brand: st.brand }); document.body.classList.add('brand-theme'); }
}).catch(() => { $('status').textContent = 'API 서버에 연결할 수 없어요 (npm run dev 로 실행했는지 확인)'; });
loadRealMerch({ scene, slots, interactables, demoObjects, W })
  .then((placed) => { if (placed) { realCount = placed.length; toast(`상품 ${placed.length}개를 진열했어요`); } })
  .catch((e) => { console.warn(e); toast('실제 상품을 불러오지 못해서 데모 상품을 보여줘요'); });

const fitting = createFittingRoom({
  renderer, proxied,
  onOpen: () => { state.fittingOpen = true; document.exitPointerLock?.(); },
  onClose: () => { state.fittingOpen = false; canvas.requestPointerLock(); },
});

function openFitting() {
  const p = state.current;
  if (!p) return toast('상품을 바라보고 F를 눌러주세요');
  fitting.open(p);
}
function openBuy() {
  const p = state.current;
  if (!p) return;
  if (!p.link) return toast('데모 상품이라 구매 링크가 없어요');
  window.open(p.link, '_blank', 'noopener');
}

// ── 루프 ─────────────────────────────
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updatePlayer(dt);
  updateCamera(dt);
  if (mannequin) mannequin.update(dt, 0);
  if (state.started) updateFocus();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 디버그/데모용
window.__store = { get fitting() { return fitting; }, state, get player() { return player; }, get mannequin() { return mannequin; }, camera, setThirdPerson, tryOn, productById };
