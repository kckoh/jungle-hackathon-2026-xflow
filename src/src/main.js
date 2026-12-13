import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildStore as buildAder, W, D, H } from './store.js';
import { buildStore as buildHatchingroom } from './storeHatchingroom.js';
import { brandId, withBrand, initBrandPicker, arriving, loadBrands } from './brand.js';
import { RealAvatar, HAIR, HAIR_STYLES } from './realAvatar.js';
import { PRODUCTS, productById, buildDisplay, setHighlight, won, priceText } from './products.js';
import { loadRealMerch, addMerch } from './realMerch.js';
import { startOrder } from './order.js';
import { proxied } from './photoGarment.js';
import { createPriceTags } from './priceTags.js';
import { createFittingRoom, snapshotProduct, snapshotAvatar } from './fitting.js';
import { initManage } from './manage.js';
import { initStaffChat } from './staffChat.js';
import { createStaff } from './staffAvatar.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } } };
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }

// ── 렌더러 / 씬 ─────────────────────────────
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio, 1.5);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe5ea);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 60);
const pmrem = new THREE.PMREMGenerator(renderer);
const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = studioEnv; scene.environmentIntensity = 0.5;

// 브랜드마다 매장 공간이 다르다 (입장 화면에서 고름)
const shop = (brandId === 'hatchingroom' ? buildHatchingroom : buildAder)(scene);
document.body.dataset.brand = brandId; initBrandPicker($('brands')).catch((e) => console.warn('브랜드 목록', e));
const { colliders, interactables, mirror } = shop;
const demoObjects = [...interactables];
// 실제 매장을 환경맵으로 구워서 바닥·금속·유리가 매장을 비추게
mirror.visible = false; scene.environment = pmrem.fromScene(scene, 0.015, 0.1, 60, { size: 256, position: new THREE.Vector3(0, 1.6, 1.4) }).texture; scene.environmentIntensity = 0.62; mirror.visible = true;

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, 4, 4); ao.blendIntensity = 0.95; ao.updateGtaoMaterial({ radius: 0.34, distanceExponent: 1.4, thickness: 0.6, scale: 1.15, samples: 12 }); composer.addPass(ao);
{ const set = ao.setSize.bind(ao); ao.setSize = (w, h) => set(Math.round(w * .6), Math.round(h * .6)); } // AO 는 낮은 해상도로 충분
// 거울은 한 프레임에 한 번, 가까이 있을 때만 새로 비춤
{ const reflect = mirror.onBeforeRender; let last = -1, seen = false; mirror.onBeforeRender = (...a) => { if (a[2] !== camera || last === frameNo || (seen && state.mode !== 'fit' && (camera.position.distanceTo(mirror.position) > 7 || frameNo % 2))) return; last = frameNo; seen = true; reflect.apply(mirror, a); }; }
let frameNo = 0; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
composer.addPass(new OutputPass());

// 집어 든 상품을 보여주는 별도 씬 (매장 위에 겹쳐 그림)
const stage = new THREE.Scene(); stage.environment = studioEnv; stage.environmentIntensity = 0.5;
{ const k = new THREE.DirectionalLight(0xfff2e2, 1.5); k.position.set(-2, 3, 4); const r = new THREE.DirectionalLight(0xdfe8ff, .8); r.position.set(3, 1.5, -3); stage.add(k, r, new THREE.HemisphereLight(0xffffff, 0xc9bba6, .5)); }
const stageCam = new THREE.PerspectiveCamera(28, 1, 0.01, 20), turn = new THREE.Group(); stage.add(turn);
const veil = new THREE.Scene(), veilCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), veilMat = new THREE.MeshBasicMaterial({ color: 0xf1f4f7, transparent: true, opacity: 0, depthTest: false, toneMapped: false }); veil.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veilMat));

const isFittingOpen = () => !$('fitting').classList.contains('hidden');
const targetPanelW = () => (innerWidth <= 820 ? 0 : isFittingOpen() ? 0 : 392); // 피팅룸은 양옆 패널 폭이 같아서 아바타가 화면 가운데
let curPanelW = innerWidth > 820 ? 392 : 0;
const panelW = () => curPanelW, panelH = () => (innerWidth > 820 ? 0 : innerHeight * .56);
function resize() {
  curPanelW = targetPanelW();
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
  camera.aspect = stageCam.aspect = innerWidth / innerHeight; applyOffset();
}
let modelOn = false; const modelW = () => (modelOn && !isFittingOpen() && innerWidth > 1000 ? Math.min((innerWidth - panelW()) * .5, innerHeight * .8) : 0); // 상품 화면 왼쪽에 세우는 모델 사진의 폭
let offset = 0, lift = 0; // 0~1: 패널이 가리는 만큼 화면 중심을 옮기는 정도
function applyOffset() { for (const c of [camera, stageCam]) { const k = c === stageCam ? 1 : offset; if (k > .001) c.setViewOffset(innerWidth, innerHeight, panelW() / 2 * k - (c === stageCam ? modelW() / 2 : 0), panelH() / 2 * k + (c === camera ? lift : 0), innerWidth, innerHeight); else c.clearViewOffset(); c.updateProjectionMatrix(); } }
addEventListener('resize', () => { resize(); if (state.product) holdProduct(state.product); }); resize();

// 아바타를 정면에서 볼 때만 켜지는 부드러운 앞조명
const fill = new THREE.PointLight(0xfff8f2, 0, 9, 1.2); scene.add(fill);

// ── 상태 ─────────────────────────────
const AVATAR_LAYER = 1;
mirror.getReflectionCamera(camera).layers.enableAll();
const avatars = {};
let player = null;
const look = { hair: HAIR.black, skin: null };
const SKIN = { fair: ['밝은 톤', [226, 186, 165]], light: ['자연스러운 톤', [212, 167, 142]], tan: ['그을린 톤', [180, 130, 102]], deep: ['짙은 톤', [116, 77, 58]] };
try { localStorage.removeItem('nova.face'); } catch { /* 예전 얼굴 사진 저장분 정리 */ }
const saved = store.get('nova.avatar', {});
const me = { gender: saved.gender === 'female' ? 'female' : 'male', height: saved.height || 175, build: saved.build || 1, hair: saved.hair in HAIR ? saved.hair : 'black', skin: saved.skin in SKIN ? saved.skin : 'light', style: saved.style || {} }; // style: 모델별 머리 스타일
look.hair = HAIR[me.hair]; look.skin = SKIN[me.skin][1];
const state = { mode: 'create', yaw: 0, pitch: -.06, third: false, keys: {}, vel: new THREE.Vector3(), speed: 0, goal: null, hot: null, product: null, size: 0, orbit: { yaw: .25, pitch: .04, dist: 1 }, back: null };
const cart = store.get('nova.cart', []).filter((c) => c && c.id && c.size && c.qty > 0);
window.__store = { state, stocked: false, camera, shop, get player() { return player; }, setMode, productById, renderer, look };

