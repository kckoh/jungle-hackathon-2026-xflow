// 아더에러 15초 인트로.
// 콘셉트: "포스트 미니멀 + 뜻밖의 경험". 깔끔한 그리드 위에 이름이 타이핑되다가 일부러 어긋나고(ERROR),
// 세 라인을 거쳐 평면 그리드가 공간(SPACE)으로 서고, 블루마크의 파란색이 화면을 덮었다가 글리치처럼 찢어지며 매장이 열려요.
import { EASE } from './timeline.js';
import { h, s, U, place, chars, maskLine, wipe, wipeFrames, rng } from './dom.js';
import { ADER as T } from './copy.js';

const UP = [{ translate: '0 112%' }, { translate: '0 0' }];
const OUT_UP = [{ translate: '0 0' }, { translate: '0 -112%' }];
const OUT_DOWN = [{ translate: '0 0' }, { translate: '0 112%' }];
const fade = (a, b) => [{ opacity: a }, { opacity: b }];

export default {
  id: 'ader',
  name: T.word,
  source: T.source,
  chapters: [[0, 'POST-MINIMAL'], [2.2, 'ERROR'], [4.6, 'UNEXPECTED'], [7.6, '3 LINES'], [10.6, 'BEYOND FASHION'], [13.0, 'BLUEMARK']],
  chromeOut: 12.85, // 파란 화면이 덮기 직전에 아래 막대·라벨을 치움
  closeOut: 14.35,
  poster: 6.6, // 움직임 줄이기 설정일 때 보여 줄 장면
  build,
  media,
};

