// 인트로 사운드 엔진.
// - 외부 음원 파일 없이 Web Audio 로 그 자리에서 합성해요 (라이선스 걱정 없음, 내려받을 파일도 없음).
// - 브라우저는 클릭 전에 소리를 못 내게 막아서, '소리 켜기'를 누른 순간 AudioContext 를 열어요.
// - 악보(scores.js)는 장면 시간(초) 기준으로 쓰고, 켜는 시점의 장면 시간에 맞춰 한꺼번에 예약해요.
//   중간에 켜면 이미 지난 짧은 소리는 건너뛰고, 길게 깔리는 소리는 그 자리부터 이어서 들려요.

export const midi = (m) => 440 * 2 ** ((m - 69) / 12);
const LEVEL = 0.9;

function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

function noiseBuffer(ctx, secs = 2) {
  const b = ctx.createBuffer(2, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return b;
}

/** 방 울림: 지수로 줄어드는 스테레오 잡음 */
function impulse(ctx, secs, decay) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (t < 0.004 ? t / 0.004 : 1); }
  }
  return b;
}

/** 믹서: 드라이 + 리버브 센드 → 컴프레서 → 마스터 */
function graph(ctx, score) {
  const master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22;
  comp.connect(master); master.connect(ctx.destination);
  const dry = ctx.createGain(); dry.connect(comp);
  const conv = ctx.createConvolver(); conv.buffer = impulse(ctx, score.reverb || 1.8, score.decay || 3.2);
  const wetOut = ctx.createGain(); wetOut.gain.value = 0.85; conv.connect(wetOut); wetOut.connect(comp);
  const wet = ctx.createGain(); wet.connect(conv);
  return { master, dry, wet };
}

/**
 * 악보가 쓰는 소리 도구들. t 는 모두 장면 시간(초).
 * at: 장면 시간 → 오디오 시간, from: 이 장면 시간부터 들려 줌, keep: 나중에 멈출 소스 등록
 */
