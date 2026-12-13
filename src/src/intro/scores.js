// 인트로 사운드 악보. 시간은 모두 장면 시간(초)이고, ader.js / hatchingroom.js 의 움직임 시간에 맞췄어요.
// 소리는 전부 sound.js 가 그 자리에서 합성해요 (외부 음원 없음).
import { midi as n } from './sound.js';

/** 아더에러: 차갑고 정확한 디지털. 타자 → 글리치 → 셔터 → 박동 → 파란 막이 덮고 찢어짐 */
const ader = {
  gain: 1.5,
  reverb: 1.5,
  decay: 3.6,
  play(k) {
    const { blip, click, whoosh, thud, bell, pad, air, glitch, riser, shutter, group } = k;
    const R = k.rng(21);

    // 바닥에 깔리는 차가운 드론 (파란 막이 덮는 13.0초에 뚝 끊김) + 아주 작은 공기
    const bed = group(1);
    pad(0, 13.04, [n(33), n(40), n(45)], { type: 'sawtooth', cutoff: 260, cutoffTo: 1100, gain: 0.05, attack: 1.6, release: 0.04, rv: 0.25, via: bed });
    air(0, 13.0, { gain: 0.006, freq: 7000, type: 'highpass', fade: 1.2 });

    // 01 그리드 선이 그어짐: 왼쪽→오른쪽 작은 점 소리, 가로선은 바람
    for (let i = 0; i < 11; i++) blip(0.05 + i * 0.04, 2400 + i * 110, { dur: 0.035, gain: 0.03, pan: -0.8 + i * 0.16, rv: 0.25 });
    whoosh(0.3, 1.1, { from: 700, to: 5200, gain: 0.04, pan: [-0.7, 0.7], q: 1.1 });
    [-0.6, 0.6, -0.6, 0.6].forEach((p, i) => click(0.45 + i * 0.06, { freq: 5200, q: 2, gain: 0.05, pan: p }));

    // 커서 깜빡임 → ADERERROR 타자
    [0.6, 1.05].forEach((t) => blip(t, 1320, { dur: 0.05, gain: 0.04, rv: 0.3 }));
    const scale = [69, 72, 74, 76, 79, 81, 84, 86, 88];
    for (let i = 0; i < 9; i++) {
      const t = 1.45 + i * 0.07;
      click(t, { freq: 2600 + R() * 2000, q: 1.6, gain: 0.13, dur: 0.022, pan: -0.35 + i * 0.09 });
      blip(t, n(scale[i]), { dur: 0.12, gain: 0.022, type: 'triangle', rv: 0.35, pan: -0.35 + i * 0.09 });
    }
    click(2.08, { freq: 900, q: 1, gain: 0.05, dur: 0.04 });
    whoosh(1.95, 0.6, { from: 2200, to: 6500, gain: 0.02 });

    // 02 ERROR: 띠가 어긋날 때마다 글리치, 드론도 끊겼다 붙음
    thud(2.3, { f: 95, to: 38, gain: 0.32, dur: 0.45 });
    const beats = [2.3, 2.37, 2.45, 2.57, 2.64, 2.79, 2.88, 2.98, 3.05];
    beats.slice(0, -1).forEach((b, j) => {
      if (j % 3 === 0) return;
      glitch(b, beats[j + 1] - b, { gain: 0.075, seed: 3 + j, pan: (R() - 0.5) * 0.8 });
      bed.set(b, 0.15); bed.set(beats[j + 1], 1);
    });
    // R 이 뒤집힘 (파란 핑) → 되돌아옴
    blip(3.1, 520, { to: 1500, dur: 0.32, type: 'triangle', gain: 0.05, rv: 0.3 });
    bell(3.13, n(81), { gain: 0.05, dur: 1.3, ratio: 2.01, index: 1.4, rv: 0.45 });
    click(3.28, { freq: 4800, q: 2, gain: 0.04 });
    blip(3.84, 1500, { to: 500, dur: 0.3, type: 'triangle', gain: 0.045, rv: 0.25 });
    click(4.14, { freq: 1800, q: 1.4, gain: 0.06 });

    // 이름이 왼쪽 위로 작아짐
    whoosh(4.05, 0.8, { from: 3600, to: 320, gain: 0.07, pan: [0.1, -0.6], q: 0.9 });
    thud(4.84, { f: 120, to: 52, gain: 0.2, dur: 0.3 });

    // 03 UNEXPECTED: 문장이 올라오고 화음이 들어옴. "뜻밖의"는 위에서 떨어져 튕김
    pad(4.6, 2.65, [n(57), n(64), n(71), n(76)], { type: 'triangle', cutoff: 1500, gain: 0.03, attack: 0.35, release: 0.55, rv: 0.5 });
    [4.62, 4.74, 4.86].forEach((t, i) => whoosh(t, 0.5, { from: 500, to: 2400, gain: 0.014, pan: -0.3 + i * 0.3 }));
    whoosh(4.8, 0.9, { from: 180, to: 1300, q: 2.2, gain: 0.035, pan: 0.65 });
    blip(5.12, 1900, { to: 640, dur: 0.36, gain: 0.045, rv: 0.25 });
    click(5.6, { freq: 2200, q: 1.3, gain: 0.07 });
    bell(5.61, n(76), { gain: 0.05, dur: 1.2, ratio: 3.01, index: 1.1, rv: 0.5 });
    blip(5.5, 900, { to: 2400, dur: 0.5, gain: 0.018, rv: 0.3 });
    for (let i = 0; i < 30; i++) click(5.55 + i / 30, { freq: 4000 + R() * 1800, q: 3, gain: 0.028, dur: 0.012, pan: -0.5 + i / 30 });
    blip(6.62, 1320, { dur: 0.04, gain: 0.025 });
    whoosh(7.0, 0.55, { from: 600, to: 4200, gain: 0.05 });

    // 04 3 LINES: 사진 패널마다 셔터, 여기서부터 박동(0.5초)이 깔림 → 10.62 의 FASHION 에 박자가 맞음
    pad(7.6, 2.95, [n(55), n(62), n(69), n(74)], { type: 'triangle', cutoff: 1200, gain: 0.03, attack: 0.25, release: 0.5, rv: 0.5 });
    [7.62, 7.74, 7.86].forEach((t, i) => { shutter(t, { gain: 0.15, pan: -0.5 + i * 0.5 }); thud(t, { f: 75, to: 42, gain: 0.14, dur: 0.25, pan: -0.5 + i * 0.5 }); });
    [0, 1, 2].forEach((i) => { click(7.62 + i * 0.12 + 0.45, { freq: 5200, q: 2.5, gain: 0.025 }); click(7.62 + i * 0.12 + 0.52, { freq: 4300, q: 2.5, gain: 0.025 }); });
    for (let t = 8.12; t < 12.9; t += 0.5) {
      const big = Math.abs(t - 10.62) < 0.01;
      thud(t, { f: big ? 66 : 92, to: big ? 34 : 44, gain: big ? 0.42 : 0.1, dur: big ? 0.6 : 0.22 });
      click(t + 0.25, { freq: 8500, q: 1, gain: 0.018, dur: 0.018, type: 'highpass', pan: 0.25 });
    }
    whoosh(10.08, 0.55, { from: 500, to: 3600, gain: 0.045 });

    // 05 BEYOND FASHION: FASHION → DESIGN · ART · SPACE, 바닥이 서면서 차오름
    pad(10.6, 2.44, [n(45), n(52), n(57), n(64), n(71)], { type: 'sawtooth', cutoff: 500, cutoffTo: 2800, gain: 0.032, attack: 0.15, release: 0.04, rv: 0.45 });
    blip(10.95, 1700, { to: 480, dur: 0.24, gain: 0.04 });
    [[11.05, 76, 1], [11.22, 79, 1], [11.39, 83, 3.5]].forEach(([t, m, r], i) => bell(t, n(m), { gain: r > 1 ? 0.065 : 0.05, dur: r > 1 ? 1.6 : 0.9, ratio: r, index: r > 1 ? 1.6 : 0.7, pan: -0.4 + i * 0.4 }));
    riser(11.15, 1.85, { gain: 0.06, f0: 400, f1: 8000, tone: [110, 440] });
    for (let i = 0; i < 24; i++) click(11.85 + (i / 24) * 0.7, { freq: 4300 + R() * 1500, q: 3, gain: 0.022, dur: 0.011, pan: -0.4 + i / 30 });

    // 06 BLUEMARK: 파란 막이 덮음 (쿵 + 계단처럼 오르는 음) → 마지막 화음 → 글리치로 찢어지며 매장이 열림
    thud(13.0, { f: 58, to: 30, gain: 0.5, dur: 0.9 });
    whoosh(13.0, 0.45, { from: 300, to: 6500, gain: 0.09 });
    [0, 2, 4, 7, 9, 12, 14, 16].forEach((d, i) => blip(13.0 + i * 0.035, n(57 + d), { type: 'square', dur: 0.07, gain: 0.018, rv: 0.2, pan: -0.6 + i * 0.17 }));
    [69, 73, 76, 80, 83].forEach((m, i) => bell(13.4 + i * 0.018, n(m), { gain: 0.04, dur: 2.2, ratio: 2, index: 0.9, pan: -0.5 + i * 0.25, rv: 0.6 }));
    pad(13.4, 1.0, [n(45), n(57), n(64), n(68), n(71)], { type: 'triangle', cutoff: 2600, gain: 0.04, attack: 0.04, release: 0.25, rv: 0.6 });
    click(13.6, { freq: 5200, q: 2, gain: 0.04 });
    glitch(14.08, 0.26, { gain: 0.1, seed: 31, lo: 120, hi: 3800 });
    for (let i = 0; i < 8; i++) whoosh(14.2 + i * 0.03, 0.48, { from: 5200, to: 380, q: 1.4, gain: 0.04, pan: i % 2 ? [0, 0.9] : [0, -0.9], rv: 0.35, peak: 0.25 });
    thud(14.72, { f: 82, to: 40, gain: 0.26, dur: 0.6 });
    bell(14.72, n(57), { gain: 0.045, dur: 2.4, ratio: 1.5, index: 0.8, rv: 0.7 });
  },
};

