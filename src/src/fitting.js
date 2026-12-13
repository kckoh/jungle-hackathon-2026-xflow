import * as THREE from 'three';
import { priceText, buildDisplay } from './products.js';
import { tryonKey, getTryon, putTryon, clearTryons } from './tryonCache.js';

// ── 피팅룸: 내 전신 사진 + 상품 사진 → AI 실사 합성 ─────────────────────
const $ = (id) => document.getElementById(id);
let personImage = null; // dataURL
try { personImage = localStorage.getItem('nova.person') || null; } catch { /* 저장 불가 */ }
// 기본 모델 사진: data/images/default-person.jpg 가 있으면 그 사진, 없으면 밝은 배경에서 찍은 내 3D 아바타
let defaultFile; // undefined: 아직 안 찾음, null: 없음
async function defaultPerson(avatarPhoto) {
  if (defaultFile === undefined) {
    try {
      const r = await fetch('/api/local-img/default-person.jpg');
      defaultFile = r.ok ? await new Promise(async (res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(await r.blob()); }) : null;
    } catch { defaultFile = null; }
  }
  return defaultFile || avatarPhoto?.() || null;
}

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

export function createFittingRoom({ renderer, proxied, env, onOpen, onClose, avatarPhoto }) {
  let product = null, garmentDataUrl = null, busy = false, own = !!personImage; // own: 직접 올린 사진인지 (아니면 기본 모델)
  const big = $('fitBig'), [bigImg, bigActs] = big.children, [bigSave, bigClose] = bigActs.children;
  const showBig = (image) => { bigImg.src = image; bigSave.href = image; if (!big.open) big.showModal(); };
  bigClose.onclick = () => big.close(); big.addEventListener('click', (e) => { if (e.target === big || e.target === bigImg) big.close(); });
  const useDefault = async () => { personImage = await defaultPerson(avatarPhoto); own = false; };
  const request = () => ({ personImage, garmentUrl: product.image || undefined, garmentImage: garmentDataUrl || undefined, type: product.type, productName: product.name });
  const goLabel = (again) => { $('fitGo').textContent = again ? '다시 만들기' : '이미지 만들기'; };
  function showResult(image, saved) {
    const img = document.createElement('img'), a = document.createElement('a'); img.src = image; img.alt = '피팅 결과'; img.title = '크게 보기'; img.style.cursor = 'zoom-in'; img.onclick = () => showBig(image); a.className = 'dl'; a.href = image; a.download = 'nova-tryon.png'; a.textContent = '저장';
    $('fitResult').replaceChildren(img, a); if (saved) { const t = document.createElement('small'); t.className = 'saved'; t.textContent = '전에 만든 결과'; $('fitResult').append(t); }
    goLabel(true);
  }
  // 이 사진 + 이 상품으로 전에 만든 결과가 있으면 바로 보여 준다
  async function showSaved() {
    const p = product; goLabel(false); $('fitResult').innerHTML = '<span>여기에 입어본 모습이 나와요</span>'; if (!personImage || !p || busy) return;
    const key = tryonKey(request()), hit = await getTryon(key);
    if (hit && product === p && !busy && personImage && tryonKey(request()) === key) showResult(hit, true);
  }
  const showPerson = () => {
    if (personImage) { const i = document.createElement('img'); i.src = personImage; i.alt = '내 사진'; $('fitPerson').replaceChildren(i); }
    else $('fitPerson').innerHTML = '<span>눌러서 전신 사진 올리기<br><small>정면, 몸 전체가 나오게</small></span>';
    $('fitDefault').classList.toggle('on', !!personImage && !own); $('fitUpload').classList.toggle('on', !!personImage && own);
  };
  $('fitUpload').addEventListener('click', () => $('fitFile').click());
  $('fitDefault').addEventListener('click', async () => { try { localStorage.removeItem('nova.person'); } catch { /* 없음 */ } await useDefault(); showPerson(); showSaved(); });
  $('fitPerson').addEventListener('click', () => $('fitFile').click());
  $('fitFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('fitPerson').innerHTML = '<div class="spinner"></div>';
    try { personImage = await downscale(f); own = true; e.target.value = ''; } catch (err) { $('fitPerson').textContent = '사진을 읽지 못했어요: ' + (err.message || err); return; }
    try { localStorage.setItem('nova.person', personImage); } catch { /* 용량 초과 시 메모리에만 */ }
    showPerson(); showSaved();
  });
  $('fitForget').addEventListener('click', async () => { try { localStorage.removeItem('nova.person'); } catch { /* 없음 */ } clearTryons(); await useDefault(); showPerson(); showSaved(); });
  $('fitClose').addEventListener('click', close);
  $('fitBuy').addEventListener('click', () => { if (/^https?:\/\//i.test(product?.link || '')) window.open(product.link, '_blank', 'noopener'); });
  $('fitGo').addEventListener('click', generate);

  async function open(p, person = null) {
    product = p; if (person) { personImage = person; own = true; } // 피팅룸에서 쓰던 사진을 이어서 사용
    if (!personImage || !own) await useDefault(); // 기본 모델은 열 때마다 지금 아바타 모습으로
    garmentDataUrl = p.image ? null : snapshotProduct(renderer, p, 768, env);
    $('fitProdImg').src = p.image ? proxied(p.image) : garmentDataUrl;
    $('fitProdName').textContent = p.name + (p.colorName ? ` · ${p.colorName}` : '');
    $('fitProdPrice').textContent = priceText(p);
    $('fitProdMall').textContent = p.mallName ? `${p.mallName}에서 판매 중` : '';
    // 모델 착용 사진은 크게, 나머지 사진은 썸네일(클릭하면 큰 칸에 표시)
    const models = p.modelImages || [];
    $('fitModelBox').classList.toggle('hidden', !models.length); $('fitProdImg').parentElement.classList.toggle('prod', !!models.length); $('fitMidLbl').textContent = models.length ? '모델 착용' : '상품';
    if (models.length) $('fitModelImg').src = proxied(models[0]);
    const strip = $('fitGallery'); strip.replaceChildren();
    for (const u of [...models, ...(p.gallery || []).filter((x) => !models.includes(x))].slice(0, 8)) {
      const im = document.createElement('img'); im.src = proxied(u);
      im.onclick = () => { $(models.includes(u) ? 'fitModelImg' : 'fitProdImg').src = proxied(u); };
      strip.append(im);
    }
    $('fitBuy').disabled = !p.link;
    showPerson(); await showSaved();
    $('fitting').classList.remove('hidden');
    onOpen?.();
  }
  function close() { if (big.open) big.close(); $('fitting').classList.add('hidden'); onClose?.(); }

  // 만들기 버튼: 저장된 결과가 화면에 있으면 새로 만들고(다시 만들기), 없으면 저장된 것부터 찾는다
  async function generate() {
    if (busy) return;
    if (!personImage) { $('fitResult').innerHTML = '<span>먼저 왼쪽에 전신 사진을 올려주세요</span>'; return; }
    const body = request(), key = tryonKey(body), p = product, again = $('fitGo').textContent === '다시 만들기';
    if (!again) { const hit = await getTryon(key); if (hit) return showResult(hit, true); }
    busy = true; $('fitGo').disabled = true; $('fitGo').textContent = '만드는 중… 수십 초 걸려요';
    $('fitResult').innerHTML = '<div class="spinner"></div>';
    let ok = false;
    try {
      const r = await fetch('/api/tryon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.status);
      await putTryon(key, j.image); // 도중에 다른 상품을 열었어도 결과는 보관
      if (product === p) { showResult(j.image, false); ok = true; if (!$('fitting').classList.contains('hidden')) showBig(j.image); } // 만든 사진은 바로 크게
    } catch (e) {
      if (product === p) { const sp = document.createElement('span'); sp.className = 'err'; sp.textContent = '생성 실패: ' + String(e.message || e); $('fitResult').replaceChildren(sp); }
    } finally {
      busy = false; $('fitGo').disabled = false;
      if (product !== p) showSaved(); else if (!ok) goLabel(again);
    }
  }
  return { open, close, get isOpen() { return !$('fitting').classList.contains('hidden'); } };
}