function setMode(m) {
  const prev = state.mode; state.mode = m; document.body.dataset.mode = m; state.keys = {}; state.goal = null; setHot(null);
  if (m !== 'walk') unlockPointer();
  if (m === 'fit') { if (prev !== 'fit') state.back = { pos: player.root.position.clone(), yaw: state.yaw }; player.root.position.copy(shop.fittingSpot); player.root.rotation.y = 0; Object.assign(state.orbit, { yaw: .18, pitch: .02, dist: 1 }); renderFit(); }
  else if (prev === 'fit') { if (state.back) { player.root.position.copy(state.back.pos); state.yaw = state.back.yaw; state.back = null; } player.root.rotation.y = state.yaw + Math.PI; }
  if (m === 'create') { player.root.position.copy(shop.entrance).setZ(6.2); player.root.rotation.y = 0; Object.assign(state.orbit, { yaw: .22, pitch: .02, dist: 1 }); }
  if (m !== 'inspect') inspectClose();
  setLayers(); updateHelp();
}
function setLayers() { const show = state.mode !== 'walk' && state.mode !== 'inspect' || state.third; if (show) camera.layers.enable(AVATAR_LAYER); else camera.layers.disable(AVATAR_LAYER); }

// ── 아바타 만들기 ─────────────────────────────
async function usePlayer(key) {
  if (!avatars[key]) { const a = await RealAvatar.create(key); a.setLayer(AVATAR_LAYER); avatars[key] = a; }
  const next = avatars[key]; if (me.gender !== key) return; // 그 사이 다른 모델을 고름
  if (player !== next) {
    const worn = player ? Object.entries(player.worn).filter(([, v]) => v).map(([t, p]) => [p, player.fit[t]]) : [];
    if (player) { next.root.position.copy(player.root.position); next.root.rotation.copy(player.root.rotation); scene.remove(player.root); for (const t of Object.keys(next.worn)) if (next.worn[t]) next.takeOff(t); }
    player = next; worn.forEach(([p, f]) => player.wear(p, f)); scene.add(player.root);
  }
  player.setHeight(me.height); player.setBuild(me.build); player.setHairStyle(styleOf()); player.setLook(look); player.applyLayer(); renderStyles();
}
const styleOf = () => (me.style[me.gender] in HAIR_STYLES[me.gender] ? me.style[me.gender] : Object.keys(HAIR_STYLES[me.gender])[0]);
function renderStyles() { $('hairStyle').replaceChildren(...Object.entries(HAIR_STYLES[me.gender]).map(([k, st]) => { const b = el('button', k === styleOf() ? 'on' : '', st.label); b.type = 'button'; b.onclick = () => { me.style[me.gender] = k; player?.setHairStyle(k); renderStyles(); store.set('nova.avatar', me); }; return b; })); }
const buildName = (b) => (b < .95 ? '슬림' : b > 1.06 ? '건장' : '보통');
function syncCreate() {
  $('height').value = me.height; $('heightOut').textContent = me.height + 'cm'; $('build').value = me.build; $('buildOut').textContent = buildName(me.build);
  document.querySelectorAll('#gender button').forEach((b) => b.classList.toggle('on', b.dataset.g === me.gender));
  [...$('hair').children].forEach((b) => b.classList.toggle('on', b.dataset.h === me.hair)); [...$('skin').children].forEach((b) => b.classList.toggle('on', b.dataset.s === me.skin)); store.set('nova.avatar', me);
}
const HAIR_NAME = { black: ['블랙', '#1d1815'], brown: ['다크 브라운', '#4a3222'], light: ['라이트 브라운', '#8a6238'], ash: ['애쉬', '#77716b'], blonde: ['모델 원래 색', '#cdb07c'] };
for (const [k, [n, c]] of Object.entries(HAIR_NAME)) { const b = el('button'); b.dataset.h = k; b.title = n; b.setAttribute('aria-label', n); b.style.background = c; b.onclick = () => { me.hair = k; look.hair = HAIR[k]; player?.setLook(look); syncCreate(); }; $('hair').append(b); }
document.querySelectorAll('#gender button').forEach((b) => b.addEventListener('click', async () => { if (me.gender === b.dataset.g) return; me.gender = b.dataset.g; me.height = me.gender === 'male' ? 175 : 163; syncCreate(); try { await usePlayer(me.gender); useStaff(); } catch (e) { console.error(e); toast('아바타를 불러오지 못했어요. 다시 눌러 주세요.'); } }));
$('height').addEventListener('input', (e) => { me.height = +e.target.value; player?.setHeight(me.height); syncCreate(); });
$('build').addEventListener('input', (e) => { me.build = +e.target.value; player?.setBuild(me.build); syncCreate(); });
let tab = 'body';
document.querySelectorAll('#create [data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; $('create').dataset.tab = tab; document.querySelectorAll('#create [data-tab]').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== tab)); }));
for (const [k, [n, c]] of Object.entries(SKIN)) { const b = el('button'); b.dataset.s = k; b.title = n; b.setAttribute('aria-label', n); b.style.background = `rgb(${c})`; b.onclick = () => { me.skin = k; look.skin = c; player?.setLook(look); syncCreate(); }; $('skin').append(b); }
const enterStore = () => { setMode('walk'); player.root.position.copy(shop.entrance); state.yaw = 0; state.pitch = -.06; };
$('enter').addEventListener('click', () => { if (!player || stocking) return; enterStore(); lockPointer(); });
$('home').addEventListener('click', () => setMode('create'));

// ── 상품 찾기: 진열품마다 상자 하나로 빠르게 판정 ─────────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function bounds(o) { return (o.userData.box ||= new THREE.Box3().setFromObject(o)); }
function pick(x, y) {
  if (stocking) return null;
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); let best = null, bd = 7.5;
  for (const o of interactables) { const p = ray.ray.intersectBox(bounds(o), hitP); if (p) { const d = p.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = o; } } }
  return best;
}
function setHot(o) {
  if (state.hot === o) return; if (state.hot) { setHighlight(state.hot, false); } state.hot = o;
  if (o) { setHighlight(o, true); const p = productById[o.userData.productId]; $('tipName').textContent = p.name; $('tipPrice').textContent = p.priceLabel || won(p.price); }
  $('tip').classList.toggle('on', !!o); $('crosshair').classList.toggle('hot', !!o); canvas.classList.toggle('point', !!o);
}

