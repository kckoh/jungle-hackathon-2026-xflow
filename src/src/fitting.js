import * as THREE from 'three';
import { priceText, buildDisplay } from './products.js';
import { tryonKey, getTryon, putTryon, clearTryons, listTryons } from './tryonCache.js';

// ── 피팅룸: 내 전신 사진 + 상품 사진 → AI 실사 합성 ─────────────────────
const $ = (id) => document.getElementById(id);
// 기본 사진: public/fitting/default-person.jpg (정면 전신 사진). 못 불러오면 밝은 배경에서 찍은 내 3D 아바타
const DEFAULT_PHOTO = '/fitting/default-person.jpg';
const toDataUrl = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
let defaultFile; // undefined: 아직 안 찾음, null: 없음
async function defaultPhoto() {
  if (defaultFile === undefined) {
    try { const r = await fetch(DEFAULT_PHOTO); defaultFile = r.ok && /^image\//.test(r.headers.get('content-type') || '') ? await toDataUrl(await r.blob()) : null; } catch { defaultFile = null; }
  }
  return defaultFile;
}
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { /* 없음 */ } } };

/** 내 아바타를 밝은 회색 배경 앞에 세워 정면 전신 사진으로 (기본 모델 사진이 없을 때 사용) */
export function snapshotAvatar(renderer, root, heightM, env = null, w = 768, h = 1152) {
  const scene = new THREE.Scene(), home = root.parent, keep = [root.position.clone(), root.rotation.y];
  scene.background = new THREE.Color(0xe7eaed); scene.environment = env; scene.environmentIntensity = .7; scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b3aa, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(1.5, 3, 4); scene.add(dl);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0xdfe3e7 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  root.position.set(0, 0, 0); root.rotation.y = 0; scene.add(root);
  const cam = new THREE.PerspectiveCamera(24, w / h, .1, 40), dist = heightM * 1.16 / (2 * Math.tan(THREE.MathUtils.degToRad(12)));
  cam.position.set(0, heightM * .52, dist); cam.lookAt(0, heightM * .52, 0); cam.layers.enableAll();
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev);
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose();
  root.position.copy(keep[0]); root.rotation.y = keep[1]; if (home) home.add(root); else scene.remove(root); floor.geometry.dispose();
  for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) { const v = px[i + k] / 255; px[i + k] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } px[i + 3] = 255; } // 선형 → sRGB
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); // 상하 반전
  g.putImageData(id, 0, 0);
  return cv.toDataURL('image/jpeg', .92);
}

// 큰 사진은 긴 변 1280px JPEG 로 줄여서 전송
async function downscale(file, max = 1280) {
  // 아이폰 HEIC 사진은 크롬에서 바로 못 읽어서 JPEG 로 변환
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
    const { default: heic2any } = await import('heic2any');
    const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    file = Array.isArray(out) ? out[0] : out;
  }
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

// 데모(3D) 상품은 사진이 없으므로 3D 모델을 흰 배경에 렌더링해서 상품 사진으로 사용
export function snapshotProduct(renderer, p, size = 768, env = null) {
  const scene = new THREE.Scene(); if (size > 500) scene.background = new THREE.Color(0xffffff); scene.environment = env; scene.environmentIntensity = .6;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x998f80, 1.5));
  const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(1, 2, 3); scene.add(dl);
  const obj = buildDisplay(p); if (p.type === 'shoes') obj.rotation.set(.25, 1, 0); if (p.type === 'cap') obj.rotation.set(.2, .5, 0); scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj); const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const dist = Math.max(s.x, s.y) / (2 * Math.tan(THREE.MathUtils.degToRad(15))) * 1.25;
  cam.position.set(c.x, c.y, c.z + dist); cam.lookAt(c);
  const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  const prev = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.setClearAlpha(0);
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(prev); renderer.setClearAlpha(alpha);
  const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
  rt.dispose();
  for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) { const v = px[i + k] / 255; px[i + k] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } // 렌더 타깃은 선형 → sRGB
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); const id = g.createImageData(size, size);
  for (let y = 0; y < size; y++) id.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); // 상하 반전
  g.putImageData(id, 0, 0);
  return cv.toDataURL('image/png');
}