function build({ root, tl, uPx }) {
  const bg = h('div', { class: 'ix-full ad-bg' });
  const grid = h('div', { class: 'ix-full ad-grid' });
  const vlines = Array.from({ length: 11 }, (_, i) => h('i', { class: 'ad-v', style: { left: `${((i + 1) / 12) * 100}%` } }));
  const hline = h('i', { class: 'ad-h' });
  grid.append(...vlines, hline);
  const floor = h('div', { class: 'ad-floor' });
  const floorWrap = h('div', { class: 'ix-full ad-floorwrap' }, h('div', { class: 'ad-floortilt' }, floor));
  const stage = h('div', { class: 'ix-stage' });
  const flood = h('div', { class: 'ix-full ad-flood' });
  const final = h('div', { class: 'ix-stage ad-final' });
  root.append(bg, grid, floorWrap, stage, flood, final);

  // ── 01 POST-MINIMAL: 12단 그리드와 재단 표시 ─────────────────
  tl.to(vlines, [{ scale: '1 0' }, { scale: '1 1' }], 0.05, 0.95, EASE.inOut, { stagger: 0.04 });
  tl.to(hline, [{ scale: '0 1' }, { scale: '1 1' }], 0.3, 1.1, EASE.inOut);
  tl.to(grid, fade(1, 0.5), 4.4, 0.8, EASE.soft);
  tl.to(grid, fade(0.5, 0), 11.0, 0.7, EASE.soft);

  const marks = ['tl', 'tr', 'bl', 'br'].map((k) => h('i', { class: `ad-mark ${k}` }));
  stage.append(...marks);
  tl.to(marks, [{ opacity: 0, scale: '.3' }, { opacity: 1, scale: '1' }], 0.45, 0.7, EASE.out, { stagger: 0.06 });
  tl.to(marks, fade(1, 0), 12.5, 0.3, EASE.soft);

  // 워드마크: 글자를 네 줄 띠로 잘라 겹쳐 둠 → 띠마다 따로 밀어서 어긋남(ERROR)을 만듦
  const WORD = T.word;
  const wordRow = place(h('div', { class: 'ad-wordrow' }), { l: 0, t: 28.125 - 8.58, w: 100 });
  const word = h('div', { class: 'ad-word' });
  const sizer = h('div', { class: 'ad-sizer' }, chars(WORD, 'ad-ch'));
  const copies = [...WORD].map(() => []);
  const slices = [0, 1, 2, 3].map((k) => {
    const cs = chars(WORD, 'ad-ch'); cs.forEach((c, i) => copies[i].push(c));
    return h('div', { class: 'ad-slice', style: { top: `${k * 25}%` } }, h('div', { class: 'ad-slice-in', style: { top: `${-k * 100}%` } }, cs));
  });
  const ghostChars = chars(WORD, 'ad-ch');
  const ghost = h('div', { class: 'ad-ghost' }, ghostChars);
  const cursor = h('i', { class: 'ad-cursor' });
  const meta = h('div', { class: 'ad-meta ix-mono' });
  const metaL = maskLine(T.meta[0]), metaR = maskLine(T.meta[1]);
  meta.append(metaL.outer, metaR.outer);
  word.append(sizer, ...slices, ghost, cursor, meta);
  wordRow.append(word); stage.append(wordRow);

  // 글자 위치를 em 으로 재 둠 (화면 크기가 바뀌어도 그대로 맞음)
  const fs = parseFloat(getComputedStyle(word).fontSize) || 1;
  const L = [...sizer.children].map((c) => c.offsetLeft / fs);
  const Wd = [...sizer.children].map((c) => c.offsetWidth / fs);
  const wordW = word.offsetWidth, wordWu = wordW / uPx;
  const caretX = (i) => (i < 0 ? -0.07 : L[i] + Wd[i] + 0.02);

  // 커서 두 번 깜빡 → 타이핑
  tl.to(cursor, [
    { opacity: 0, offset: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.33 },
    { opacity: 0, offset: 0.52 }, { opacity: 1, offset: 0.55 }, { opacity: 1, offset: 1 },
  ], 0.55, 0.9, EASE.linear);
  const T0 = 1.45, DT = 0.07;
  copies.forEach((cs, i) => tl.cut(cs, { opacity: 0 }, { opacity: 1 }, T0 + i * DT));
  copies.forEach((_, i) => tl.cut(cursor, { translate: `${caretX(i - 1)}em 0` }, { translate: `${caretX(i)}em 0` }, T0 + i * DT));
  tl.to(cursor, [
    { opacity: 1, offset: 0 }, { opacity: 0, offset: 0.02 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.47 },
    { opacity: 1, offset: 0.88 }, { opacity: 0, offset: 0.9 }, { opacity: 0, offset: 1 },
  ], 2.08, 0.32, EASE.linear);

  // 아래 작은 라벨
  tl.to(metaL.inner, UP, 1.95, 0.7, EASE.out);
  tl.to(metaR.inner, UP, 2.05, 0.7, EASE.out);
  tl.to([metaL.inner, metaR.inner], OUT_UP, 3.85, 0.35, EASE.in, { stagger: 0.04 });

  // ── 02 ERROR: 띠가 어긋나고, 파란 잔상이 번쩍, R 하나가 뒤집힘 ─────────────────
  const R = rng(11);
  const beats = [2.3, 2.37, 2.45, 2.57, 2.64, 2.79, 2.88, 2.98];
  const GD = 0.75;
  // 첫 키프레임은 늘 제자리 (fill:'both' 라서 시작 전에도 이 값이 보임)
  const rest = (b) => b === beats[0];
  slices.forEach((sl) => {
    const frames = beats.map((b, j) => ({
      offset: (b - 2.3) / GD,
      translate: rest(b) || j % 3 === 0 ? '0em 0em' : `${((R() - 0.5) * 0.46).toFixed(3)}em 0em`,
      easing: 'steps(1, end)',
    }));
    frames.push({ offset: 1, translate: '0em 0em' });
    tl.to(sl, frames, 2.3, GD, EASE.linear);
  });
  const gf = beats.map((b, j) => ({
    offset: (b - 2.3) / GD, opacity: rest(b) || j % 3 === 0 ? 0 : 0.9,
    translate: rest(b) ? '0em 0em' : `${((R() - 0.5) * 0.14).toFixed(3)}em ${((R() - 0.5) * 0.07).toFixed(3)}em`, easing: 'steps(1, end)',
  }));
  gf.push({ offset: 1, opacity: 0, translate: '0em 0em' });
  tl.to(ghost, gf, 2.3, GD, EASE.linear);

  const fi = 5; // ERROR 의 첫 R
  const flipBlue = h('span', { class: 'ad-flip', style: { left: `${L[fi]}em` } }, WORD[fi]);
  word.append(flipBlue);
  const flipEls = [...copies[fi], ghostChars[fi], flipBlue];
  tl.to(flipEls, [{ scale: '1 1' }, { scale: '-1 1' }], 3.1, 0.34, EASE.inOut);
  tl.to(flipEls, [{ scale: '-1 1' }, { scale: '1 1' }], 3.84, 0.32, EASE.back);
  tl.to(flipBlue, fade(0, 1), 3.1, 0.1, EASE.linear);
  tl.to(flipBlue, fade(1, 0), 3.9, 0.2, EASE.linear);
  const ux = maskLine('↳ ' + T.unexpected, 'ad-ux ix-mono');
  ux.outer.style.left = `${(L[fi] * fs / wordW) * 100}%`;
  word.append(ux.outer);
  tl.to(ux.inner, UP, 3.28, 0.5, EASE.out);
  tl.to(ux.inner, OUT_UP, 3.8, 0.28, EASE.in);

  // 워드마크가 왼쪽 위 머리글로 작아짐
  word.style.transformOrigin = '0 0';
  tl.to(word, [{ translate: '0 0', scale: '1' }, { translate: `${U(6 - (100 - wordWu) / 2)} ${U(6.4 - (28.125 - 8.58))}`, scale: '.19' }], 4.05, 0.8, EASE.inOut);
  tl.to(word, fade(1, 0), 12.9, 0.2, EASE.linear);

  // ── 03 UNEXPECTED: 소개 문장. "뜻밖의"만 반대 방향(위)에서 떨어짐 ─────────────────
  const stmt = place(h('div', { class: 'ad-stmt' }), { l: 6, t: 15, w: 72, fs: 5.3 });
  const l1 = maskLine(T.statement[0]);
  const tw = maskLine(T.statement[1][0], 'ad-twist');
  const l2 = maskLine(T.statement[1][1].trim(), 'ad-gap');
  const l3 = maskLine(T.statement[2]);
  const uline = h('i', { class: 'ad-uline' });
  const row2 = h('div', { class: 'ad-l' }, tw.outer, l2.outer, uline);
  stmt.append(h('div', { class: 'ad-l' }, l1.outer), row2, h('div', { class: 'ad-l' }, l3.outer));
  stage.append(stmt);
  uline.style.width = `${tw.outer.offsetWidth / (parseFloat(getComputedStyle(stmt).fontSize) || 1)}em`;
  tl.to(l1.inner, UP, 4.62, 0.95, EASE.out);
  tl.to(l2.inner, UP, 4.74, 0.95, EASE.out);
  tl.to(l3.inner, UP, 4.86, 0.95, EASE.out);
  tl.to(tw.inner, [{ translate: '0 -112%' }, { translate: '0 0' }], 5.12, 0.75, EASE.back);
  tl.to(uline, [{ scale: '0 1' }, { scale: '1 1' }], 5.5, 0.55, EASE.inOut);
  tl.to([l1.inner, l2.inner, l3.inner], OUT_UP, 7.08, 0.45, EASE.in, { stagger: 0.05 });
  tl.to(tw.inner, OUT_DOWN, 7.08, 0.45, EASE.in);
  tl.to(uline, [{ scale: '1 1' }, { scale: '0 1' }], 7.0, 0.35, EASE.in);

  // 영문 한 줄은 타자 치듯 (steps)
  const enCaret = h('span', { class: 'ad-caret' }, '▍');
  const en = wipe(h('span', {}, T.statementEn, enCaret), 'ad-en ix-mono');
  place(en.outer, { l: 6, t: 40.2 });
  stage.append(en.outer);
  const ef = wipeFrames('right');
  tl.to(en.outer, ef.outer, 5.55, 1.0, 'steps(30, end)');
  tl.to(en.inner, ef.inner, 5.55, 1.0, 'steps(30, end)');
  tl.to(enCaret, fade(1, 0), 6.6, 0.42, 'steps(2, jump-none)', { iterations: 1 });
  tl.to(en.outer, fade(1, 0), 7.1, 0.3, EASE.soft);

  // 오른쪽 파란 면 하나 (뒤에 올 블루마크 예고)
  const block = wipe(h('div', { class: 'ad-block' }), 'ad-blockwrap');
  place(block.outer, { l: 80, t: 15, w: 14, h: 25.5 });
  block.inner.style.height = '100%'; block.inner.firstChild.style.height = '100%';
  stage.append(block.outer);
  const bf = wipeFrames('up'), bo = wipeFrames('down', false);
  tl.to(block.outer, bf.outer, 4.8, 0.9, EASE.inOut);
  tl.to(block.inner, bf.inner, 4.8, 0.9, EASE.inOut);
  tl.to(block.outer, bo.outer, 7.05, 0.5, EASE.inOut);
  tl.to(block.inner, bo.inner, 7.05, 0.5, EASE.inOut);

  // ── 04 3 LINES: Main Collection / Significant / Essence ─────────────────
  // 사진은 매장 상품 목록에서 그 라인으로 표시된 상품만 씀. Essence 상품은 지금 목록에 없어서 글자 패널
  const keys = ['main', 'sig', null];
  T.lines.forEach((ln, i) => {
    const l = 11 + i * 27;
    const content = keys[i]
      ? [h('img', { class: 'ad-pimg', alt: '', 'data-media': keys[i] }), h('span', { class: 'ad-ptag ix-mono', 'data-media-label': keys[i] })]
      : [h('div', { class: 'ad-ess' }, h('span', { class: 'ix-mono' }, 'SYSTEM WEAR'))];
    const pin = h('div', { class: 'ad-pin' }, content);
    const pout = h('div', { class: 'ad-pout' }, pin);
    const frame = h('i', { class: 'ad-pframe' });
    const panel = place(h('div', { class: 'ad-panel' }), { l, t: 10.4, w: 24, h: 29 });
    panel.append(pout, frame);
    const no = maskLine(ln.no, 'ix-mono ad-no'), nm = maskLine(ln.name, 'ad-nm');
    const ds = h('p', { class: 'ad-ds' }, ln.desc);
    const cap = place(h('div', { class: 'ad-pcap' }), { l, t: 41.2, w: 24 });
    cap.append(h('div', {}, no.outer), h('div', {}, nm.outer), ds);
    stage.append(panel, cap);

    const t = 7.62 + i * 0.12;
    tl.to(frame, [{ scale: '1 0' }, { scale: '1 1' }], t - 0.04, 0.8, EASE.inOut);
    tl.to(pout, [{ translate: '0 101%' }, { translate: '0 0' }], t, 0.85, EASE.inOut);
    tl.to(pin, [{ translate: '0 -101%' }, { translate: '0 0' }], t, 0.85, EASE.inOut);
    const img = pin.querySelector('img, .ad-ess');
    tl.to(img, [{ scale: '1.18' }, { scale: '1' }], t, 3.0, EASE.soft);
    tl.to(no.inner, UP, t + 0.45, 0.6, EASE.out);
    tl.to(nm.inner, UP, t + 0.52, 0.7, EASE.out);
    tl.to(ds, [{ opacity: 0, translate: `0 ${U(0.8)}` }, { opacity: 1, translate: '0 0' }], t + 0.65, 0.7, EASE.out);
    const o = 10.08 + i * 0.07;
    tl.to(pout, [{ translate: '0 0' }, { translate: '0 -101%' }], o, 0.55, EASE.inOut);
    tl.to(pin, [{ translate: '0 0' }, { translate: '0 101%' }], o, 0.55, EASE.inOut);
    tl.to(frame, [{ scale: '1 1' }, { scale: '1 0' }], o, 0.5, EASE.inOut);
    tl.to([no.inner, nm.inner], OUT_UP, o, 0.35, EASE.in);
    tl.to(ds, fade(1, 0), o, 0.3, EASE.soft);
  });

  // ── 05 BEYOND FASHION: 평면 그리드가 바닥이 되어 공간으로 ─────────────────
  const fashion = maskLine(T.beyond.from, 'ad-big');
  const fRow = place(h('div', { class: 'ix-row' }), { t: 11.5 }); fRow.append(fashion.outer);
  const arrow = maskLine('↓', 'ix-mono ad-arrow');
  const aRow = place(h('div', { class: 'ix-row' }), { t: 22.2 }); aRow.append(arrow.outer);
  const tos = T.beyond.to.map((w, i) => maskLine(w, i === 2 ? 'ad-blue' : ''));
  const tRow = place(h('div', { class: 'ix-row ad-tos' }), { t: 26.4 }); tRow.append(...tos.map((x) => x.outer));
  const ko = maskLine(T.beyond.ko, 'ad-bko');
  const kRow = place(h('div', { class: 'ix-row' }), { t: 38.6 }); kRow.append(ko.outer);
  const be = wipe(h('span', {}, T.beyond.en), 'ad-ben ix-mono');
  const bRow = place(h('div', { class: 'ix-row' }), { t: 43.4 }); bRow.append(be.outer);
  stage.append(fRow, aRow, tRow, kRow, bRow);
  tl.to(fashion.inner, UP, 10.62, 0.85, EASE.out);
  tl.to(arrow.inner, [{ translate: '0 -112%' }, { translate: '0 0' }], 10.95, 0.5, EASE.out);
  tos.forEach((x, i) => tl.to(x.inner, UP, 11.05 + i * 0.17, 0.75, EASE.out));
  tl.to(ko.inner, UP, 11.65, 0.7, EASE.out);
  const bw = wipeFrames('right');
  tl.to(be.outer, bw.outer, 11.85, 0.7, 'steps(24, end)');
  tl.to(be.inner, bw.inner, 11.85, 0.7, 'steps(24, end)');
  tl.to(floorWrap, fade(0, 1), 11.15, 1.0, EASE.soft);
  tl.to(floor, [{ translate: '0 -18vh' }, { translate: '0 0' }], 11.15, 1.9, EASE.soft);

  // ── 06 BLUEMARK: 파란색이 화면을 덮고, 글리치처럼 찢어지며 매장이 열림 ─────────────────
  const bars = Array.from({ length: 8 }, (_, i) => h('i', { class: 'ad-bar', style: { top: `${i * 12.5}%` } }));
  flood.append(...bars);
  tl.to(bars, [{ scale: '0 1' }, { scale: '1 1' }], 13.0, 0.5, EASE.inOut, { stagger: 0.035 });
  tl.cut([bg, grid, floorWrap, stage], { opacity: 1 }, { opacity: 0 }, 13.62); // 파란 막대 아래는 모두 치움 → 뒤의 매장이 드러날 준비

  const fw = maskLine(T.word, 'ad-fword');
  const fwRow = place(h('div', { class: 'ix-row' }), { t: 21.2 }); fwRow.append(fw.outer);
  const fb = maskLine(h('span', {}, h('b', {}, T.bluemark.title), '  ·  ', T.bluemark.ko), 'ad-fsub ix-mono');
  const fbRow = place(h('div', { class: 'ix-row' }), { t: 31.2 }); fbRow.append(fb.outer);
  final.append(fwRow, fbRow);
  tl.to(fw.inner, UP, 13.4, 0.7, EASE.out);
  tl.to(fb.inner, UP, 13.58, 0.6, EASE.out);
  tl.to(final, [
    { opacity: 1, translate: '0 0', offset: 0, easing: 'steps(1, end)' },
    { opacity: 0.25, translate: `${U(-0.9)} 0`, offset: 0.22, easing: 'steps(1, end)' },
    { opacity: 1, translate: `${U(0.7)} 0`, offset: 0.44, easing: 'steps(1, end)' },
    { opacity: 0, translate: '0 0', offset: 0.7, easing: 'steps(1, end)' },
    { opacity: 0, translate: '0 0', offset: 1 },
  ], 14.08, 0.26, EASE.linear);

  const R2 = rng(5);
  bars.forEach((b, i) => tl.to(b, [{ translate: '0 0' }, { translate: `${i % 2 ? 103 : -103}% 0` }], 14.2 + R2() * 0.24, 0.52, i % 3 === 0 ? 'steps(6, end)' : EASE.in));

  return {};
}

/** 상품 목록에서 라인별 모델 사진 고르기 (상세 설명에 라인 이름이 있는 상품만) */
function media(products) {
  const model = (p) => (p.gallery || []).find((g) => /_M_1\./.test(g)) || (p.gallery || []).find((g) => /_M_\d/.test(g));
  const pick = (re) => {
    const list = products.filter((p) => (p.details || []).some((d) => re.test(d)) && model(p));
    return list.find((p) => /noir|black|charcoal/i.test(p.name)) || list[0];
  };
  const out = [];
  const main = pick(/main collection/i), sig = pick(/significant/i);
  if (main) out.push({ key: 'main', url: model(main), label: main.name });
  if (sig) out.push({ key: 'sig', url: model(sig), label: sig.name });
  return { images: out };
}