// ── 입력 (FPS 포인터 락 + 중앙 조준점) ─────────────────────────────
const isLocked = () => document.pointerLockElement === canvas;
function lockPointer() {
  if (state.mode !== 'walk' || overlayOpen() || isLocked()) return;
  try { const p = canvas.requestPointerLock?.(); if (p?.catch) p.catch(() => {}); } catch { /* 미지원 환경 */ }
}
let selfUnlock = false; // 우리가 푼 것인지(창을 열 때 등), 손님이 ESC 로 푼 것인지
function unlockPointer() {
  if (document.pointerLockElement) { selfUnlock = true; try { document.exitPointerLock(); } catch { /* 무시 */ } }
}
// ── 매장 메뉴: 매장 안에서 ESC → 다른 매장으로 이동, 피팅룸, 아바타 다시 만들기 ─────────────────────────────
const menuOpen = () => !$('menu').classList.contains('hidden');
function openMenu() { if (state.mode !== 'walk' || menuOpen()) return; unlockPointer(); state.keys = {}; state.goal = null; $('menu').classList.remove('hidden'); initBrandPicker($('menuBrands'), true).catch(() => {}); updateHelp(); $('menuResume').focus(); }
function closeMenu(relock = true) { if (!menuOpen()) return; $('menu').classList.add('hidden'); updateHelp(); if (relock) lockPointer(); }
$('menuBtn').addEventListener('click', openMenu); $('menuResume').addEventListener('click', () => closeMenu());
$('menu').addEventListener('click', (e) => { if (e.target === $('menu')) closeMenu(); });
$('menuFit').addEventListener('click', () => { closeMenu(false); setMode('fit'); }); $('menuHome').addEventListener('click', () => { closeMenu(false); setMode('create'); });
let helpTimer;
function updateHelp() {
  clearTimeout(helpTimer);
  const h = $('help');
  if (state.mode !== 'walk' || overlayOpen()) { h.classList.remove('on'); return; }
  if (isLocked()) {
    h.innerHTML = '마우스로 둘러보기 · 클릭으로 상품 보기 · ESC 메뉴 <span>WASD 이동 · Shift 달리기 · V 시점 전환</span>';
    h.classList.add('on');
    helpTimer = setTimeout(() => h.classList.remove('on'), 5000);
  } else {
    h.innerHTML = '화면을 클릭하거나 WASD 를 누르면 시점 조작 시작 <span>WASD 이동 · Shift 달리기 · V 시점 전환</span>';
    h.classList.add('on');
  }
}
document.addEventListener('pointerlockchange', () => {
  const locked = isLocked();
  document.body.classList.toggle('locked', locked);
  down = null; canvas.classList.remove('drag');
  if (locked) { $('tip').style.left = ''; $('tip').style.top = ''; setHot(pick(innerWidth / 2, innerHeight / 2)); }
  else { setHot(null); const mine = selfUnlock; selfUnlock = false; if (!mine && state.mode === 'walk' && !overlayOpen() && document.hasFocus()) openMenu(); } // ESC 로 커서가 풀리면 메뉴
  updateHelp();
});
document.addEventListener('mousemove', (e) => {
  if (!isLocked() || state.mode !== 'walk' || overlayOpen()) return;
  if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
  state.yaw -= e.movementX * .0022;
  state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * .0020, -1.1, .9);
});
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  if (isLocked()) {
    if (e.button !== 0 || state.mode !== 'walk' || overlayOpen()) return;
    if (staffAt(innerWidth / 2, innerHeight / 2) != null) return chat.open();
    const o = pick(innerWidth / 2, innerHeight / 2); if (o) return openProduct(productById[o.userData.productId]);
    if (ray.ray.intersectPlane(floor, hitP) && Math.abs(hitP.x) < W / 2 && Math.abs(hitP.z) < D / 2) { state.goal = hitP.clone(); state.goalT = 0; marker.position.set(hitP.x, .02, hitP.z); marker.material.opacity = .85; }
    return;
  }
  down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (isLocked()) return;
  if (!down) { if (state.mode === 'walk' && e.pointerType === 'mouse' && !overlayOpen()) { setHot(pick(e.clientX, e.clientY)); if (!state.hot && staffAt(e.clientX, e.clientY) != null) canvas.classList.add('point'); $('tip').style.left = e.clientX + 'px'; $('tip').style.top = e.clientY + 'px'; } return; }
  const dx = e.clientX - down.lx, dy = e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY;
  if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return; down.moved = true; canvas.classList.add('drag');
  if (state.mode === 'walk') { // 마우스: 끌면 바로 커서를 잠가 같은 방식(끝없이 회전)으로 이어 감. 터치: 끌어서 둘러보기
    setHot(null); if (e.pointerType === 'mouse') { lockPointer(); state.yaw -= dx * .0022; state.pitch = THREE.MathUtils.clamp(state.pitch - dy * .0020, -1.1, .9); } else { state.yaw += dx * .0042; state.pitch = THREE.MathUtils.clamp(state.pitch + dy * .0035, -1.1, .9); }
  }
  else if (state.mode === 'inspect') { turn.userData.vy = dx * .009; turn.rotation.y += dx * .009; turn.rotation.x = THREE.MathUtils.clamp(turn.rotation.x + dy * .006, -.7, .9); }
  else { state.orbit.yaw -= dx * .007; state.orbit.pitch = THREE.MathUtils.clamp(state.orbit.pitch + dy * .003, -.12, .5); }
});
canvas.addEventListener('pointerup', (e) => {
  const d = down; down = null; canvas.classList.remove('drag'); if (!d || d.moved || state.mode !== 'walk' || overlayOpen()) return;
  if (staffAt(e.clientX, e.clientY) != null) return chat.open();
  const o = pick(e.clientX, e.clientY); if (o) return openProduct(productById[o.userData.productId]);
  if (e.pointerType === 'mouse') { lockPointer(); return; }
  if (ray.ray.intersectPlane(floor, hitP) && Math.abs(hitP.x) < W / 2 && Math.abs(hitP.z) < D / 2) { state.goal = hitP.clone(); state.goalT = 0; marker.position.set(hitP.x, .02, hitP.z); marker.material.opacity = .85; }
});
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const o = state.orbit; o.dist = THREE.MathUtils.clamp(o.dist * Math.exp(e.deltaY * .001), state.mode === 'inspect' ? .4 : .38, 1.35); }, { passive: false });
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
  if (e.code === 'Escape') { if (document.querySelector('dialog[open]')) return; if (!$('fitting').classList.contains('hidden')) return fitting.close(); if (!$('cart').classList.contains('hidden')) { $('cart').classList.add('hidden'); updateHelp(); return; } if (state.mode === 'inspect' || state.mode === 'fit') return closePanel(false); if (menuOpen()) return closeMenu(); if (state.mode === 'walk' && !overlayOpen()) return openMenu(); }
  if (state.mode !== 'walk' || overlayOpen()) return; if (e.code === 'KeyE' && staff?.near && !e.metaKey && !e.ctrlKey) { e.preventDefault(); return chat.open(); } state.keys[e.code] = true; if (/^(Key[WASD]|Arrow)/.test(e.code)) { state.goal = null; e.preventDefault(); lockPointer(); } if (e.code === 'KeyV') toggleView();
});
addEventListener('keyup', (e) => { state.keys[e.code] = false; }); addEventListener('blur', () => { state.keys = {}; });
const overlayOpen = () => ['cart', 'fitting', 'manage', 'menu'].some((i) => !$(i).classList.contains('hidden'));
const marker = new THREE.Mesh(new THREE.RingGeometry(.15, .18, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); marker.rotation.x = -Math.PI / 2; scene.add(marker);
function toggleView() { state.third = !state.third; $('viewBtn').textContent = state.third ? '1인칭 보기' : '3인칭 보기'; setLayers(); }
$('viewBtn').addEventListener('click', toggleView); $('mirrorBtn').addEventListener('click', () => { setMode('fit'); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closePanel(true)));
let returnTo = 'walk';
function closePanel(relock = false) { const next = state.mode === 'inspect' ? returnTo : 'walk'; setMode(next); if (relock && next === 'walk') lockPointer(); }

// ── 상품 상세: 집어서 돌려보기 ─────────────────────────────
const DESC = {
  hoodie: '480g 헤비 코튼 테리. 어깨선을 내려 여유 있게 떨어지고 캥거루 포켓이 있어요.', tee: '240g 코튼 저지. 목 늘어남을 잡는 이중 봉제와 가슴 로고 프린트.', jacket: '워싱 코튼 트윌. 가슴 플랩 포켓 두 개와 뿔 단추로 마감했어요.',
  pants: '코튼 립스탑 카고. 양옆에 플랩 포켓이 있고 밑단이 일자로 떨어져요.', shoes: '메쉬 갑피에 스웨이드 덧댐. 쿠션 미드솔과 고무 아웃솔을 썼어요.', cap: '코튼 트윌 6패널. 깊이가 깊은 편이고 앞면에 N 자수가 있어요.', bag: '코팅 나일론. 앞 포켓과 메인 수납부에 지퍼가 있고 끈 길이를 조절할 수 있어요.',
};
const recommended = (p) => { const h = me.height, n = p.sizes.length; if (n === 1) return 0; const i = h < 165 ? 0 : h < 176 ? 1 : h < 185 ? 2 : 3; return Math.min(n - 1, i); };
const fitOf = (p, size) => (p.sizes.length === 1 || p.type === 'shoes' ? 0 : THREE.MathUtils.clamp(size - recommended(p), -2, 2));
const FIT_TEXT = { '-2': '많이 작을 수 있어요', '-1': '몸에 맞게 슬림해요', 0: '내 키에 맞는 정사이즈예요', 1: '여유 있게 떨어져요', 2: '품과 길이가 큰 오버핏이에요' };
let held = null;
function inspectClose() { if (!held) return; turn.remove(held); if (held.userData.own) held.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } }); held = null; state.product = null; }
async function holdProduct(p) {
  inspectClose(); state.product = p; let o; const shot = p.modelImages?.[0]; modelOn = !!shot; $('pModel').classList.toggle('hidden', !modelW()); if (modelW()) { $('pModel').style.width = modelW() + 'px'; $('pModel').firstElementChild.src = proxied(shot); $('pModel').lastElementChild.textContent = '모델 착용'; } applyOffset();
  if (p.image && !p.photo) { // 배경을 뗄 수 없는 사진 상품: 양면 카드
    const t = await new THREE.TextureLoader().loadAsync(proxied(p.image)).catch(() => null); if (state.product !== p) return; o = new THREE.Group();
    if (t) { t.colorSpace = THREE.SRGBColorSpace; const a = t.image.width / t.image.height, m = new THREE.Mesh(new THREE.PlaneGeometry(a > 1 ? .6 : .6 * a, a > 1 ? .6 / a : .6), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false })); o.add(m); } o.userData.own = true;
  } else o = buildDisplay(p);
  const bx = new THREE.Box3().setFromObject(o), c = bx.getCenter(new THREE.Vector3()), s = bx.getSize(new THREE.Vector3()); o.position.sub(c); held = new THREE.Group(); held.add(o); held.userData.own = o.userData.own;
  const view = Math.max(s.y * 1.28, Math.hypot(s.x, s.z) * 1.18 / Math.max(.6, (innerWidth - panelW() - modelW()) / (innerHeight - panelH()))); turn.userData.dist = view / (2 * Math.tan(THREE.MathUtils.degToRad(14)));
  turn.rotation.set(p.type === 'shoes' || p.type === 'cap' ? .32 : .05, p.type === 'shoes' ? 1.0 : p.type === 'cap' ? .55 : -.35, 0); turn.userData.vy = 0; turn.add(held);
}
function openProduct(p, size) {
  if (!p) return; returnTo = state.mode === 'fit' ? 'fit' : state.mode === 'inspect' ? returnTo : 'walk'; const back = state.back;
  if (state.mode === 'fit') { state.mode = 'inspect'; document.body.dataset.mode = 'inspect'; setLayers(); state.back = back; } else setMode('inspect');
  state.orbit.dist = 1; state.size = size ?? recommended(p); holdProduct(p); renderProduct();
}
function renderProduct() {
  const p = state.product; if (!p) return;
  $('pBrand').textContent = p.mallName ? `${p.brand || p.mallName} · ${p.mallName}` : '옷입히기.com'; $('pName').textContent = p.name; $('pPrice').textContent = priceText(p); $('pDesc').textContent = p.image ? '' : DESC[p.type === 'top' ? p.style : p.type] || '';
  const shots = p.image ? [...new Set([p.image, ...(p.modelImages || [])])].slice(0, 4) : []; $('pPhotos').classList.toggle('hidden', !shots.length);
  $('pPhotos').replaceChildren(...shots.map((u) => { const b = el('button'), im = el('img'); im.src = proxied(u); im.alt = p.name + ' 사진'; b.append(im); b.onclick = () => { if (modelW() && p.modelImages.includes(u)) { $('pModel').firstElementChild.src = im.src; return; } $('photoView').firstElementChild.src = im.src; $('photoView').showModal(); }; return b; }));
  const same = (p.image ? catalog() : PRODUCTS).filter((q) => q.name === p.name && q.type === p.type), sib = p.image && same.length < 2 ? [] : same; $('pColorBox').classList.toggle('hidden', !sib.length); $('pColor').textContent = p.colorName || '';
  $('pColors').replaceChildren(...sib.map((q) => { const b = el('button', q === p ? 'on' : ''); b.style.background = '#' + new THREE.Color(q.color).getHexString(); b.title = q.colorName; b.setAttribute('aria-label', q.colorName); b.onclick = () => { const r = turn.rotation.clone(); holdProduct(q); turn.rotation.copy(r); renderProduct(); }; return b; }));
  $('pSizes').replaceChildren(...p.sizes.map((s, i) => { const b = el('button', i === state.size ? 'on' : '', s); b.onclick = () => { state.size = i; renderProduct(); }; return b; }));
  const multi = p.sizes.length > 1; $('pRec').textContent = multi && p.type !== 'shoes' ? `추천 ${p.sizes[recommended(p)]}` : ''; $('pFit').textContent = multi && p.type !== 'shoes' ? `${me.height}cm 기준, ${FIT_TEXT[fitOf(p, state.size)]}` : '';
  $('pLink').classList.toggle('hidden', !p.link);
}
$('pModel').addEventListener('click', () => { $('photoView').firstElementChild.src = $('pModel').firstElementChild.src; $('photoView').showModal(); });
$('photoView').addEventListener('click', () => $('photoView').close());
$('pTry').addEventListener('click', () => { const p = state.product; if (!p) return; const s = state.size, back = state.back; tryOn(p, s); state.mode = returnTo === 'fit' ? 'fit' : state.mode; setMode('fit'); if (back) state.back = back; });
$('pAdd').addEventListener('click', () => { addToCart(state.product, state.size); });
$('pReal').addEventListener('click', () => { const p = state.product; if (!p) return; tryOn(p, state.size); const back = state.back; setMode('fit'); if (back) state.back = back; openFitting(); }); // 지금 입은 옷에 이 상품을 더해서 피팅룸으로
$('fitReal').addEventListener('click', () => openFitting());
function openFitting() { fitting.open(); }
$('pLink').addEventListener('click', () => openLink(state.product));
function openLink(p) { if (/^https?:\/\//i.test(p?.link || '')) window.open(p.link, '_blank', 'noopener'); }

// ── 피팅룸 ─────────────────────────────
const sizeWorn = {};
function tryOn(p, size) { sizeWorn[p.type] = size; player.wear(p, fitOf(p, size)); }
const thumbs = new Map();
const thumb = (p) => { if (p.image) return proxied(p.image); if (!thumbs.has(p.id)) thumbs.set(p.id, snapshotProduct(renderer, p, 256, studioEnv)); return thumbs.get(p.id); };
const isMine = (p) => p.mine || String(p.id).startsWith('my-'); // 직접 가져온 옷
const TYPES = [['top', '상의'], ['pants', '하의'], ['shoes', '신발'], ['cap', '모자'], ['bag', '가방']]; let closet = 'top';
const catalog = () => { const seen = new Set(); return interactables.map((o) => productById[o.userData.productId]).filter((p) => p && !seen.has(p.id) && seen.add(p.id)); };
function itemRow(p, sub) { const r = el('div', 'item'), im = el('img'); im.src = thumb(p); im.alt = ''; const t = el('div'); t.append(el('b', '', p.name), el('div', 'sub', sub)); r.append(im, t); return [r, t]; }
function renderFit() {
  const worn = TYPES.map(([t]) => player.worn[t]).filter(Boolean);
  $('fitWorn').replaceChildren(...(worn.length ? worn.map((p) => {
    const [r, t] = itemRow(p, [p.colorName, priceText(p)].filter(Boolean).join(' · ')), s = el('div', 'sizes');
    if (p.sizes.length > 1) p.sizes.forEach((z, i) => { const b = el('button', i === sizeWorn[p.type] ? 'on' : '', z); b.onclick = () => { tryOn(p, i); renderFit(); }; s.append(b); });
    t.append(s); const x = el('button', 'rm', '벗기'); x.onclick = () => { player.takeOff(p.type); renderFit(); }; r.append(x); return r;
  }) : [el('p', 'empty', '아래에서 옷을 골라 입어 보세요. 입은 채로 사이즈도 바꿀 수 있어요.')]));
  $('fitTotal').textContent = won(worn.reduce((a, p) => a + p.price, 0)); $('fitAdd').disabled = $('fitReal').disabled = !worn.length;
  const all = catalog(), have = new Set(all.map((p) => p.type)); if (all.some(isMine)) have.add('mine'); if (!have.has(closet)) closet = 'top';
  $('closetTabs').replaceChildren(...[...TYPES, ['mine', '가져온 옷']].filter(([t]) => have.has(t)).map(([t, n]) => { const b = el('button', t === closet ? 'on' : '', n); b.onclick = () => { closet = t; renderFit(); }; return b; }));
  const tiles = all.filter((p) => (closet === 'mine' ? isMine(p) : p.type === closet)).map((p) => { const b = el('button', player.worn[p.type]?.id === p.id ? 'on' : ''), im = el('img'); im.src = thumb(p); im.alt = `${p.name} ${p.colorName || ''}`; b.title = im.alt; b.append(im, el('span', '', p.price ? won(p.price) : '가격 미정')); b.onclick = () => { tryOn(p, recommended(p)); renderFit(); }; return b; });
  if (stocking) { tiles.length = 0; const m = el('p', '', '옷을 진열하는 중이에요'); m.id = 'closetMsg'; tiles.push(m); }
  const keep = $('closetList').scrollLeft; const add = el('button', 'add'); add.append(el('i', '', '+'), el('span', '', '옷 가져오기')); add.onclick = importClothes;
  $('closetList').replaceChildren(add, ...tiles); $('closetList').scrollLeft = keep;
}
$('fitAdd').addEventListener('click', () => { const worn = Object.values(player.worn).filter(Boolean); worn.forEach((p) => addToCart(p, sizeWorn[p.type] ?? recommended(p), true)); toast(`${worn.length}개를 장바구니에 담았어요`); });

// ── 장바구니 ─────────────────────────────
function addToCart(p, size, quiet) { if (!p) return; const s = p.sizes[size] ?? p.sizes[0], hit = cart.find((c) => c.id === p.id && c.size === s); if (hit) hit.qty++; else cart.push({ id: p.id, size: s, qty: 1 }); renderCart(); if (!quiet) toast(`${p.name} ${s} 담았어요`); }
function renderCart() {
  store.set('nova.cart', cart); const rows = cart.filter((c) => productById[c.id]), n = rows.reduce((a, c) => a + c.qty, 0); $('cartCount').textContent = n;
  $('cartTotal').textContent = won(rows.reduce((a, c) => a + productById[c.id].price * c.qty, 0)); $('checkout').disabled = !n; $('checkout').classList.remove('hidden'); if ($('cart').classList.contains('hidden')) return;
  $('cartList').replaceChildren(...(rows.length ? rows.map((c) => {
    const p = productById[c.id], [r, t] = itemRow(p, [p.colorName, c.size].filter(Boolean).join(' · ')), q = el('div', 'qty'), minus = el('button', '', '−'), plus = el('button', '', '+'); minus.setAttribute('aria-label', '수량 줄이기'); plus.setAttribute('aria-label', '수량 늘리기');
    minus.onclick = () => { if (--c.qty < 1) cart.splice(cart.indexOf(c), 1); renderCart(); }; plus.onclick = () => { c.qty++; renderCart(); }; q.append(minus, el('span', '', c.qty), plus, el('b', '', won(p.price * c.qty))); t.append(q);
    const x = el('button', 'rm', '삭제'); x.onclick = () => { cart.splice(cart.indexOf(c), 1); renderCart(); }; r.append(x); return r;
  }) : [el('p', 'empty', '아직 담은 상품이 없어요.')]));
}
$('cartBtn').addEventListener('click', () => { unlockPointer(); $('cart').classList.remove('hidden'); renderCart(); updateHelp(); }); $('cartClose').addEventListener('click', () => { $('cart').classList.add('hidden'); updateHelp(); }); $('cart').addEventListener('click', (e) => { if (e.target === $('cart')) { $('cart').classList.add('hidden'); updateHelp(); } });
$('checkout').addEventListener('click', () => {
  const rows = cart.filter((c) => productById[c.id]).map((c) => ({ ...c, p: productById[c.id] })); if (!rows.length) return;
  const nodes = startOrder(rows, { onBack: renderCart, onDone: () => { rows.forEach((x) => { const k = cart.findIndex((c) => c.id === x.id && c.size === x.size); if (k >= 0) cart.splice(k, 1); }); renderCart(); } });
  $('cartList').replaceChildren(...nodes); $('cartList').scrollTop = 0; $('checkout').classList.add('hidden');
});
// 매장 직원 대화 (T 키): 지금 장바구니와 보고 있는 상품(들고 보는 상품 → 가리키는 상품)을 같이 보냄
const chat = initStaffChat({ nav: document.querySelector('#bar nav'), getContext: () => ({ cart: cart.filter((c) => productById[c.id]), viewing: state.product?.id || state.hot?.userData?.productId || null }), onOpen: () => { unlockPointer(); state.keys = {}; chat?.setHint(null); }, onActions: (acts) => {
  // 직원이 담아 준 상품을 실제 장바구니에 넣음 (브라우저 장바구니가 진짜 상태, 다음 질문 때 다시 보냄)
  const done = [];
  for (const a of acts) { const p = a?.type === 'add_to_cart' && productById[a.id]; if (!p) continue; const size = a.size || p.sizes[0] || 'FREE', qty = Math.max(1, Math.min(20, a.qty | 0 || 1)), hit = cart.find((c) => c.id === p.id && c.size === size); if (hit) hit.qty += qty; else cart.push({ id: p.id, size, qty }); done.push(`${p.name} ${size}${qty > 1 ? ' ×' + qty : ''}`); }
  if (done.length) { renderCart(); toast(`장바구니에 담았어요: ${done.join(', ')}`); }
} });
// 매장 직원 아바타: 손님과 반대 성별. 이름은 서버(/api/agent)의 그 성별 직원 이름과 같게
let staff = null, staffWant = null;
const STAFF_BOUNDS = { minX: -W / 2 + .5, maxX: W / 2 - .5, minZ: -D / 2 + .5, maxZ: 9.4 }; // 매장 안쪽만 (입구 유리 앞으로 안 나감)
async function useStaff() {
  const g = me.gender === 'female' ? 'male' : 'female'; if (staffWant === g) return; staffWant = g;
  try {
    const info = await chat.setGender(g); const next = await createStaff({ scene, spot: shop.staffSpot, gender: g, name: info.name || '매장 직원' });
    if (staffWant !== g) return next.dispose(); // 그 사이 손님이 성별을 또 바꿈
    staff?.dispose(); staff = next;
  } catch (e) { console.warn('직원 아바타', e); if (staffWant === g) staffWant = null; }
}
const staffAt = (x, y) => { if (!staff?.holder.visible) return null; ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const d = staff.hit(ray.ray); return d != null && d < 7.5 ? d : null; };

// ── 옷 가져오기 (처음 쓸 때 불러옴) ─────────────────────────────
let importer = null, stocking = true;
$('startImport').addEventListener('click', importClothes);
async function importClothes() {
  try { importer ||= (await import('./importer.js')).createImporter({ toast, onImported: async (p) => {
    const ok = await addMerch({ scene, shop, interactables }, p); if (!productById[p.id]) return toast('옷을 추가하지 못했어요');
    tags.update(); closet = 'mine'; if (ok) tryOn(p, recommended(p)); if (state.mode !== 'fit') setMode('fit'); renderFit(); toast(ok ? `${p.name} 입어 봤어요` : '배경을 떼지 못해 사진 카드로 진열했어요');
  } }); unlockPointer(); importer.open(); } catch (e) { console.error(e); toast('옷 가져오기를 열지 못했어요'); }
}
const tags = createPriceTags(scene, interactables);

const fitting = createFittingRoom({
  renderer, proxied, env: studioEnv, avatarPhoto: () => (player ? snapshotAvatar(renderer, player.root, player.heightCm / 100, studioEnv) : null),
  onOpen() { unlockPointer(); document.body.classList.add('fitting-open'); updateHelp(); },
  onClose() { document.body.classList.remove('fitting-open'); updateHelp(); },
  getWorn: () => TYPES.map(([t]) => player?.worn[t]).filter(Boolean), takeOff: (t) => { player.takeOff(t); renderFit(); }, onMore: () => { if (state.mode !== 'fit') setMode('fit'); renderFit(); },
}); initManage();

// ── 이동 / 카메라 ─────────────────────────────
const RADIUS = .3;
function collide(pos) {
  for (const c of colliders) {
    const cx = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX), cz = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ), dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= RADIUS * RADIUS) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x = cx + dx / d * RADIUS; pos.z = cz + dz / d * RADIUS; }
    else { const pen = [pos.x - c.minX, c.maxX - pos.x, pos.z - c.minZ, c.maxZ - pos.z], i = pen.indexOf(Math.min(...pen)); if (i === 0) pos.x = c.minX - RADIUS; else if (i === 1) pos.x = c.maxX + RADIUS; else if (i === 2) pos.z = c.minZ - RADIUS; else pos.z = c.maxZ + RADIUS; }
  }
}
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector3(), camGoal = new THREE.Vector3(), aim = new THREE.Vector3(), aimNow = new THREE.Vector3(0, 1.2, 0), before = new THREE.Vector3();
function updatePlayer(dt) {
  if (state.mode !== 'walk') { state.vel.set(0, 0, 0); player.update(dt, 0); return; }
  const k = state.keys, pos = player.root.position; fwd.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw)); right.set(-fwd.z, 0, fwd.x); wish.set(0, 0, 0);
  if (k.KeyW || k.ArrowUp) wish.add(fwd); if (k.KeyS || k.ArrowDown) wish.sub(fwd); if (k.KeyD || k.ArrowRight) wish.add(right); if (k.KeyA || k.ArrowLeft) wish.sub(right);
  let max = k.ShiftLeft || k.ShiftRight ? 3.8 : 1.9;
  if (state.goal && !wish.lengthSq()) { wish.copy(state.goal).sub(pos).setY(0); const d = wish.length(); state.goalT += dt; if (d < .12 || state.goalT > 9) { state.goal = null; wish.set(0, 0, 0); } else max = Math.min(2.5, d * 3 + .3); }
  if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(max);
  state.vel.lerp(wish, 1 - Math.exp(-dt * 9)); before.copy(pos); pos.addScaledVector(state.vel, dt); collide(pos); pos.y = 0;
  const real = before.distanceTo(pos) / Math.max(dt, 1e-4); if (state.goal && state.goalT > .4 && real < .12) state.goal = null; state.speed = Math.min(state.vel.length(), real);
  const face = state.third && state.speed > .25 ? Math.atan2(state.vel.x, state.vel.z) : state.yaw + Math.PI; let diff = face - player.root.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); player.root.rotation.y += diff * Math.min(1, dt * 9);
  player.update(dt, state.speed); marker.material.opacity = state.goal ? .85 : Math.max(0, marker.material.opacity - dt * 2);
}
let fov = 58, snap = true, lastMode = '';
function updateCamera(dt) {
  if (state.camOverride) { camera.position.set(...state.camOverride.pos); camera.lookAt(...state.camOverride.target); return; }
  const m = state.mode, pos = player.root.position, eye = player.eyeHeight, o = state.orbit; let f = 58, off = 0;
  if (m === 'create' || m === 'fit') {
    const h = player.heightCm / 100, close = m === 'create' && tab === 'face' ? 1 : THREE.MathUtils.clamp((1 - o.dist) / .62, 0, 1), dist = THREE.MathUtils.lerp(m === 'fit' ? (isFittingOpen() ? 4.4 : 4.9) : 4.3, 1.25, close); f = 32; off = 1;
    aim.set(pos.x, pos.y + THREE.MathUtils.lerp(h * (m === 'fit' ? .5 : .52), h * .915, close), pos.z); camGoal.set(aim.x + Math.sin(o.yaw) * Math.cos(o.pitch) * dist, aim.y + Math.sin(o.pitch) * dist + .05, aim.z + Math.cos(o.yaw) * Math.cos(o.pitch) * dist);
  } else if (!state.third) { const bob = state.speed > .2 ? Math.sin(player.walkPhase * 2) * .012 : 0; camGoal.set(pos.x, eye + bob, pos.z); aim.set(pos.x - Math.sin(state.yaw) * Math.cos(state.pitch), eye + bob + Math.sin(state.pitch), pos.z - Math.cos(state.yaw) * Math.cos(state.pitch)); }
  else { const dist = 2.7, cp = Math.cos(state.pitch), rx = Math.cos(state.yaw) * .4, rz = -Math.sin(state.yaw) * .4; aim.set(pos.x + rx, eye - .18, pos.z + rz); camGoal.set(aim.x + Math.sin(state.yaw) * cp * dist, aim.y - Math.sin(state.pitch) * dist + .1, aim.z + Math.cos(state.yaw) * cp * dist); }
  camGoal.x = THREE.MathUtils.clamp(camGoal.x, -W / 2 + .2, W / 2 - .2); camGoal.y = THREE.MathUtils.clamp(camGoal.y, .25, H - .3); camGoal.z = THREE.MathUtils.clamp(camGoal.z, -D / 2 + .2, D / 2 - .2);
  // 화면이 바뀔 때는 부드럽게 날아가고, 1인칭으로 걸을 때는 바로 따라붙음
  if (lastMode !== m + state.third) { glide = 1; lastMode = m + state.third; } glide = Math.max(0, glide - dt * 1.5);
  const a = snap ? 1 : m === 'walk' || m === 'inspect' ? (state.third ? 1 - Math.exp(-dt * 12) : glide > 0 ? 1 - Math.exp(-dt * (5 + (1 - glide) * 30)) : 1) : 1 - Math.exp(-dt * 6);
  camera.position.lerp(camGoal, a); aimNow.lerp(aim, a); camera.lookAt(aimNow); fov += (f - fov) * (snap ? 1 : 1 - Math.exp(-dt * 6)); offset += (off - offset) * (snap ? 1 : 1 - Math.exp(-dt * 6)); curPanelW += (targetPanelW() - curPanelW) * (snap ? 1 : 1 - Math.exp(-dt * 8)); lift += ((m === 'fit' && !isFittingOpen() && innerWidth > 820 ? 78 : 0) - lift) * (1 - Math.exp(-dt * 6)); fill.intensity += ((off ? 2.6 : 0) - fill.intensity) * Math.min(1, dt * 5); fill.position.copy(aim).lerp(camera.position, .5); fill.position.x += .9; fill.position.y += .6; camera.fov = fov; applyOffset(); snap = false;
}
let glide = 0;