// ── 피팅룸 화면 ─────────────────────────────────────────────
// 왼쪽: 입혀 볼 사진(기본 사진 / 내 3D 아바타 / 내가 올린 사진 / 앞에서 만든 결과)
// 가운데: 3D 아바타, 그 아래 지금 입은 옷 목록 (누르면 실제 상품·모델 사진이 아바타 위로 올라옴)
// 오른쪽: 만든 결과 기록. 결과는 다음 옷을 입힐 바탕이 되어 옷을 하나씩 겹쳐 입히거나 바꿔 입힐 수 있다.
const TYPE_NAME = { top: '상의', pants: '하의', shoes: '신발', cap: '모자', bag: '가방' };
const SRC_NAME = { default: '기본 사진', avatar: '내 3D 아바타', mine: '내가 올린 사진' };

// 결과 PNG 는 커서, 다음 입히기에 보낼 때는 JPEG 로 줄인다
function toJpeg(dataUrl, max = 1280) {
  if (!/^data:image\/png/.test(dataUrl)) return Promise.resolve(dataUrl);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .9)); };
    img.onerror = () => res(dataUrl); img.src = dataUrl;
  });
}

export function createFittingRoom({ renderer, proxied, env, onOpen, onClose, avatarPhoto, getWorn = () => [], takeOff, onMore }) {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // 바탕 사진: { src: 'default'|'avatar'|'mine'|'result', image, applied: { type: { id, name } }, key? }
  let src = ls.get('nova.personSrc') || 'default', mine = ls.get('nova.person'), base = null, busy = false, history = [], viewing = null, shown = null;
  if (src === 'mine' && !mine) src = 'default';
  const garmentShots = new Map(); // 3D 데모 상품은 사진이 없어서 렌더링한 사진을 씀
  const garmentOf = (p) => (p.image ? { garmentUrl: p.image } : { garmentImage: garmentShots.get(p.id) || (garmentShots.set(p.id, snapshotProduct(renderer, p, 768, env)), garmentShots.get(p.id)) });
  const big = $('fitBig'), [bigImg, bigActs] = big.children, [bigSave, bigClose] = bigActs.children;
  const showBig = (image) => { bigImg.src = image; bigSave.href = image; if (!big.open) big.showModal(); };
  bigClose.onclick = () => big.close(); big.addEventListener('click', (e) => { if (e.target === big || e.target === bigImg) big.close(); });

  async function sourceImage(kind) {
    if (kind === 'mine' && mine) return mine;
    if (kind === 'avatar') return avatarPhoto?.() || null;
    return (await defaultPhoto()) || avatarPhoto?.() || null;
  }
  async function useSource(kind) {
    src = kind; ls.set('nova.personSrc', kind);
    base = { src: kind, image: await sourceImage(kind), applied: {} };
    render();
  }
  function useResult(h) { base = { src: 'result', image: h.image, applied: h.applied || {}, key: h.key }; viewing = h; render(); }

  // 아직 바탕 사진에 입혀지지 않은 옷 (같은 종류의 다른 옷이 입혀져 있으면 바꿔 입힘)
  const pending = () => getWorn().filter((p) => base?.applied[p.type]?.id !== p.id);

  function renderPerson() {
    const box = $('fitPerson');
    if (base?.image) { const i = el('img'); i.src = base.image; i.alt = '입혀 볼 사진'; box.replaceChildren(i); }
    else box.innerHTML = '<span>사진이 없어요<br><small>아래 사진 변경에서 골라 주세요</small></span>';
    const names = Object.values(base?.applied || {}).map((a) => a.name);
    $('fitBaseNote').textContent = base?.src === 'result' ? `만든 결과에 이어 입혀요${names.length ? ` · 입힌 옷: ${names.join(', ')}` : ''}` : SRC_NAME[base?.src] || '';
    const opts = [['default', '기본 사진'], ['avatar', '3D 아바타'], ...(mine ? [['mine', '내 사진']] : [])];
    $('fitPicker').replaceChildren(...opts.map(([k, n]) => { const b = el('button', base?.src === k ? 'on' : '', n); b.type = 'button'; b.onclick = () => { useSource(k); $('fitPicker').classList.add('hidden'); }; return b; }),
      Object.assign(el('button', 'up', '사진 올리기'), { type: 'button', onclick: () => $('fitFile').click() }));
  }
  function renderStrip() {
    const worn = getWorn(), strip = $('fitStrip');
    const cards = worn.map((p) => {
      const done = base?.applied[p.type]?.id === p.id, c = el('div', 'fit-card' + (shown?.id === p.id ? ' on' : '')), b = el('button', 'pick'), im = el('img');
      im.src = p.image ? proxied(p.image) : garmentOf(p).garmentImage; im.alt = p.name; b.title = '상품 사진 보기';
      b.append(im, el('b', '', p.name), el('small', done ? 'ok' : '', done ? '입힘' : `${TYPE_NAME[p.type] || ''} · 입힐 옷`)); b.onclick = () => (shown?.id === p.id ? hideShow() : showProduct(p));
      const x = el('button', 'x', '×'); x.title = '벗기'; x.setAttribute('aria-label', `${p.name} 벗기`); x.onclick = () => { if (shown?.id === p.id) hideShow(); takeOff?.(p.type); render(); };
      c.append(b, x); return c;
    });
    const more = el('button', 'fit-more'); more.append(el('i', '', '+'), el('span', '', '옷 더 고르기')); more.onclick = () => { close(true); onMore?.(); };
    strip.replaceChildren(...(cards.length ? cards : [el('p', 'empty', '아직 입은 옷이 없어요')]), more);
  }
  function renderGo() {
    const todo = pending(), go = $('fitGo');
    go.disabled = busy || !base?.image || !todo.length;
    go.textContent = busy ? '만드는 중… 수십 초 걸려요' : !getWorn().length ? '먼저 옷을 골라 주세요' : todo.length ? `${todo.length}벌 입혀서 이미지 만들기` : '모두 입혀졌어요';
    $('fitPlan').textContent = todo.length && !busy ? `입힐 옷: ${todo.map((p) => p.name).join(', ')}` : '';
  }
  function renderResults() {
    const box = $('fitResult'), h = viewing;
    if (h) {
      const img = el('img'), a = el('a', 'dl', '저장'); img.src = h.image; img.alt = '입어본 모습'; img.title = '크게 보기'; img.style.cursor = 'zoom-in'; img.onclick = () => showBig(h.image); a.href = h.image; a.download = 'xflow-tryon.png';
      box.replaceChildren(img, a);
      $('fitResultNote').textContent = '입힌 옷: ' + Object.values(h.applied || {}).map((x) => x.name).join(', ');
    } else if (!busy) { box.innerHTML = '<span>여기에 입어본 모습이 나와요</span>'; $('fitResultNote').textContent = ''; }
    $('fitUseResult').classList.toggle('hidden', !h || base?.key === h.key);
    $('fitHistory').replaceChildren(...history.map((x) => { const b = el('button', x.key === h?.key ? 'on' : ''), im = el('img'); im.src = x.image; im.alt = '만든 결과'; b.title = Object.values(x.applied || {}).map((y) => y.name).join(', '); b.append(im); if (x.key === base?.key) b.append(el('small', '', '바탕')); b.onclick = () => { viewing = x; renderResults(); }; return b; }));
    $('fitHistLbl').classList.toggle('hidden', !history.length);
  }
  const render = () => { renderPerson(); renderStrip(); renderGo(); renderResults(); };

  // 가운데: 상품 사진 / 모델 착용 사진을 아바타 위로 올려서 보여 준다
  function showProduct(p) {
    shown = p;
    const shots = [...(p.modelImages || []), p.image, ...(p.gallery || [])].filter((u, i, a) => u && a.indexOf(u) === i).slice(0, 10);
    const first = shots[0] ? proxied(shots[0]) : garmentOf(p).garmentImage;
    $('fitShowImg').src = first; $('fitShowImg').alt = p.name;
    $('fitShowThumbs').replaceChildren(...shots.map((u) => { const im = el('img'); im.src = proxied(u); im.alt = ''; im.onclick = () => { $('fitShowImg').src = im.src; }; return im; }));
    $('fitShowName').textContent = p.name + (p.colorName ? ` · ${p.colorName}` : '');
    $('fitShowPrice').textContent = priceText(p); $('fitShowMall').textContent = p.mallName ? `${p.mallName}에서 판매 중` : '';
    $('fitBuy').classList.toggle('hidden', !/^https?:\/\//i.test(p.link || ''));
    $('fitShow').classList.add('on'); renderStrip();
  }
  function hideShow() { shown = null; $('fitShow').classList.remove('on'); renderStrip(); }
  $('fitShowClose').addEventListener('click', hideShow);
  $('fitBuy').addEventListener('click', () => { if (/^https?:\/\//i.test(shown?.link || '')) window.open(shown.link, '_blank', 'noopener'); });

  $('fitChange').addEventListener('click', () => $('fitPicker').classList.toggle('hidden'));
  $('fitFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('fitPerson').innerHTML = '<div class="spinner"></div>'; $('fitPicker').classList.add('hidden');
    try { mine = await downscale(f); e.target.value = ''; } catch (err) { $('fitPerson').textContent = '사진을 읽지 못했어요: ' + (err.message || err); return; }
    ls.set('nova.person', mine); useSource('mine');
  });
  $('fitUseResult').addEventListener('click', () => { if (viewing) useResult(viewing); });
  $('fitForget').addEventListener('click', async () => { ls.del('nova.person'); ls.del('nova.personSrc'); mine = null; await clearTryons(); history = []; viewing = null; await useSource('default'); });
  $('fitClose').addEventListener('click', () => close(true));
  $('fitGo').addEventListener('click', generate);

  async function open() {
    history = await listTryons();
    if (!base) await useSource(src); else if (base.src === 'avatar') await useSource('avatar'); // 3D 아바타는 열 때마다 지금 모습으로
    hideShow(); render();
    $('fitting').classList.remove('hidden');
    onOpen?.();
  }
  /** ESC: 올라온 상품 사진이 있으면 그것부터 내린다 */
  function close(force = false) {
    if (!force && shown) return hideShow();
    if (big.open) big.close(); $('fitPicker').classList.add('hidden'); $('fitting').classList.add('hidden'); onClose?.();
  }

  // 아직 안 입힌 옷을 바탕 사진 위에 한 번에 입힌다. 결과는 기록에 남고 다음 바탕이 된다.
  async function generate() {
    const todo = pending(); if (busy || !base?.image || !todo.length) return;
    const from = base, garments = todo.map((p) => ({ ...garmentOf(p), type: p.type, productName: p.name }));
    const key = tryonKey({ personImage: from.image, garmentUrl: todo.map((p) => p.id).sort().join('+'), type: 'set' });
    const applied = { ...from.applied }; for (const p of todo) applied[p.type] = { id: p.id, name: p.name };
    const finish = (image) => { const h = { key, image, applied, t: Date.now() }; history = [h, ...history.filter((x) => x.key !== key)]; useResult(h); return h; };
    const hit = await getTryon(key);
    if (hit) { await putTryon(key, hit, { applied }); finish(hit); return; }
    busy = true; viewing = null; renderGo(); $('fitResult').innerHTML = '<div class="spinner"></div>'; $('fitResultNote').textContent = `${todo.map((p) => p.name).join(', ')} 입히는 중`;
    try {
      const r = await fetch('/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ personImage: await toJpeg(from.image), garments }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.status);
      await putTryon(key, j.image, { applied });
      busy = false; finish(j.image);
    } catch (e) {
      busy = false; render(); const sp = el('span', 'err', '생성 실패: ' + String(e.message || e)); $('fitResult').replaceChildren(sp);
    }
  }
  return { open, close, refresh: () => { if (!$('fitting').classList.contains('hidden')) render(); }, get isOpen() { return !$('fitting').classList.contains('hidden'); } };
}
