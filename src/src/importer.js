// ── 옷 가져오기: 사진(파일·붙여넣기·끌어 놓기)이나 쇼핑몰 링크 → 매장 상품 ─────────────
import { withBrand } from './brand.js';
import './importer.css';

const TYPES = [['top', '상의'], ['pants', '하의'], ['shoes', '신발'], ['cap', '모자'], ['bag', '가방']];
const STYLES = [['tee', '반팔'], ['sweat', '긴팔·니트'], ['shirt', '셔츠'], ['hoodie', '후디'], ['jacket', '재킷']];
const OWNS = [['want', '살까 고민 중'], ['mine', '내 옷']];
const MAX = 1600;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('사진을 열지 못했어요. 다른 사진을 골라 주세요.')); i.src = src; });

function toJpeg(img) {
  const s = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .92);
}
async function fileToJpeg(file) {
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '')) { // 아이폰 사진
    const { default: heic2any } = await import('heic2any'); const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: .92 }); file = Array.isArray(out) ? out[0] : out;
  }
  const url = URL.createObjectURL(file); try { return toJpeg(await loadImg(url)); } finally { URL.revokeObjectURL(url); }
}
// 배경이 깨끗한 단독컷을 앞으로: 네 귀퉁이 색이 비슷하고 밝을수록 높은 점수
function plainness(img) {
  const n = 40, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data;
  const px = []; for (let k = 0; k < n; k++) for (const i of [k, (n - 1) * n + k, k * n, k * n + n - 1]) px.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  const m = [0, 1, 2].map((k) => px.reduce((s, p) => s + p[k], 0) / px.length);
  return px.filter((p) => p.every((v, k) => Math.abs(v - m[k]) < 12)).length / px.length;
}
// 곡선을 적은 점으로 (Douglas–Peucker), 최대 400점
function simplify(pts, eps = .0015) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, l = Math.hypot(dx, dy); let best = 0, bi = 0; for (let i = a + 1; i < b; i++) { const q = l ? Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / l : Math.hypot(pts[i][0] - ax, pts[i][1] - ay); if (q > best) { best = q; bi = i; } } if (best > eps) { keep[bi] = 1; st.push([a, bi], [bi, b]); } }
  const out = pts.filter((_, i) => keep[i]); return out.length > 400 ? simplify(pts, eps * 1.6) : out.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4));
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
async function post(path, body, fail) {
  const q = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await q.json().catch(() => ({})); if (!q.ok) throw Object.assign(new Error(j.error || fail), { said: true }); return j;
}
const store = async (imageData) => (await post('/api/import', { imageData }, '사진을 올리지 못했어요. 다시 해 주세요.')).images[0];
const asUrl = (s) => { const t = (s || '').trim().split(/\s+/)[0]; if (!t || !/^(https?:\/\/|www\.|[\w-]+(\.[\w-]+)+(\/|$))/i.test(t)) return null; try { return new URL(/^https?:/i.test(t) ? t : 'https://' + t).href; } catch { return null; } };

