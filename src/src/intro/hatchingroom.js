// 해칭룸 15초 인트로.
// 콘셉트: "새로운 것이 탄생하는 장소 + 눈에 담긴 일상". 지평선 위의 알이 깨지며 이름이 태어나고,
// 유려한 실루엣이 천처럼 흐르고, 눈꺼풀이 열려 일상(모델 사진)을 담고, 상품 사진에서 뽑은 색이 올라온 뒤
// 마지막에 화면 전체가 눈을 뜨듯 위아래로 열리며 매장이 보여요.
import { EASE } from './timeline.js';
import { h, s, U, place, chars, maskLine, wipe, wipeFrames } from './dom.js';
import { HATCHINGROOM as T } from './copy.js';

const UP = [{ translate: '0 112%' }, { translate: '0 0' }];
const OUT_UP = [{ translate: '0 0' }, { translate: '0 -112%' }];
const fade = (a, b) => [{ opacity: a }, { opacity: b }];
const PAN = 'cubic-bezier(.45, .05, .55, .95)';
const FALLBACK = ['#d6cbb7', '#b4b29b', '#8b947a', '#76606c', '#a39f97', '#5d5c55'];

export default {
  id: 'hatchingroom',
  name: T.word,
  source: T.source,
  chapters: [[0, 'HATCH'], [5.0, 'REINTERPRET'], [8.0, 'DAILY LIFE'], [11.2, 'SOFT COLORS'], [13.4, 'STORES']],
  chromeOut: 13.9,
  closeOut: 14.3,
  poster: 4.3,
  build,
  media,
};