function kit(ctx, { dry, wet, at, from, keep }) {
  const NB = noiseBuffer(ctx);
  const R = rng(7);
  const live = (t) => t >= from - 0.005;
  const E = 0.0001;

  function bus(pan = 0, rv = 0.2, via = null) {
    const input = ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = Array.isArray(pan) ? pan[0] : pan;
    input.connect(p); p.connect(via ? via.node : dry);
    if (rv > 0) { const s = ctx.createGain(); s.gain.value = rv; p.connect(s); s.connect(wet); }
    return { input, pan: p.pan };
  }
  function panRamp(b, pan, s, e) { if (Array.isArray(pan)) { b.pan.setValueAtTime(pan[0], s); b.pan.linearRampToValueAtTime(pan[1], e); } }
  function osc(type, f, s, e, dest) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, s);
    o.connect(dest); o.start(s); o.stop(e + 0.05); keep(o); return o;
  }
  function noise(s, e, dest) {
    const n = ctx.createBufferSource(); n.buffer = NB; n.loop = true;
    n.connect(dest); n.start(s, R() * 1.5); n.stop(e + 0.05); keep(n); return n;
  }
  function perc(g, s, a, peak, dur) {
    g.gain.setValueAtTime(E, s); g.gain.linearRampToValueAtTime(peak, s + a); g.gain.exponentialRampToValueAtTime(E, s + dur);
  }
  /** 길게 깔리는 소리: 중간에 켜면 남은 구간만 */
  function span(t, dur) {
    const start = Math.max(t, from);
    if (start >= t + dur - 0.05) return null;
    return { s: at(start), e: at(t + dur), late: start > t + 0.02, k: (start - t) / dur };
  }

  /** 짧은 음 (선택: 음높이 미끄러짐) */
  function blip(t, f, { dur = 0.06, gain = 0.1, type = 'sine', to, pan = 0, rv = 0.2, a = 0.003 } = {}) {
    if (!live(t)) return;
    const s = at(t), b = bus(pan, rv), g = ctx.createGain(); g.connect(b.input);
    const o = osc(type, f, s, s + dur, g);
    if (to) o.frequency.exponentialRampToValueAtTime(to, s + dur);
    perc(g, s, a, gain, dur); panRamp(b, pan, s, s + dur);
  }
  /** 딸깍 (잡음 한 조각을 대역 필터로) */
  function click(t, { freq = 3500, q = 1.2, gain = 0.1, dur = 0.02, pan = 0, rv = 0.06, type = 'bandpass' } = {}) {
    if (!live(t)) return;
    const s = at(t), b = bus(pan, rv), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(g); g.connect(b.input);
    noise(s, s + dur, f); perc(g, s, 0.001, gain, dur);
  }
  /** 바람 소리 (대역 필터를 쓸어 올리거나 내림) */
  function whoosh(t, dur, { from: f0 = 300, to = 3000, q = 0.8, gain = 0.1, pan = 0, rv = 0.3, peak = 0.6 } = {}) {
    if (!live(t)) return;
    const s = at(t), e = s + dur, b = bus(pan, rv), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(to, e);
    f.connect(g); g.connect(b.input); noise(s, e, f);
    g.gain.setValueAtTime(E, s); g.gain.exponentialRampToValueAtTime(gain, s + dur * peak); g.gain.exponentialRampToValueAtTime(E, e);
    panRamp(b, pan, s, e);
  }
  /** 쿵 (사인 음높이를 빠르게 떨어뜨림) */
  function thud(t, { f = 110, to = 40, dur = 0.35, gain = 0.4, pan = 0, rv = 0.1 } = {}) {
    if (!live(t)) return;
    const s = at(t), b = bus(pan, rv), g = ctx.createGain(); g.connect(b.input);
    const o = osc('sine', f, s, s + dur, g); o.frequency.exponentialRampToValueAtTime(to, s + dur * 0.6);
    perc(g, s, 0.004, gain, dur);
    const cg = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    lp.connect(cg); cg.connect(b.input); noise(s, s + 0.03, lp); perc(cg, s, 0.001, gain * 0.35, 0.03);
  }
  /** 종소리 (FM: 맑은 금속성 울림) */
  function bell(t, f, { dur = 1.6, gain = 0.06, ratio = 3.5, index = 2, pan = 0, rv = 0.5 } = {}) {
    if (!live(t)) return;
    const s = at(t), b = bus(pan, rv), g = ctx.createGain(); g.connect(b.input);
    const car = osc('sine', f, s, s + dur, g);
    const mg = ctx.createGain(); mg.gain.setValueAtTime(f * index, s); mg.gain.exponentialRampToValueAtTime(f * 0.05 + 0.01, s + dur * 0.7);
    const mod = osc('sine', f * ratio, s, s + dur, mg); mg.connect(car.frequency); void mod;
    perc(g, s, 0.002, gain, dur);
  }
  /** 마림바 (기음 + 3.93배 배음이 빨리 사라짐) */
  function marimba(t, f, { gain = 0.1, dur = 0.9, pan = 0, rv = 0.35 } = {}) {
    if (!live(t)) return;
    const s = at(t), b = bus(pan, rv);
    const g1 = ctx.createGain(); g1.connect(b.input); osc('sine', f, s, s + dur, g1); perc(g1, s, 0.002, gain, dur);
    const g2 = ctx.createGain(); g2.connect(b.input); osc('sine', f * 3.93, s, s + dur * 0.18, g2); perc(g2, s, 0.001, gain * 0.32, dur * 0.18);
    const g3 = ctx.createGain(); g3.connect(b.input); osc('sine', f * 9.2, s, s + 0.03, g3); perc(g3, s, 0.001, gain * 0.08, 0.03);
  }
  /** 패드 (디튠한 두 음씩 + 저역 필터, 필터는 cutoff → cutoffTo 로 열림) */
  function pad(t, dur, freqs, { gain = 0.05, type = 'triangle', cutoff = 800, cutoffTo, attack = 1, release = 1, detune = 7, pan = 0, rv = 0.45, q = 0.5, via = null } = {}) {
    const sp = span(t, dur); if (!sp) return;
    const { s, e } = sp, b = bus(pan, rv, via), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.Q.value = q;
    const c0 = cutoffTo ? cutoff + (cutoffTo - cutoff) * sp.k : cutoff;
    f.frequency.setValueAtTime(c0, s); if (cutoffTo) f.frequency.linearRampToValueAtTime(cutoffTo, e);
    f.connect(g); g.connect(b.input);
    const per = gain / Math.sqrt(freqs.length);
    for (const fr of freqs) for (const d of [-detune, detune]) { const o = osc(type, fr, s, e, f); o.detune.value = d + (R() - 0.5) * 3; }
    const atk = sp.late ? Math.min(0.25, attack) : attack, rel = Math.min(release, (e - s) * 0.5);
    g.gain.setValueAtTime(E, s); g.gain.linearRampToValueAtTime(per, s + Math.min(atk, (e - s) * 0.5));
    g.gain.setValueAtTime(per, Math.max(s + Math.min(atk, (e - s) * 0.5), e - rel)); g.gain.linearRampToValueAtTime(E, e);
  }
  /** 공기 (아주 작게 깔리는 잡음) */
  function air(t, dur, { gain = 0.01, freq = 1200, type = 'lowpass', fade = 0.8, rv = 0.2 } = {}) {
    const sp = span(t, dur); if (!sp) return;
    const { s, e } = sp, b = bus(0, rv), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type; f.frequency.value = freq; f.connect(g); g.connect(b.input); noise(s, e, f);
    const fd = Math.min(fade, (e - s) / 2);
    g.gain.setValueAtTime(E, s); g.gain.linearRampToValueAtTime(gain, s + fd); g.gain.setValueAtTime(gain, e - fd); g.gain.linearRampToValueAtTime(E, e);
  }
  /** 디지털 글리치 (네모파 음높이가 무작위로 튀고, 비트를 깎은 듯 거칠게) */
  function glitch(t, dur, { gain = 0.08, seed = 3, lo = 180, hi = 2600, pan = 0, rv = 0.1 } = {}) {
    if (!live(t)) return;
    const r = rng(seed), s = at(t), e = s + dur, b = bus(pan, rv);
    const crush = ctx.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.round(x * 5) / 5; }
    crush.curve = curve;
    const g = ctx.createGain(); crush.connect(g); g.connect(b.input);
    const o = osc('square', lo, s, e, crush), ng = ctx.createGain(); ng.gain.value = 0.5; ng.connect(crush); noise(s, e, ng);
    g.gain.setValueAtTime(0, s);
    for (let x = s; x < e; x += 0.016 + r() * 0.02) {
      o.frequency.setValueAtTime(lo * Math.pow(hi / lo, r()), x);
      g.gain.setValueAtTime(r() < 0.72 ? gain * (0.5 + r() * 0.5) : 0, x);
    }
    g.gain.setValueAtTime(0, e);
  }
  /** 차오르는 소리 (잡음 고역 필터를 끌어올리고 사인이 함께 올라감) */
  function riser(t, dur, { gain = 0.06, f0 = 300, f1 = 7000, tone = [110, 440], rv = 0.4 } = {}) {
    const sp = span(t, dur); if (!sp) return;
    const { s, e } = sp, b = bus(0, rv), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass'; hp.Q.value = 2; hp.frequency.setValueAtTime(f0 * Math.pow(f1 / f0, sp.k), s); hp.frequency.exponentialRampToValueAtTime(f1, e);
    hp.connect(g); g.connect(b.input); noise(s, e, hp);
    g.gain.setValueAtTime(Math.max(E, gain * sp.k * sp.k), s); g.gain.linearRampToValueAtTime(gain, e - 0.02); g.gain.linearRampToValueAtTime(E, e);
    const tg = ctx.createGain(); tg.connect(b.input);
    const o = osc('sawtooth', tone[0] * Math.pow(tone[1] / tone[0], sp.k), s, e, tg); o.frequency.exponentialRampToValueAtTime(tone[1], e);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; o.disconnect(); o.connect(lp); lp.connect(tg);
    tg.gain.setValueAtTime(Math.max(E, gain * 0.5 * sp.k), s); tg.gain.linearRampToValueAtTime(gain * 0.5, e - 0.02); tg.gain.linearRampToValueAtTime(E, e);
  }
  /** 카메라 셔터 (기계음 두 번) */
  function shutter(t, { gain = 0.12, pan = 0 } = {}) {
    click(t, { freq: 2600, q: 0.8, gain, dur: 0.018, pan, rv: 0.12 });
    click(t + 0.048, { freq: 1700, q: 0.9, gain: gain * 0.8, dur: 0.035, pan, rv: 0.12 });
    click(t, { freq: 240, q: 0.7, gain: gain * 0.6, dur: 0.05, pan, type: 'lowpass', rv: 0 });
  }
  /** 껍질 금 가는 소리 (점점 촘촘해지는 아주 짧은 딸깍들) */
  function crackle(t, dur, { count = 24, gain = 0.06, seed = 9 } = {}) {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const tt = t + dur * Math.pow(i / count, 0.7) + r() * 0.012;
      click(tt, { freq: 2200 + r() * 4500, q: 2 + r() * 3, gain: gain * (0.35 + 0.65 * r()), dur: 0.004 + r() * 0.012, pan: (r() - 0.5) * 0.5, rv: 0.12 });
    }
  }
  /** 천이 스치는 소리 (잡음 + 느린 떨림) */
  function rustle(t, dur, { gain = 0.04, pan = 0, f0 = 900, f1 = 2400, rv = 0.35, seed = 4 } = {}) {
    if (!live(t)) return;
    const r = rng(seed), s = at(t), e = s + dur, b = bus(pan, rv);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.6;
    bp.frequency.setValueAtTime(f0, s); bp.frequency.exponentialRampToValueAtTime(f1, s + dur * 0.55); bp.frequency.exponentialRampToValueAtTime(f0 * 0.8, e);
    const am = ctx.createGain(), g = ctx.createGain();
    hp.connect(bp); bp.connect(am); am.connect(g); g.connect(b.input); noise(s, e, hp);
    am.gain.setValueAtTime(0.7, s);
    for (let x = s; x < e; x += 0.05 + r() * 0.07) am.gain.linearRampToValueAtTime(0.45 + r() * 0.55, x);
    g.gain.setValueAtTime(E, s); g.gain.exponentialRampToValueAtTime(gain, s + dur * 0.45); g.gain.exponentialRampToValueAtTime(E, e);
    panRamp(b, pan, s, e);
  }
  /** 묶음 버스 (악보가 직접 음량을 움직일 때) */
  function group(gain = 1) {
    const g = ctx.createGain(); g.gain.value = gain; g.connect(dry);
    return {
      node: g,
      set(t, v) { if (live(t)) g.gain.setValueAtTime(v, at(t)); },
    };
  }

  return { blip, click, whoosh, thud, bell, marimba, pad, air, glitch, riser, shutter, crackle, rustle, group, rng };
}