/** onImported(product): 저장된 상품. toast(문구). open() 으로 연다 */
export function createImporter({ onImported, toast } = {}) {
  const ids = { title: 'im-title', msg: 'im-msg' }, dlg = el('dialog', 'im-dialog im-empty'); dlg.setAttribute('aria-labelledby', ids.title);
  const title = el('h2', '', '옷 가져오기'); title.id = ids.title; const close = el('button', 'close', '닫기');
  const body = el('div', 'im-body'), left = el('div'), form = el('form', 'im-form'); form.noValidate = true;

  // 넣기
  const start = el('div'), drop = el('div', 'im-drop'), pick = el('button', 'line', '사진 고르기'), file = el('input'); file.type = 'file'; file.accept = 'image/*,.heic,.heif'; file.hidden = true;
  drop.append(el('b', '', '옷 사진을 여기에 놓으세요'), el('span', '', '캡처한 화면은 붙여넣기(Ctrl+V, ⌘V)해도 돼요'), pick, file);
  const link = el('form', 'im-link'), url = el('input'); url.type = 'text'; url.inputMode = 'url'; url.autocomplete = 'off'; url.placeholder = '또는 쇼핑몰 상품 링크 붙여넣기'; url.setAttribute('aria-label', '쇼핑몰 상품 링크'); const go = el('button', 'line', '불러오기'); go.type = 'submit'; link.append(url, go);
  start.append(drop, link);

  // 사진
  const work = el('div'), stage = el('div', 'im-stage'), photo = el('img'), cutBox = el('div'), pen = el('canvas', 'im-pen'), wait = el('div', 'im-wait'), waitText = el('span'); photo.alt = '가져올 옷 사진';
  pen.tabIndex = 0; pen.setAttribute('role', 'application'); pen.setAttribute('aria-label', '옷 가장자리 그리기. 방향키로 움직이고 Enter로 점을 찍고 Backspace로 되돌려요.'); wait.append(el('div', 'spinner'), waitText); wait.setAttribute('role', 'status');
  stage.append(photo, cutBox, pen, wait);
  const shots = el('div', 'im-shots'); shots.setAttribute('role', 'group'); shots.setAttribute('aria-label', '사진 고르기');
  const tools = el('div', 'im-tools'), tDraw = el('button', 'line', '직접 따라 그리기'), tAuto = el('button', 'line', '자동으로 오리기'), tOther = el('button', 'line', '다른 옷'), tAI = el('button', 'line im-ai', 'AI로 단독컷 만들기'), pens = el('div', 'im-tools'), pDone = el('button', 'line im-done', '다 그렸어요'), pUndo = el('button', 'line', '되돌리기'), pRedo = el('button', 'line', '다시 실행'), pClear = el('button', 'line', '처음부터'), pCancel = el('button', 'line', '그만두기');
  tools.append(tAI, tDraw, tAuto, tOther); tAI.title = '모델이 입은 사진이나 배경이 복잡한 사진을 흰 배경에 펼친 상품 사진으로 바꿔요 (OpenAI 로 사진을 보냄, 10~40초)'; pens.append(pDone, pUndo, pRedo, pClear, pCancel); work.append(stage, shots, tools, pens);
  const msg = el('p', 'im-msg'); msg.id = ids.msg; msg.setAttribute('role', 'status'); left.append(start, work, msg);

  // 정보
  const field = (label, input) => { const f = el('label', 'field'), s = el('span', 'lbl', label); f.append(s, input); return f; };
  const name = el('input'); name.type = 'text'; name.maxLength = 120; name.placeholder = '예: 파란 체크 셔츠'; const price = el('input'); price.type = 'text'; price.inputMode = 'decimal'; price.maxLength = 16; price.placeholder = '예: 59000 또는 $45';
  const chips = (label, opts, get, set) => {
    const f = el('div', 'field'), l = el('span', 'lbl', label), g = el('div', 'im-chips'); l.id = 'im-l-' + opts[0][0]; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', l.id);
    const bs = opts.map(([v, t]) => { const b = el('button', '', t); b.setAttribute('role', 'radio'); b.onclick = () => { set(v); }; g.append(b); return [v, b]; });
    g.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = bs.findIndex(([, b]) => b === document.activeElement), n = bs[(i + d + bs.length) % bs.length]; set(n[0]); n[1].focus(); };
    f.append(l, g); f.sync = () => { const cur = get(); bs.forEach(([v, b], i) => { b.setAttribute('aria-checked', v === cur); b.tabIndex = v === cur || (!bs.some(([q]) => q === cur) && !i) ? 0 : -1; }); }; return f;
  };
  let S; const fresh = () => ({ src: null, list: [], type: null, style: 'tee', own: 'want', brand: '', link: '', outline: null, cut: 'none', drawing: false, busy: false });
  S = fresh(); let run = 0;
  name.addEventListener('change', () => { if (S.src && !S.busy && autoType()) { sync(); recut(); } }); // 이름을 적으면 종류를 다시 짐작
  // 종류는 이름에서 짐작해 미리 골라 둔다 (못 짐작하면 상의). 직접 고르면 그 뒤로는 건드리지 않는다
  const guessType = (t) => (/shoe|sneaker|boot|loafer|sandal|slipper|신발|스니커|부츠|로퍼|샌들|슬리퍼|운동화|구두/i.test(t) ? 'shoes' : /pants|jeans|denim|slacks|shorts|skirt|trouser|바지|팬츠|청바지|데님|슬랙스|쇼츠|스커트|치마/i.test(t) ? 'pants' : /\bcap\b|\bhat\b|beanie|모자|볼캡|비니|버킷햇/i.test(t) ? 'cap' : /\bbag\b|tote|backpack|pouch|가방|백팩|토트|파우치|크로스백|숄더백/i.test(t) ? 'bag' : null);
  const autoType = () => { if (S.type && !S.typeAuto) return false; const g = guessType(name.value) || S.type || 'top'; S.typeAuto = true; if (g === S.type) return false; S.type = g; return true; };
  const fType = chips('종류', TYPES, () => S.type, (v) => { S.typeAuto = false; if (S.type === v) return; S.type = v; sync(); recut(); }), fStyle = chips('모양', STYLES, () => S.style, (v) => { if (S.style === v) return; S.style = v; sync(); recut(); }), fOwn = chips('어떤 옷인가요?', OWNS, () => S.own, (v) => { S.own = v; sync(); });
  const submit = el('button', 'primary', '가져오기'); submit.type = 'submit'; submit.setAttribute('aria-describedby', ids.msg); form.append(field('이름', name), fType, fStyle, field('가격 (선택)', price), fOwn, submit);
  body.append(left, form); dlg.append(title, close, body); document.body.append(dlg);

  const say = (t = '', err = false) => { msg.textContent = t; msg.classList.toggle('err', err); };
  const busy = (t) => { S.busy = !!t; waitText.textContent = t || ''; sync(); };
  function sync() {
    const has = !!S.src; dlg.classList.toggle('im-empty', !has); start.hidden = has; work.hidden = !has; wait.hidden = !S.busy || !has; go.disabled = pick.disabled = S.busy; go.textContent = S.busy && !has ? '불러오는 중' : '불러오기';
    const out = !S.drawing && (S.cut === 'ok'); stage.classList.toggle('im-isout', out); photo.hidden = out; cutBox.hidden = !out; pen.hidden = !S.drawing; pens.hidden = !S.drawing; tools.hidden = S.drawing; shots.hidden = S.drawing || S.list.length < 2;
    tDraw.textContent = S.outline ? '다시 그리기' : '직접 따라 그리기'; tAuto.hidden = !S.outline; for (const b of [tAI, tDraw, tAuto, tOther, ...shots.children]) b.disabled = S.busy; tAI.hidden = !ai || !has || S.made?.has(S.src);
    fStyle.hidden = S.type !== 'top'; for (const f of [fType, fStyle, fOwn]) f.sync();
    submit.disabled = S.busy || S.drawing || !has || S.cut === 'fail';
    for (const b of shots.children) b.setAttribute('aria-pressed', b.dataset.src === S.src);
    pDone.disabled = !strokes.length || flat().length < 3; pUndo.disabled = !strokes.length; pRedo.disabled = !undone.length; pClear.disabled = !strokes.length;
  }
  function reset() { run++; S = { ...fresh(), own: S.own }; strokes = []; undone = []; name.value = price.value = url.value = file.value = ''; shots.replaceChildren(); cutBox.replaceChildren(); photo.removeAttribute('src'); say(); sync(); }

  // ── 사진 넣기 ─────────────────────────────
  async function useFile(f) {
    if (!f) return; if (!/^image\//.test(f.type) && !/\.(heic|heif|jpe?g|png|webp|avif)$/i.test(f.name || '')) return say('사진 파일을 넣어 주세요.', true);
    reset(); const r = run; busy('사진 여는 중'); say('사진을 여는 중이에요.');
    try { const d = await store(await fileToJpeg(f)); if (r !== run) return; S.src = d; await show(); } catch (e) { if (r === run) { busy(); say(e.said ? e.message : '사진을 열지 못했어요. 다른 사진을 골라 주세요.', true); } }
  }
  async function useLink(v) {
    const u = asUrl(v); if (!u) return say('상품 링크를 확인해 주세요. https:// 로 시작하는 주소예요.', true);
    reset(); url.value = u; const r = run; busy('불러오는 중'); say('상품 정보를 불러오는 중이에요.');
    try {
      const j = await post('/api/import', { url: u }, '상품을 불러오지 못했어요. 사진을 저장해서 올려 주세요.'); if (r !== run) return;
      const imgs = (await Promise.all(j.images.map((s, i) => loadImg(s).then((im) => ({ s, i, im, k: plainness(im) }), () => null)))).filter((x) => x && Math.min(x.im.naturalWidth, x.im.naturalHeight) >= 160); if (r !== run) return;
      if (!imgs.length) throw new Error('이 페이지에서 쓸 만한 사진을 찾지 못했어요. 사진을 저장해서 올려 주세요.');
      for (const x of imgs) if (/\.(avif|gif)$/i.test(x.s)) x.s = await store(toJpeg(x.im)); // AI 피팅이 읽을 수 있는 형식으로
      if (r !== run) return; imgs.sort((a, b) => (b.k > .85) - (a.k > .85) || a.i - b.i);
      S.list = imgs.map((x) => x.s); S.brand = j.brand || ''; S.link = j.link || u; S.type = j.type || null; S.style = j.style || 'tee'; name.value = j.name || ''; price.value = j.priceLabel || (j.price ? String(j.price) : '');
      S.src = S.list[0]; thumbs();
      await show();
    } catch (e) { if (r === run) { S.src = null; S.list = []; busy(); say(e instanceof TypeError ? '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' : e.message, true); } }
  }
  function thumbs() { // 고를 수 있는 사진들 (AI 가 만든 단독컷에는 표시)
    shots.replaceChildren(...S.list.map((s, i) => { const b = el('button'), im = el('img'); im.src = s; im.alt = ''; b.dataset.src = s; if (S.made?.has(s)) b.classList.add('im-made'); b.setAttribute('aria-label', S.made?.has(s) ? `AI 단독컷 ${i + 1}` : `사진 ${i + 1}`); b.onclick = () => { if (S.src === s || S.busy) return; run++; S.src = s; S.outline = null; strokes = []; undone = []; show(); }; b.append(im); return b; }));
  }
  // ── AI 단독컷: 지금 사진을 서버가 OpenAI 로 보내 흰 배경에 펼친 상품 사진으로 바꿔 온다 ─────────────
  let ai = false; fetch(withBrand('/api/status')).then((r) => r.json()).then((j) => { ai = !!j.openai; sync(); }).catch(() => {});
  tAI.onclick = async () => {
    if (S.busy || !S.src) return; const r = ++run, from = S.src; autoType(); busy('AI가 단독컷을 만드는 중 (10~40초)'); say('사진을 OpenAI 로 보내 펼친 상품 사진으로 바꾸는 중이에요.');
    try {
      const j = await post('/api/flatten', { image: from, type: S.type, name: name.value.trim() }, '단독컷을 만들지 못했어요. 다시 해 주세요.'); if (r !== run) return;
      await loadImg(j.image); if (r !== run) return;
      (S.made ||= new Set()).add(j.image); if (!S.list.length) S.list = [from]; if (!S.list.includes(j.image)) S.list.unshift(j.image);
      S.src = j.image; S.outline = null; strokes = []; undone = []; thumbs(); await show();
      if (S.src === j.image && S.cut === 'ok') say('AI가 만든 단독컷이에요. 무늬나 로고가 원본과 다르면 원본 사진을 다시 골라 주세요.');
    } catch (e) { if (r === run) { busy(); say(e instanceof TypeError ? '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' : e.message, true); } }
  };
  async function show() { // 고른 사진을 무대에 올리고 바로 오려 본다
    autoType(); photo.src = S.src; await recut();
  }

  // ── 오리기 ─────────────────────────────
  function localCut(img) { // 손으로 그린 선대로 자른 미리보기
    const w = img.naturalWidth, h = img.naturalHeight, p = S.outline.map(([x, y]) => [x * w, y * h]), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0));
    c.width = Math.max(1, (Math.max(...xs) - x0) * k); c.height = Math.max(1, (Math.max(...ys) - y0) * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(-x0, -y0); g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.clip(); g.drawImage(img, 0, 0); return c;
  }
  async function recut() {
    if (!S.src || S.drawing) return; const r = ++run, src = S.src, outline = S.outline; S.cut = 'none'; busy('옷만 오리는 중'); say();
    let res = null;
    try { const m = await import('./photoGarment.js'); if (m.tryCutout) res = await m.tryCutout({ id: 'import-preview', image: src, name: name.value, type: S.type || 'top', style: S.type === 'top' || !S.type ? S.style : undefined, outline: outline || undefined }); } catch (e) { console.warn('오리기 미리보기', e); res = { ok: false }; }
    if (r !== run) return; let node = null;
    try { const p = res?.ok && res.preview; if (typeof p === 'string') { node = await loadImg(p); } else if (p instanceof Element) node = p; else if (outline && (res === null || res.ok)) node = localCut(await loadImg(src)); } catch { /* 미리보기 없음 */ }
    if (r !== run) return; S.busy = false;
    if (res && !res.ok && !outline && ai && !S.made?.has(src)) { S.cut = 'fail'; say('배경이 복잡해서 자동으로 오리지 못했어요. \'AI로 단독컷 만들기\'를 누르거나 직접 따라 그려 주세요.', true); }
    else if (node) { node.classList.add('im-cut'); if (node.tagName === 'IMG') node.alt = '오려 낸 옷'; else { node.setAttribute('role', 'img'); node.setAttribute('aria-label', '오려 낸 옷'); } cutBox.replaceChildren(node); S.cut = 'ok'; say(outline ? '그린 선대로 오렸어요.' : '옷만 오렸어요. 모양이 이상하면 직접 따라 그려 주세요.'); }
    else if (res && !res.ok) { S.cut = 'fail'; say(outline ? '그린 선으로 오리지 못했어요. 옷 전체를 한 바퀴 둘러 다시 그려 주세요.' : S.list.length > 1 ? '배경이 복잡해서 자동으로 오리지 못했어요. 다른 사진을 고르거나 직접 따라 그려 주세요.' : '배경이 복잡해서 자동으로 오리지 못했어요. 직접 따라 그려 주세요.', true); }
    sync();
  }

  // ── 따라 그리기: 끌면 선, 누르면 점. strokes 는 한 번에 그은 선들 ─────────────
  let strokes = [], undone = [], down = null, cur = [.5, .5], keys = false;
  const flat = () => strokes.flat();
  const rect = () => { const w = pen.clientWidth, h = pen.clientHeight, iw = photo.naturalWidth || 1, ih = photo.naturalHeight || 1, k = Math.min(w / iw, h / ih); return [(w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k]; };
  const toN = (e) => { const b = pen.getBoundingClientRect(), [x, y, w, h] = rect(); return [Math.min(1, Math.max(0, (e.clientX - b.left - x) / w)), Math.min(1, Math.max(0, (e.clientY - b.top - y) / h))]; };
  function paint() {
    if (!S.drawing) return; const dpr = Math.min(2, devicePixelRatio || 1), W = pen.clientWidth, H = pen.clientHeight; pen.width = W * dpr; pen.height = H * dpr; const g = pen.getContext('2d'); g.scale(dpr, dpr); const [x, y, w, h] = rect(), P = flat().map((p) => [x + p[0] * w, y + p[1] * h]);
    if (P.length) {
      const path = () => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); };
      if (P.length > 2) { g.fillStyle = 'rgba(27,25,22,.5)'; g.beginPath(); g.rect(x, y, w, h); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill('evenodd'); g.setLineDash([5, 5]); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(...P[P.length - 1]); g.lineTo(...P[0]); g.stroke(); g.setLineDash([]); }
      g.lineJoin = g.lineCap = 'round'; path(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); path(); g.strokeStyle = '#c8402a'; g.lineWidth = 2.5; g.stroke();
      for (const s of strokes) if (s.length === 1) { g.beginPath(); g.arc(x + s[0][0] * w, y + s[0][1] * h, 4, 0, 7); g.fillStyle = '#c8402a'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
      g.beginPath(); g.arc(...P[0], 6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#c8402a'; g.stroke();
    }
    if (keys) { const cx = x + cur[0] * w, cy = y + cur[1] * h; g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy); g.moveTo(cx, cy - 11); g.lineTo(cx, cy + 11); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#1b1916'; g.stroke(); }
  }
  const changed = () => { sync(); paint(); };
  pen.addEventListener('pointerdown', (e) => { if (e.button || down != null) return; e.preventDefault(); pen.focus({ preventScroll: true }); keys = false; down = e.pointerId; pen.setPointerCapture(e.pointerId); strokes.push([toN(e)]); undone = []; changed(); });
  pen.addEventListener('pointermove', (e) => { if (e.pointerId !== down) return; const s = strokes[strokes.length - 1], [, , w, h] = rect(); for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = toN(q), l = s[s.length - 1]; if (Math.hypot((p[0] - l[0]) * w, (p[1] - l[1]) * h) > 2.5) s.push(p); } paint(); });
  const up = (e) => { if (e.pointerId !== down) return; down = null; changed(); }; pen.addEventListener('pointerup', up); pen.addEventListener('pointercancel', up);
  const undo = () => { if (strokes.length) { undone.push(strokes.pop()); changed(); } }, redo = () => { if (undone.length) { strokes.push(undone.pop()); changed(); } };
  pen.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.shiftKey ? .04 : .01;
    if (d) { keys = true; cur = cur.map((v, i) => Math.min(1, Math.max(0, v + d[i] * k))); paint(); } else if (e.key === 'Enter' || e.key === ' ') { keys = true; strokes.push([[...cur]]); undone = []; changed(); } else if (e.key === 'Backspace') undo(); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') (e.shiftKey ? redo : undo)(); else return; e.preventDefault();
  });
  function draw(on) { S.drawing = on; if (on) { strokes = S.outline ? [S.outline.map((p) => [...p])] : []; undone = []; say('옷 가장자리를 따라 한 바퀴 그려 주세요. 끌면 선, 누르면 점이 이어져요.'); } changed(); if (on) pen.focus({ preventScroll: true }); else tDraw.focus({ preventScroll: true }); }
  tDraw.onclick = () => draw(true); pUndo.onclick = undo; pRedo.onclick = redo; pClear.onclick = () => { strokes = []; undone = []; changed(); };
  const stopDraw = () => { draw(false); if (S.cut === 'fail') say('직접 따라 그려 주세요.', true); else say(); }; pCancel.onclick = stopDraw;
  pDone.onclick = () => { const p = simplify(flat()); if (p.length < 3 || area(p) < .01) return say('그린 부분이 너무 작아요. 옷 전체를 한 바퀴 둘러 주세요.', true); S.outline = p; draw(false); recut(); };
  tAuto.onclick = () => { S.outline = null; recut(); }; tOther.onclick = () => { reset(); pick.focus(); };
  new ResizeObserver(paint).observe(stage);

  // ── 저장 ─────────────────────────────
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (submit.disabled) return; if (!name.value.trim()) { say('이름을 적어 주세요.', true); name.focus(); return; } if (!S.type) { say('옷 종류를 골라 주세요.', true); fType.querySelector('button').focus(); return; }
    const r = ++run; busy('가져오는 중'); say();
    try {
      const b = { name: name.value.trim(), type: S.type, style: S.type === 'top' ? S.style : undefined, price: price.value.trim(), brand: S.brand, link: S.link, outline: S.outline || undefined, mine: S.own === 'mine' || undefined, image: S.src };
      const j = await post(withBrand('/api/catalog'), b, '저장하지 못했어요. 다시 해 주세요.');
      // 저장은 끝났으므로 도중에 창을 닫았어도 매장에는 알린다
      try { await onImported?.(j.product); toast?.(`'${j.product.name}' 가져왔어요`); } catch (err) { console.error(err); toast?.('옷은 저장했어요. 새로고침하면 매장에 보여요.'); }
      if (r === run) { reset(); dlg.close(); }
    } catch (err) { if (r === run) { busy(); say(err instanceof TypeError ? '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' : err.message, true); } }
  });

  // ── 입력 연결 ─────────────────────────────
  pick.onclick = () => file.click(); file.onchange = () => useFile(file.files[0]); link.addEventListener('submit', (e) => { e.preventDefault(); useLink(url.value); });
  const saving = () => S.busy && !!S.src;
  const incoming = (dt) => { if (saving() || S.drawing) return false; const f = [...dt.files].find((x) => /^image\//.test(x.type) || /\.(heic|heif)$/i.test(x.name)); if (f) { useFile(f); return true; } const u = asUrl(dt.getData('text/uri-list') || dt.getData('text/plain')); if (u) { useLink(u); return true; } return false; };
  dlg.addEventListener('paste', (e) => { const field = e.target.closest?.('input'); if (field && field !== url && !e.clipboardData.files.length) return; if (incoming(e.clipboardData)) e.preventDefault(); });
  document.addEventListener('paste', (e) => { if (dlg.open && !dlg.contains(e.target) && incoming(e.clipboardData)) e.preventDefault(); });
  dlg.addEventListener('dragover', (e) => { e.preventDefault(); dlg.classList.add('im-over'); }); dlg.addEventListener('dragleave', (e) => { if (!dlg.contains(e.relatedTarget)) dlg.classList.remove('im-over'); });
  dlg.addEventListener('drop', (e) => { e.preventDefault(); dlg.classList.remove('im-over'); if (!incoming(e.dataTransfer) && !S.busy && !S.drawing) say('사진이나 상품 링크를 놓아 주세요.', true); });
  dlg.addEventListener('keydown', (e) => e.stopPropagation()); dlg.addEventListener('keyup', (e) => e.stopPropagation()); // 매장 이동 키와 겹치지 않게
  dlg.addEventListener('cancel', (e) => { if (S.drawing) { e.preventDefault(); stopDraw(); } }); close.onclick = () => dlg.close(); dlg.addEventListener('close', () => { if (!saving()) reset(); });

  sync();
  return { open() { if (dlg.open) return; reset(); dlg.showModal(); pick.focus(); } };
}