/** 해칭룸: 부드럽고 따뜻한 자연. 알이 깨지는 소리 → 천 스침 → 눈에 담긴 일상(오르골) → 색마다 마림바 → 눈을 뜨듯 열림 */
const hatchingroom = {
  gain: 2.1,
  reverb: 2.6,
  decay: 3.0,
  play(k) {
    const { blip, click, whoosh, thud, bell, marimba, pad, air, crackle, rustle } = k;

    air(0, 15.2, { gain: 0.007, freq: 900, fade: 1.5, rv: 0.3 });

    // 01 HATCH: 지평선, 알이 떠오르고, 흔들리고, 금이 가고, 깨지며 빛이 퍼짐
    pad(0.1, 5.1, [n(38), n(50), n(57), n(64), n(66)], { type: 'triangle', cutoff: 520, cutoffTo: 1100, gain: 0.045, attack: 2.0, release: 1.0, rv: 0.55 });
    whoosh(0.25, 1.3, { from: 260, to: 1500, q: 0.6, gain: 0.025, pan: [-0.5, 0.5] });
    blip(0.75, n(50), { to: n(57), dur: 1.1, gain: 0.03, rv: 0.5, a: 0.4 });
    marimba(1.86, n(50), { gain: 0.11, dur: 1.1 });
    [1.98, 2.085, 2.19, 2.295].forEach((t, i) => click(t, { freq: 1500 + i * 120, q: 6, gain: 0.05, dur: 0.03, pan: i % 2 ? 0.15 : -0.15, rv: 0.2 }));
    crackle(2.08, 0.34, { count: 28, gain: 0.07 });
    click(2.45, { freq: 1100, q: 0.8, gain: 0.13, dur: 0.05, rv: 0.3 });
    thud(2.45, { f: 170, to: 95, gain: 0.1, dur: 0.3, rv: 0.3 });
    [86, 81, 90, 88, 93].forEach((m, i) => bell(2.46 + i * 0.06, n(m), { gain: 0.03, dur: 2.4, ratio: 3.5, index: 1.1, pan: -0.5 + i * 0.25, rv: 0.75 }));
    pad(2.45, 2.75, [n(50), n(57), n(62), n(66), n(69), n(76)], { type: 'sine', cutoff: 2400, gain: 0.04, attack: 0.25, release: 1.1, rv: 0.6 });
    // 이름이 한 글자씩 솟을 때 하프처럼 오르는 음
    [69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93].forEach((m, i) => marimba(2.88 + i * 0.045, n(m), { gain: 0.03, dur: 0.75, pan: -0.5 + i * 0.1, rv: 0.5 }));
    whoosh(4.5, 0.7, { from: 2000, to: 420, gain: 0.025 });

    // 02 REINTERPRET: 천이 흐르듯 스치고 화음이 바뀜
    pad(5.0, 3.2, [n(43), n(50), n(59), n(66), n(69)], { type: 'triangle', cutoff: 700, cutoffTo: 1400, gain: 0.045, attack: 0.9, release: 0.9, rv: 0.55 });
    rustle(5.0, 1.7, { gain: 0.04, pan: [-0.7, 0.7] });
    rustle(5.5, 1.9, { gain: 0.022, pan: [-0.2, 0.5], f0: 700, f1: 1800, seed: 8 });
    bell(5.12, n(74), { gain: 0.025, dur: 1.8, ratio: 2, index: 0.7, rv: 0.6 });
    bell(6.47, n(78), { gain: 0.03, dur: 1.8, ratio: 2, index: 0.8, rv: 0.6 });
    rustle(7.55, 0.6, { gain: 0.03, pan: [-0.3, 0.7], seed: 12 });

    // 03 DAILY LIFE: 눈을 뜨면 오르골이 지나가는 사진에 맞춰 울리고, 한 번 깜빡임
    pad(8.0, 3.35, [n(40), n(52), n(59), n(62), n(66)], { type: 'triangle', cutoff: 950, gain: 0.042, attack: 0.6, release: 0.8, rv: 0.55 });
    whoosh(8.38, 0.75, { from: 380, to: 1400, q: 0.5, gain: 0.03 });
    [74, 78, 81, 76, 71, 74, 69].forEach((m, i) => bell(8.46 + i * 0.42, n(m), { gain: 0.04, dur: 1.4, ratio: 4.0, index: 0.55, pan: 0.5 - i * 0.16, rv: 0.55 }));
    whoosh(9.85, 0.34, { from: 900, to: 480, q: 1, gain: 0.022 });
    click(9.99, { freq: 900, q: 4, gain: 0.03, rv: 0.2 });
    thud(11.12, { f: 120, to: 72, gain: 0.07, dur: 0.3, rv: 0.3 });
    whoosh(11.05, 0.35, { from: 1200, to: 400, gain: 0.018 });

    // 04 SOFT COLORS: 색 조각이 오를 때마다 마림바 (D 장조 5음계), 살짝 튈 때 한 옥타브 위 메아리
    pad(11.2, 2.3, [n(38), n(50), n(57), n(64), n(66), n(69)], { type: 'sine', cutoff: 1700, gain: 0.042, attack: 0.5, release: 0.7, rv: 0.55 });
    [62, 64, 66, 69, 71, 74].forEach((m, i) => marimba(11.3 + i * 0.07, n(m), { gain: 0.08, dur: 1.0, pan: -0.5 + i * 0.2 }));
    [74, 76, 78, 81, 83, 86].forEach((m, i) => marimba(12.22 + i * 0.06, n(m), { gain: 0.026, dur: 0.8, pan: -0.5 + i * 0.2, rv: 0.55 }));
    whoosh(13.05, 0.45, { from: 1500, to: 320, gain: 0.02 });

    // 05 STORES: 이름과 매장 → 화면 전체가 눈을 뜨듯 열리며 넓게 퍼지는 화음
    pad(13.4, 2.1, [n(38), n(45), n(50), n(57), n(64), n(66)], { type: 'triangle', cutoff: 1300, gain: 0.048, attack: 0.4, release: 1.2, rv: 0.6 });
    [81, 86, 90, 93].forEach((m, i) => bell(13.44 + i * 0.09, n(m), { gain: 0.016, dur: 1.6, ratio: 3.5, index: 0.8, pan: -0.3 + i * 0.2, rv: 0.7 }));
    blip(13.64, n(86), { dur: 0.6, gain: 0.014, rv: 0.6 });
    whoosh(13.95, 1.05, { from: 280, to: 2300, q: 0.5, gain: 0.045, peak: 0.45 });
    [62, 69, 74, 78, 81].forEach((m, i) => bell(14.16 + i * 0.03, n(m), { gain: 0.032, dur: 2.8, ratio: 2, index: 0.7, pan: -0.4 + i * 0.2, rv: 0.8 }));
    blip(14.1, n(38), { dur: 1.6, gain: 0.07, rv: 0.4, a: 0.25 });
  },
};

export default { ader, hatchingroom };