/** 페이지에서 쓰는 재생기: unlock() 은 꼭 클릭 안에서 불러야 해요 */
export function createSound(score) {
  let ctx = null, cur = null;
  const api = {
    get state() { return ctx ? ctx.state : 'none'; },
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return Promise.resolve(false);
      if (!ctx) ctx = new AC({ latencyHint: 'interactive' });
      return ctx.resume().then(() => true, () => false);
    },
    /** 장면 시간 introT 부터 소리 시작 */
    start(introT) {
      if (!ctx || ctx.state !== 'running') return;
      api.stop(0.04);
      const g = graph(ctx, score), lat = 0.06, a0 = ctx.currentTime + lat, from = Math.max(0, introT) + lat;
      const nodes = [];
      score.play(kit(ctx, { dry: g.dry, wet: g.wet, at: (t) => a0 + (t - from), from, keep: (n) => nodes.push(n) }));
      g.master.gain.setValueAtTime(0, ctx.currentTime); g.master.gain.linearRampToValueAtTime(LEVEL * (score.gain || 1), ctx.currentTime + 0.1);
      cur = { g, nodes };
    },
    stop(fade = 0.25) {
      if (!cur) return;
      const { g, nodes } = cur, t = ctx.currentTime; cur = null;
      g.master.gain.cancelScheduledValues(t); g.master.gain.setValueAtTime(g.master.gain.value, t); g.master.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => { for (const n of nodes) { try { n.stop(); } catch { /* 이미 멈춤 */ } } g.master.disconnect(); }, fade * 1000 + 80);
    },
    close(fade = 0.25) {
      api.stop(fade);
      const c = ctx; ctx = null;
      if (c) setTimeout(() => c.close().catch(() => {}), fade * 1000 + 200);
    },
  };
  return api;
}

/** 확인용: 처음부터 끝까지 오프라인으로 렌더 (AudioBuffer) */
export function renderOffline(score, secs = 16.5, sr = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * secs), sr);
  const g = graph(ctx, score);
  g.master.gain.value = LEVEL * (score.gain || 1);
  score.play(kit(ctx, { dry: g.dry, wet: g.wet, at: (t) => t + 0.05, from: 0, keep() {} }));
  return ctx.startRendering();
}