// ── 루프 ─────────────────────────────
const clock = new THREE.Timer(); let frames = 0, slow = 0, quality = 2;
function loop(t) {
  requestAnimationFrame(loop); clock.update(t); const raw = clock.getDelta(), dt = Math.min(raw, .05);
  if (!player) return;
  updatePlayer(dt); updateCamera(dt); if (staff) { staff.update(dt, { playerPos: player.root.position, playerYaw: state.yaw, camera, visible: state.mode !== 'create', walking: state.mode === 'walk' && !overlayOpen(), talking: chat.isOpen(), collide, bounds: STAFF_BOUNDS }); chat.setHint(staff.near ? staff.name : null); } shop.tick(clock.getElapsed(), state.mode !== 'create');
  if (state.mode === 'walk' && isLocked() && !overlayOpen() && frameNo % 2 === 0) setHot(pick(innerWidth / 2, innerHeight / 2));
  // 바라보는 상품 강조: 살짝 들림
  for (const o of lifted) { const to = o.userData.hot ? 1 : 0; o.userData.lift = (o.userData.lift || 0) + (to - (o.userData.lift || 0)) * Math.min(1, dt * 12); const l = o.userData.lift; o.position.copy(o.userData.home); o.position.x += (o.userData.home.x > 5 ? -.07 : o.userData.home.x < -5 ? .06 : 0) * l; o.position.y += (Math.abs(o.userData.home.x) < 5 ? .03 : 0) * l; if (o.userData.inst) shop.displays.sync(o); if (!to && l < .01) { lifted.delete(o); } }
  if (state.hot) lifted.add(state.hot);
  const inspecting = state.mode === 'inspect'; veilMat.opacity += ((inspecting ? .96 : 0) - veilMat.opacity) * Math.min(1, dt * 9);
  frameNo++; if (frameNo % 2 === 0 || frameNo < 5) renderer.shadowMap.needsUpdate = state.mode !== 'inspect';
  ao.enabled = quality > 1; composer.render(dt);
  if (veilMat.opacity > .01) { renderer.autoClear = false; renderer.render(veil, veilCam); if (inspecting && held) { turn.userData.vy *= Math.exp(-dt * 3); if (!down) turn.rotation.y += turn.userData.vy * .6; stageCam.position.set(0, 0, turn.userData.dist * state.orbit.dist); renderer.clearDepth(); renderer.render(stage, stageCam); } renderer.autoClear = true; }
  // 느린 기기에서는 자동으로 품질을 낮춤
  if (document.hasFocus() && raw < .5 && ++frames > 90) { slow = slow * .97 + raw * .03; if (frames > 240 && slow > 1 / 38 && quality > 0) { quality--; frames = 0; slow = 0.016; if (quality === 0) { pixelRatio = Math.min(1, pixelRatio); resize(); } } } else if (frames <= 90) slow = .016;
}
const lifted = new Set();

