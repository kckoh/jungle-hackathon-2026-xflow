// 브랜드 매장 첫 화면에 뜨는 15초 모션 그래픽 인트로.
// - 페이지가 열릴 때마다(= 매장에 처음 들어올 때, 다른 매장으로 옮길 때) 그 브랜드의 인트로가 재생돼요.
// - 오른쪽 위 "닫기" 또는 ESC 로 바로 닫히고, 15초가 끝나면 스스로 열리며 뒤의 매장이 드러나요.
// - 주소에 ?intro=0 을 붙이면 건너뛰어요 (개발할 때).
// - 소리는 브라우저가 클릭 전엔 못 내게 막아서, 오른쪽 위 '소리 켜기'를 누르면 그 장면부터 들려요 (sound.js, scores.js).
// - 3D 매장은 인트로 뒤에서 그대로 불러와요. 무거운 첫 준비가 끝나면 0초부터 재생하고,
//   그 뒤로는 컴포지터 애니메이션(transform/opacity)이라 매장이 일을 해도 잘 끊기지 않아요.
import './intro.css';
import { brandId } from '../brand.js';
import { Timeline, EASE } from './timeline.js';
import { h, U, loadImage } from './dom.js';
import ader from './ader.js';
import hatchingroom from './hatchingroom.js';
import { createSound } from './sound.js';
import SCORES from './scores.js';

const SCENES = { ader, hatchingroom };
const DUR = 15;
const proxied = (url) => (/^(\/|data:|blob:)/.test(url) ? url : '/api/img?url=' + encodeURIComponent(url));

function chrome(root, tl, scene) {
  const dept = (document.querySelector('#loading .logo')?.textContent || '').trim();
  const top = h('div', { class: 'ix-top' }, dept && h('b', {}, dept), h('span', {}, `${scene.name}  —  Brand intro`));
  const close = h('button', { class: 'ix-btn ix-close', type: 'button', 'aria-label': '소개 영상 닫기' }, h('span', {}, '닫기'), h('i', { 'aria-hidden': 'true' }));
  const sound = h('button', { class: 'ix-btn ix-sound', type: 'button', 'aria-pressed': 'false' },
    h('i', { class: 'ix-eq', 'aria-hidden': 'true' }, h('b'), h('b'), h('b'), h('b')), h('span', {}, '소리 켜기'));
  const acts = h('div', { class: 'ix-acts' }, sound, close);
  const tc = h('span', { class: 'ix-tc' }, '00:00:00');
  const fill = h('i', { class: 'ix-fill' });
  const ticks = scene.chapters.map(([t]) => h('i', { class: 'ix-tick', style: { left: `${(t / DUR) * 100}%` } }));
  const chs = scene.chapters.map(([, name], i) => h('span', { class: 'ix-chap' }, h('em', {}, String(i + 1).padStart(2, '0')), name));
  const src = h('span', { class: 'ix-src' }, `TEXT  ${scene.source}`);
  const bot = h('div', { class: 'ix-bot' }, h('div', { class: 'ix-brow' }, tc, h('div', { class: 'ix-chaps' }, chs), src), h('div', { class: 'ix-bar' }, fill, ticks));
  root.append(top, bot, acts);

  tl.to([top, bot], [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], 0.3, 0.8, EASE.out, { stagger: 0.1 });
  // 닫기 버튼은 재생 전(매장 준비 중)에도 보여야 해서 처음부터 켜 둬요
  tl.to(fill, [{ scale: '0 1' }, { scale: '1 1' }], 0, DUR, EASE.linear);
  const master = tl.anims[tl.anims.length - 1];
  // 지금 장(chapter) 이름만 진하게
  scene.chapters.forEach(([a], i) => {
    const b = scene.chapters[i + 1]?.[0] ?? DUR, lo = 0.32, A = a / DUR, B = b / DUR, f = [{ opacity: lo, offset: 0 }];
    if (A > 0) f.push({ opacity: lo, offset: A });
    f.push({ opacity: 1, offset: Math.min(1, A + 0.006) }, { opacity: 1, offset: B });
    if (B < 1) f.push({ opacity: lo, offset: Math.min(1, B + 0.006) }, { opacity: lo, offset: 1 });
    tl.to(chs[i], f, 0, DUR, EASE.linear);
  });
  tl.to([top, bot], fade(1, 0), scene.chromeOut, 0.3, EASE.soft);
  tl.to(acts, fade(1, 0), scene.closeOut, 0.4, EASE.soft);
  return { close, sound, tc, master };
}
const fade = (a, b) => [{ opacity: a }, { opacity: b }];

