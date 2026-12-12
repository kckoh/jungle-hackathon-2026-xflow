// 인트로 화면을 만드는 작은 DOM 도우미.
// 위치·크기는 모두 --u 단위(16:9 무대 폭의 1%)라서 화면 크기가 바뀌어도 구도가 그대로예요.

export const U = (n) => `calc(var(--u) * ${n})`;

export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') Object.assign(e.style, v);
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c);
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const c of kids.flat(Infinity)) if (c) e.append(c);
  return e;
}

/** 무대 위 절대 위치. l/t/w/h/r/b 는 u 단위, fs 는 글자 크기(u) */
export function place(el, { l, t, r, b, w, h: hh, fs, z } = {}) {
  const st = el.style; st.position = 'absolute';
  if (l != null) st.left = U(l);
  if (t != null) st.top = U(t);
  if (r != null) st.right = U(r);
  if (b != null) st.bottom = U(b);
  if (w != null) st.width = U(w);
  if (hh != null) st.height = U(hh);
  if (fs != null) st.fontSize = U(fs);
  if (z != null) st.zIndex = z;
  return el;
}

/** 글자마다 span. 공백은 폭을 지키는 빈칸 */
export function chars(text, cls = 'ix-ch') {
  return [...text].map((c) => h('span', { class: cls, 'aria-hidden': 'true' }, c === ' ' ? ' ' : c));
}

/**
 * 가려진 틀 안에서 미끄러져 나오는 한 줄.
 * 바깥(mask)은 overflow:hidden, 안쪽(in)을 translate 로 움직여요.
 */
export function maskLine(content, cls = '') {
  const inner = h('span', { class: 'ix-in' }, content);
  const outer = h('span', { class: `ix-mask ${cls}`.trim() }, inner);
  return { outer, inner };
}

/**
 * 창이 미끄러지며 내용을 드러내는 와이프 (컴포지터 전용).
 * 바깥은 한쪽으로, 안쪽은 반대쪽으로 같은 곡선으로 움직여서 내용은 제자리에 있고 창만 지나가요.
 */
export function wipe(content, cls = '') {
  const inner = h('div', { class: 'ix-wipe-in' }, content);
  const outer = h('div', { class: `ix-wipe ${cls}`.trim() }, inner);
  return { outer, inner };
}

/** 와이프 키프레임: dir 은 'right' | 'left' | 'up' | 'down' (드러나는 방향) */
export function wipeFrames(dir, show = true) {
  const axis = dir === 'right' || dir === 'left' ? 'x' : 'y';
  const sign = dir === 'right' || dir === 'down' ? -1 : 1;
  const off = (v) => (axis === 'x' ? `${v}% 0` : `0 ${v}%`);
  const o = show ? [off(sign * 101), off(0)] : [off(0), off(-sign * 101)];
  const i = show ? [off(-sign * 101), off(0)] : [off(0), off(sign * 101)];
  return { outer: [{ translate: o[0] }, { translate: o[1] }], inner: [{ translate: i[0] }, { translate: i[1] }] };
}

/** 이미지 하나를 미리 받아서 디코드까지 */
export function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i));
    i.onerror = () => rej(new Error('image ' + src));
    i.src = src;
  });
}

/** 결정적인 의사 난수 (매번 같은 글리치 모양) */
export function rng(seed = 7) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}