function build({ root, tl }) {
  const bg = h('div', { class: 'ix-full hr-bg' });
  const glow = h('div', { class: 'ix-full hr-glow' });
  const stage = h('div', { class: 'ix-stage' });
  const lids = h('div', { class: 'ix-full hr-lids' });
  const grain = h('div', { class: 'ix-full hr-grain' });
  root.append(bg, glow, stage, lids, grain);
  const HZ = 31; // 지평선 높이 (u)

  // ── 01 HATCH: 지평선, 알, 금, 깨짐, 이름의 탄생 ─────────────────
  const horizon = place(h('i', { class: 'hr-horizon' }), { l: 14, t: HZ, w: 72 });
  const shadow = place(h('i', { class: 'hr-shadow' }), { l: 43, t: HZ - 1.1, w: 14, h: 2.2 });
  const burst = place(h('i', { class: 'hr-burst' }), { l: 30, t: HZ - 6 - 20, w: 40, h: 40 });
  const EW = 9.2, EH = 11.8;
  const eggMask = place(h('div', { class: 'hr-eggmask' }), { l: 50 - EW, t: HZ - EH - 14, w: EW * 2, h: EH + 14 });
  const egg = place(h('div', { class: 'hr-egg' }), { l: EW / 2, t: 14, w: EW, h: EH });
  const top = h('div', { class: 'hr-half hr-top' }), bot = h('div', { class: 'hr-half hr-bot' });
  const zig = '0,52 12,46 25,55 37,47 50,54 62,45 75,55 87,48 100,52';
  const crack = wipe(s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' },
    s('polyline', { points: zig, fill: 'none', stroke: '#3a352c', 'stroke-width': '1.1', 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' })), 'hr-crack');
  egg.append(bot, top, crack.outer); eggMask.append(egg);
  stage.append(horizon, shadow, burst, eggMask);

  tl.to(glow, fade(0, 1), 0.1, 1.8, EASE.soft);
  tl.to(horizon, [{ scale: '0 1' }, { scale: '1 1' }], 0.25, 1.3, EASE.inOut);
  tl.to(horizon, [{ scale: '1 1' }, { scale: '0 1' }], 4.7, 0.6, EASE.inOut);
  tl.to(egg, [{ translate: '0 105%' }, { translate: '0 0' }], 0.75, 1.1, EASE.out);
  tl.to(shadow, [{ scale: '0 1', opacity: 0 }, { scale: '1 1', opacity: 1 }], 0.95, 1.0, EASE.out);
  tl.to(egg, [{ scale: '1' }, { scale: '1.035' }, { scale: '1' }], 1.55, 0.55, EASE.silk);
  tl.to(egg, [{ rotate: '0deg' }, { rotate: '-3.2deg' }, { rotate: '2.6deg' }, { rotate: '-1.4deg' }, { rotate: '0deg' }], 1.98, 0.42, EASE.linear);
  const cw = wipeFrames('right');
  tl.to(crack.outer, cw.outer, 2.08, 0.3, EASE.inOut);
  tl.to(crack.inner, cw.inner, 2.08, 0.3, EASE.inOut);
  tl.to(crack.outer, fade(1, 0), 2.46, 0.12, EASE.linear);
  tl.to(top, [{ translate: '0 0', rotate: '0deg' }, { translate: `${U(1.4)} ${U(-6.8)}`, rotate: '-19deg' }], 2.45, 1.05, EASE.out);
  tl.to(bot, [{ rotate: '0deg' }, { rotate: '4deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], 2.45, 0.9, EASE.soft);
  tl.to([top, bot], fade(1, 0), 3.1, 0.75, EASE.soft);
  tl.to(shadow, fade(1, 0), 3.2, 0.6, EASE.soft);
  tl.to(burst, [{ scale: '.1', opacity: 0 }, { scale: '.9', opacity: 1, offset: 0.35 }, { scale: '1.7', opacity: 0 }], 2.42, 1.45, EASE.soft);

  // 이름: 지평선 뒤에서 한 글자씩 솟아오름
  const wl = chars(T.word, 'hr-ch');
  const wordMask = place(h('div', { class: 'hr-wordmask' }), { l: 0, t: HZ - 5.4, w: 100, h: 5.4 });
  wordMask.append(h('div', { class: 'hr-word' }, wl));
  stage.append(wordMask);
  tl.to(wl, UP, 2.85, 1.05, EASE.out, { stagger: 0.045 });
  tl.to(wl, [{ translate: '0 0' }, { translate: '0 -135%' }], 4.5, 0.5, EASE.in, { stagger: 0.02 });

  const bk = maskLine(T.born.ko, 'hr-ko'), be = maskLine(T.born.en, 'ix-serif');
  const bkRow = place(h('div', { class: 'ix-row' }), { t: HZ + 2.3, fs: 1.9 }); bkRow.append(bk.outer);
  const beRow = place(h('div', { class: 'ix-row' }), { t: HZ + 5.6, fs: 2.7 }); beRow.append(be.outer);
  stage.append(bkRow, beRow);
  tl.to(bk.inner, UP, 3.5, 0.9, EASE.out);
  tl.to(be.inner, UP, 3.68, 0.9, EASE.out);
  tl.to([bkRow, beRow], [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `0 ${U(-1)}` }], 4.5, 0.45, EASE.in, { stagger: 0.05 });

  // ── 02 REINTERPRET: 천처럼 흐르는 실루엣 ─────────────────
  const drapeSvg = s('svg', { viewBox: '0 0 1000 260', preserveAspectRatio: 'xMidYMid slice', class: 'hr-drapesvg' },
    drapePaths().map((d, i, all) => s('path', {
      d, 'stroke-width': i === Math.floor(all.length * 0.62) ? '1.7' : '0.9',
      stroke: i === Math.floor(all.length * 0.62) ? '#5d6b4a' : '#2c2a25',
      'stroke-opacity': i === Math.floor(all.length * 0.62) ? '0.95' : (0.16 + 0.42 * Math.sin((i / (all.length - 1)) * Math.PI)).toFixed(2),
    })));
  const drape = wipe(drapeSvg, 'hr-drape');
  place(drape.outer, { l: 0, t: 26.5, w: 100, h: 26 });
  stage.append(drape.outer);
  const dIn = wipeFrames('right'), dOut = wipeFrames('right', false);
  tl.to(drape.outer, dIn.outer, 5.0, 1.5, EASE.silk);
  tl.to(drape.inner, dIn.inner, 5.0, 1.5, EASE.silk);
  tl.to(drapeSvg, [{ translate: `${U(-2)} 0`, scale: '1 .9' }, { translate: `${U(2)} 0`, scale: '1 1.06' }], 5.0, 3.1, EASE.silk);
  tl.to(drape.outer, dOut.outer, 7.55, 0.6, EASE.inOut);
  tl.to(drape.inner, dOut.inner, 7.55, 0.6, EASE.inOut);

  const ak = maskLine(T.reinterpret.ko, 'hr-ko'), ae = maskLine(T.reinterpret.en, 'ix-serif');
  const akRow = place(h('div', { class: 'ix-row' }), { t: 9.4, fs: 3.3 }); akRow.append(ak.outer);
  const aeRow = place(h('div', { class: 'ix-row' }), { t: 15.4, fs: 2.3 }); aeRow.append(ae.outer);
  const sk = maskLine(T.silhouette.ko, 'hr-ko'), se = maskLine(T.silhouette.en, 'ix-serif'), ss = maskLine(T.silhouette.sub, 'hr-ko hr-sp');
  const skRow = place(h('div', { class: 'ix-row' }), { t: 8.6, fs: 3.9 }); skRow.append(sk.outer);
  const seRow = place(h('div', { class: 'ix-row' }), { t: 14.9, fs: 3 }); seRow.append(se.outer);
  const ssRow = place(h('div', { class: 'ix-row' }), { t: 20.6, fs: 1.45 }); ssRow.append(ss.outer);
  stage.append(akRow, aeRow, skRow, seRow, ssRow);
  tl.to(ak.inner, UP, 5.1, 0.9, EASE.out);
  tl.to(ae.inner, UP, 5.26, 0.9, EASE.out);
  tl.to([ak.inner, ae.inner], OUT_UP, 6.3, 0.4, EASE.in, { stagger: 0.05 });
  tl.to(sk.inner, UP, 6.45, 0.9, EASE.out);
  tl.to(se.inner, UP, 6.6, 0.9, EASE.out);
  tl.to(ss.inner, UP, 6.78, 0.8, EASE.out);
  tl.to([sk.inner, se.inner, ss.inner], OUT_UP, 7.72, 0.38, EASE.in, { stagger: 0.04 });

  // ── 03 DAILY LIFE: 눈꺼풀이 열리고 일상이 지나감 (한 번 깜빡임) ─────────────────
  const EYE = { l: 26, t: 14.4, w: 48, h: 23 };
  const ring = place(h('i', { class: 'hr-ring' }), { l: EYE.l - 0.9, t: EYE.t - 0.9, w: EYE.w + 1.8, h: EYE.h + 1.8 });
  const eye = place(h('div', { class: 'hr-eye' }), EYE);
  const N = 7, LW = 15, GAP = 0.5;
  const strip = h('div', { class: 'hr-strip' }, Array.from({ length: N }, (_, i) =>
    h('div', { class: 'hr-look', style: { background: FALLBACK[i % FALLBACK.length] } }, h('img', { alt: '', 'data-media': `look${i}` }))));
  // 눈꺼풀: 가운데가 더 열리는 아몬드 모양. 감으면 아래 눈꺼풀 선만 남아 감은 눈처럼 보임
  const lidT = lidSvg(false, 'hr-lid hr-lid-t', 0.55), lidB = lidSvg(true, 'hr-lid hr-lid-b', 0.55);
  eye.append(strip, lidT, lidB);
  stage.append(ring, eye);
  tl.to(eye, fade(0, 1), 7.95, 0.25, EASE.linear);
  tl.to(ring, [{ opacity: 0, scale: '.72 .25' }, { opacity: 1, scale: '1 1' }], 8.0, 0.85, EASE.out);
  tl.to(strip, [{ translate: '0 0' }, { translate: `${U(-(N * LW + (N - 1) * GAP - EYE.w))} 0` }], 8.25, 2.95, PAN);
  tl.to(lidT, [{ translate: '0 0' }, { translate: '0 -101%' }], 8.38, 0.75, EASE.out);
  tl.to(lidB, [{ translate: '0 0' }, { translate: '0 101%' }], 8.38, 0.75, EASE.out);
  tl.to(lidT, [{ translate: '0 -101%' }, { translate: '0 0', offset: 0.42 }, { translate: '0 -101%' }], 9.85, 0.34, EASE.silk);
  tl.to(lidB, [{ translate: '0 101%' }, { translate: '0 0', offset: 0.42 }, { translate: '0 101%' }], 9.85, 0.34, EASE.silk);
  tl.to(lidT, [{ translate: '0 -101%' }, { translate: '0 0' }], 10.85, 0.3, EASE.in);
  tl.to(lidB, [{ translate: '0 101%' }, { translate: '0 0' }], 10.85, 0.3, EASE.in);
  tl.to(ring, [{ opacity: 1, scale: '1 1' }, { opacity: 0, scale: '1.04 .2' }], 11.05, 0.35, EASE.in);
  tl.to(eye, fade(1, 0), 11.15, 0.2, EASE.linear);

  const dk = maskLine(T.daily.ko, 'hr-ko'), de = maskLine(T.daily.en, 'ix-serif');
  const dkRow = place(h('div', { class: 'ix-row' }), { t: 8.6, fs: 1.85 }); dkRow.append(dk.outer);
  const deRow = place(h('div', { class: 'ix-row' }), { t: 39.6, fs: 3 }); deRow.append(de.outer);
  stage.append(dkRow, deRow);
  tl.to(dk.inner, UP, 8.55, 0.9, EASE.out);
  tl.to(de.inner, UP, 8.78, 0.9, EASE.out);
  tl.to([dk.inner, de.inner], OUT_UP, 10.85, 0.38, EASE.in, { stagger: 0.04 });

  // ── 04 SOFT COLORS: 상품 사진에서 뽑은 색이 천 조각처럼 올라옴 ─────────────────
  const SW = { w: 6, h: 18, gap: 2.6 }, n = 6;
  const swMask = place(h('div', { class: 'hr-swmask' }), { l: 20, t: 14, w: 60, h: 20.2 });
  const x0 = (60 - (n * SW.w + (n - 1) * SW.gap)) / 2;
  const pills = Array.from({ length: n }, (_, i) => place(h('div', { class: 'hr-pill', style: { '--c': FALLBACK[i] } }), { l: x0 + i * (SW.w + SW.gap), t: 2, w: SW.w, h: SW.h }));
  pills.forEach((p, i) => p.style.setProperty('--c', FALLBACK[i]));
  swMask.append(...pills);
  const hexes = pills.map((_, i) => place(h('span', { class: 'hr-hex ix-mono' }), { l: 20 + x0 + i * (SW.w + SW.gap) - 1, t: 35.3, w: SW.w + 2 }));
  stage.append(swMask, ...hexes);
  tl.to(pills, [{ translate: '0 112%' }, { translate: '0 0' }], 11.25, 0.95, EASE.out, { stagger: 0.07 });
  pills.forEach((p, i) => tl.to(p, [{ translate: '0 0' }, { translate: `0 ${U(-0.9)}` }, { translate: '0 0' }], 12.2 + i * 0.06, 0.9, EASE.silk));
  tl.to(pills, [{ translate: '0 0' }, { translate: '0 112%' }], 13.05, 0.45, EASE.in, { stagger: 0.035 });
  tl.to(hexes, [{ opacity: 0, translate: `0 ${U(0.6)}` }, { opacity: 0.75, translate: '0 0' }], 11.85, 0.6, EASE.out, { stagger: 0.05 });
  tl.to(hexes, fade(0.75, 0), 13.0, 0.3, EASE.soft);

  const ck = maskLine(T.colors.ko, 'hr-ko'), ce = maskLine(T.colors.en, 'ix-serif');
  const ckRow = place(h('div', { class: 'ix-row' }), { t: 8.4, fs: 2.05 }); ckRow.append(ck.outer);
  const ceRow = place(h('div', { class: 'ix-row' }), { t: 39.4, fs: 3 }); ceRow.append(ce.outer);
  const note = h('span', { class: 'hr-note ix-mono' });
  const nRow = place(h('div', { class: 'ix-row' }), { t: 45.3 }); nRow.append(note);
  stage.append(ckRow, ceRow, nRow);
  tl.to(ck.inner, UP, 11.35, 0.9, EASE.out);
  tl.to(ce.inner, UP, 11.55, 0.9, EASE.out);
  tl.to(note, fade(0, 0.6), 12.0, 0.6, EASE.soft);
  tl.to([ck.inner, ce.inner], OUT_UP, 13.05, 0.38, EASE.in, { stagger: 0.04 });
  tl.to(note, fade(0.6, 0), 13.0, 0.3, EASE.soft);

  // ── 05 STORES: 이름과 오프라인 매장, 그리고 화면 전체가 눈을 뜨듯 열림 ─────────────────
  const fin = h('div', { class: 'ix-full hr-fin' });
  const fl = chars(T.word, 'hr-ch');
  const fwRow = place(h('div', { class: 'ix-row' }), { t: 21.2 }); fwRow.append(h('div', { class: 'hr-word hr-fword' }, fl));
  const rule = place(h('i', { class: 'hr-rule' }), { l: 47, t: 28.2, w: 6 });
  const st = maskLine(T.stores.join('   ·   '), 'ix-mono hr-stores');
  const stRow = place(h('div', { class: 'ix-row' }), { t: 30 }); stRow.append(st.outer);
  fin.append(fwRow, rule, stRow); stage.append(fin);
  tl.to(fl, [{ opacity: 0, translate: '0 .35em' }, { opacity: 1, translate: '0 0' }], 13.42, 0.8, EASE.out, { stagger: 0.035 });
  tl.to(rule, [{ scale: '0 1' }, { scale: '1 1' }], 13.62, 0.6, EASE.inOut);
  tl.to(st.inner, UP, 13.72, 0.7, EASE.out);
  tl.to(fin, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `0 ${U(-0.8)}` }], 13.95, 0.2, EASE.in);

  const bigT = lidSvg(false, 'hr-bigT', 0.28), bigB = lidSvg(true, 'hr-bigB', 0.28);
  lids.append(bigB, bigT);
  tl.to(glow, fade(1, 0), 13.82, 0.3, EASE.soft); // 눈꺼풀(단색)로 바뀌는 순간이 티 나지 않게 빛을 먼저 거둠
  tl.cut(lids, { opacity: 0 }, { opacity: 1 }, 14.12);
  tl.cut([bg, glow, stage], { opacity: 1 }, { opacity: 0 }, 14.14);
  tl.to(bigT, [{ translate: '0 0' }, { translate: '0 -101%' }], 14.16, 0.84, EASE.silk);
  tl.to(bigB, [{ translate: '0 0' }, { translate: '0 101%' }], 14.16, 0.84, EASE.silk);
  tl.to(grain, fade(1, 0), 14.16, 0.5, EASE.soft);

  return {
    /** 상품 사진에서 뽑은 색으로 바꿈 */
    setPalette(cols) {
      cols.slice(0, n).forEach((c, i) => { pills[i].style.setProperty('--c', c); hexes[i].textContent = c.toUpperCase(); });
      note.textContent = '색은 이 매장 상품 사진에서 뽑았어요';
    },
  };
}

/** 눈꺼풀 한 장 (위: 아랫변이 가운데로 오목, 아래: 윗변이 가운데로 오목) */
function lidSvg(bottom, cls, line) {
  return s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', class: cls },
    s('path', { d: bottom ? 'M0,100 H100 V0 Q50,42 0,0 Z' : 'M0,0 H100 V100 Q50,58 0,100 Z', fill: '#eee8dd' }),
    s('path', { d: bottom ? 'M100,0 Q50,42 0,0' : 'M100,100 Q50,58 0,100', fill: 'none', stroke: '#2c2a25', 'stroke-opacity': String(line), 'stroke-width': '1.2', 'vector-effect': 'non-scaling-stroke' }));
}

/** 한 점으로 모였다 퍼지는 천 주름 같은 곡선들 */
function drapePaths(n = 13) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1) - 0.5, pts = [];
    for (let x = -60; x <= 1060; x += 40) {
      const gather = 0.22 + 0.78 * Math.min(1, Math.abs(x - 610) / 520);
      const y = 130 + k * 230 * gather + 16 * Math.sin(x / 150 + i * 0.35) + 9 * Math.sin(x / 63 + i * 1.1) * gather;
      pts.push([x, y]);
    }
    out.push(smooth(pts));
  }
  return out;
}
function smooth(p) {
  let d = `M${p[0][0]},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** 일상 장면 = 모델 착용 사진 7장(종류를 섞어서), 색 = 상품 단독 사진 */
function media(products) {
  const withModel = products.filter((p) => p.modelImages?.length);
  const byType = new Map();
  for (const p of withModel) { if (!byType.has(p.type)) byType.set(p.type, []); byType.get(p.type).push(p); }
  const order = ['top', 'pants', 'bag', 'shoes', 'cap'];
  const lists = [...byType.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([, v]) => v);
  const picked = [];
  for (let r = 0; picked.length < 7 && lists.some((l) => l[r]); r++) for (const l of lists) if (l[r] && picked.length < 7) picked.push(l[r]);
  return {
    images: picked.map((p, i) => ({ key: `look${i}`, url: p.modelImages[0], label: p.name })),
    palette: products.map((p) => p.image).filter(Boolean).slice(0, 22),
  };
}