// ── 시작 ─────────────────────────────
async function mannequins(demo) {
  const looks = [['male', ['hd-gry', 'pt-blk', 'sn-wht', 'cp-blk'], 183, .3], ['female', ['jk-olv', 'pt-khk', 'sn-crm', 'bg-blk'], 174, -.25]];
  await Promise.all(looks.map(async ([k, ids, h, ry], i) => { const m = await RealAvatar.create(k); if (demo) ids.forEach((id) => m.wear(productById[id])); m.setHeight(h); m.toMannequin(); m.root.position.copy(shop.mannequinSpots[i]); m.root.rotation.y = ry; m.root.userData.productId = ids[0]; m.root.userData.home = m.root.position.clone(); const c = m.root.position; m.root.userData.box = new THREE.Box3(new THREE.Vector3(c.x - .3, .1, c.z - .25), new THREE.Vector3(c.x + .3, 2, c.z + .25)); scene.add(m.root); interactables.push(m.root); shop.mannequins[i] = m; }));
}
(async () => {
  syncCreate(); renderCart();
  try { await usePlayer(me.gender); } catch (e) { console.error(e); $('loadMsg').textContent = '아바타를 불러오지 못했어요. 새로고침해 주세요.'; return; }
  // 진열이 끝나야 매장에 들어갈 수 있음 (진열 중에 걸으면 끊김). 그동안은 아바타를 꾸미거나, 매장을 옮겨 온 경우엔 브랜드 소개를 봄
  const progress = (v) => { const pct = Math.round(Math.min(1, v) * 100); $('enter').textContent = `매장 준비 중 ${pct}%`; $('loadBar').firstElementChild.style.width = pct + '%'; if (arriving) $('loadMsg').textContent = `상품을 진열하는 중 ${pct}%`; };
  if (arriving) { for (const id of ['loadBrand', 'loadIntro', 'loadBar']) $(id).classList.remove('hidden'); loadBrands().then((bs) => { const b = bs.find((x) => x.id === brandId); if (!b) return; $('loadBrand').textContent = b.name; $('loadIntro').textContent = b.intro; }).catch(() => {}); enterStore(); }
  else { setMode('create'); $('loading').classList.add('done'); }
  progress(0); requestAnimationFrame(loop); useStaff();
  // 화면을 먼저 열고, 상품은 뒤에서 진열한다
  fetch(withBrand('/api/status')).then((r) => r.json()).then((s) => { if (s.brand && s.catalogFile) shop.applyBrandTheme({ brand: s.brand }); $('fitKey').classList.toggle('hidden', !!s.openai); $('fitGo').classList.toggle('hidden', !s.openai); }).catch(() => {});
  shop.displays.visible = false; let real = null;
  try { const r = await fetch(withBrand('/api/products')); const j = r.ok ? await r.json() : {}; await mannequins(!j.products?.length); if (j.products?.length) real = await loadRealMerch({ scene, shop, interactables, demoObjects, onProgress: progress }); } catch (e) { console.warn('상품 진열', e); }
  if (!real) shop.displays.visible = true; stocking = false; tags.update(); renderCart(); if (state.mode === 'fit') renderFit();
  progress(1); await new Promise((r) => setTimeout(r, arriving ? 700 : 150)); // 가려진 채로 몇 장면 그려 텍스처·셰이더를 미리 올림
  $('enter').disabled = false; $('enter').textContent = '매장 들어가기'; $('loading').classList.add('done'); updateHelp(); window.__store.stocked = true;
})();