/** 상품 사진에서 대표색 하나 (가장자리 = 배경색은 뺌) */
function dominant(img) {
  const S = 48, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data, px = (x, y) => { const k = (y * S + x) * 4; return [d[k], d[k + 1], d[k + 2], d[k + 3]]; };
  const edge = []; for (let i = 0; i < S; i++) edge.push(px(i, 0), px(i, S - 1), px(0, i), px(S - 1, i));
  const bgc = [0, 1, 2].map((c) => edge.reduce((a, p) => a + p[c], 0) / edge.length);
  const bins = new Map();
  for (let y = 2; y < S - 2; y++) for (let x = 2; x < S - 2; x++) {
    const [r, gg, b, a] = px(x, y);
    if (a < 200 || dist([r, gg, b], bgc) < 34 || (r + gg + b) / 3 > 244) continue;
    const key = ((r >> 5) << 6) | ((gg >> 5) << 3) | (b >> 5), e = bins.get(key) || [0, 0, 0, 0];
    e[0]++; e[1] += r; e[2] += gg; e[3] += b; bins.set(key, e);
  }
  let best = null; for (const e of bins.values()) if (!best || e[0] > best[0]) best = e;
  return best && best[0] > 40 ? [best[1] / best[0], best[2] / best[0], best[3] / best[0]] : null;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

async function palette(urls, n = 6) {
  const cols = [];
  for (const u of urls) {
    if (cols.length >= n) break;
    try { const c = dominant(await loadImage(proxied(u))); if (c && cols.every((x) => dist(c, x) > 40)) cols.push(c); } catch { /* 이 사진은 건너뜀 */ }
  }
  return cols.map(hex);
}

export function mountIntro(scene) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = h('div', { id: 'intro', 'data-brand': scene.id, role: 'dialog', 'aria-modal': 'true', 'aria-label': `${scene.name} 브랜드 소개 영상 (15초)` });
  document.body.append(root);
  const probe = h('div', { style: { position: 'absolute', width: U(100), height: '1px', visibility: 'hidden' } });
  root.append(probe); const uPx = probe.getBoundingClientRect().width / 100 || 1; probe.remove();

  const tl = new Timeline(DUR);
  const api = scene.build({ root, tl, uPx }) || {};
  const { close, sound, tc, master } = chrome(root, tl, scene);
  const audio = SCORES[scene.id] && !reduce ? createSound(SCORES[scene.id]) : null;
  let soundOn = false, playing = false;

  let done = false, raf = 0;
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(true); } };
  function finish(fast) {
    if (done) return; done = true;
    removeEventListener('keydown', onKey, true); cancelAnimationFrame(raf);
    audio?.close(fast ? 0.3 : 1.4); // 끝까지 보면 마지막 울림이 매장 위로 살짝 이어짐
    const end = () => { tl.cancel(); root.remove(); dispatchEvent(new CustomEvent('intro:closed', { detail: { brand: scene.id } })); };
    if (fast) root.animate(fade(1, 0), { duration: 420, easing: EASE.soft, fill: 'forwards' }).finished.then(end, end);
    else end();
  }
  close.addEventListener('click', () => finish(true));
  if (!audio) sound.remove();
  sound.addEventListener('click', async () => {
    soundOn = !soundOn;
    sound.setAttribute('aria-pressed', String(soundOn));
    sound.classList.toggle('on', soundOn);
    sound.lastChild.textContent = soundOn ? '소리 끄기' : '소리 켜기';
    if (!soundOn) { audio.stop(0.2); return; }
    const ok = await audio.unlock(); // 클릭 안에서 열어야 소리가 나요
    if (ok && soundOn && playing && !done) audio.start(tl.time());
  });
  addEventListener('keydown', onKey, true);

  // 타임코드 (HH:MM:SS:FF, 30fps)
  const fmt = (t) => { const s = Math.floor(t), f = Math.min(29, Math.floor((t - s) * 30)); return `00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`; };
  const tick = () => { tc.textContent = fmt(Math.min(DUR, tl.time())); raf = requestAnimationFrame(tick); };

  // 사진·색은 매장과 같은 상품 목록에서 가져와요 (없거나 늦으면 기본 면으로 보여 줌)
  const ready = fetch(`/api/products?brand=${encodeURIComponent(scene.id)}`)
    .then((r) => (r.ok ? r.json() : {}))
    .then(async (j) => {
      const want = scene.media?.(j.products || []) || {};
      const jobs = (want.images || []).map((m) => loadImage(proxied(m.url)).then(() => {
        root.querySelectorAll(`[data-media="${m.key}"]`).forEach((img) => { img.src = proxied(m.url); img.classList.add('on'); });
        root.querySelectorAll(`[data-media-label="${m.key}"]`).forEach((el) => { el.textContent = m.label; });
      }).catch(() => {}));
      if (want.palette && api.setPalette) jobs.push(palette(want.palette).then((cols) => { if (cols.length >= 4) api.setPalette(cols); }));
      await Promise.all(jobs);
    })
    .catch(() => {});

  // 3D 매장은 처음 몇 초 동안 메인 스레드를 통째로 붙잡아요 (매장·옷 생성, 셰이더 컴파일).
  // 그 사이에 재생을 시작하면 시계만 흘러가서 중간부터 보이거나 끊겨 보이니,
  // 매장 준비가 끝나고 프레임이 고르게 돌기 시작할 때 0초부터 재생해요. 그동안은 '매장을 여는 중' 막대만 움직여요.
  const wait = h('div', { class: 'ix-wait' }, h('span', {}, '매장을 여는 중'), h('div', { class: 'ix-wait-bar' }, h('i')));
  root.append(wait);
  wait.querySelector('i').animate([{ translate: '-100% 0' }, { translate: '460% 0' }], { duration: 1150, iterations: Infinity, easing: EASE.inOut });
  const dropWait = () => { if (!wait.isConnected) return; wait.animate(fade(1, 0), { duration: 250, fill: 'forwards' }).finished.then(() => wait.remove(), () => wait.remove()); };
  let held = false;
  const go = () => {
    dropWait(); tl.play(); tick(); playing = true;
    if (soundOn) audio?.start(0); // 기다리는 동안 소리를 켰으면 0초부터 같이
  };
  const start = () => {
    const t0 = performance.now(), loading = document.getElementById('loading');
    const storeReady = () => !loading || !loading.isConnected || loading.classList.contains('done');
    let last = 0, calm = 0;
    const step = (now) => {
      if (held || !root.isConnected) return;
      calm = last && now - last < 50 ? calm + 1 : 0;
      last = now;
      if ((storeReady() && calm >= 12) || performance.now() - t0 > 9000) go(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (reduce) { wait.remove(); tl.seek(scene.poster); tc.textContent = fmt(scene.poster); setTimeout(() => finish(true), 9000); } else start();
  master.finished.then(() => finish(false), () => {});

  // 확인·녹화용 (seek/play 를 부르면 자동 재생은 멈춰요)
  const manual = () => { held = true; wait.remove(); };
  window.__intro = { scene: scene.id, tl, root, ready, seek: (t) => { manual(); tl.seek(t); tc.textContent = fmt(t); }, play: () => { manual(); tl.play(); }, close: () => finish(true) };
  return window.__intro;
}

const skip = new URLSearchParams(location.search).get('intro') === '0';
if (!skip && SCENES[brandId]) mountIntro(SCENES[brandId]);
