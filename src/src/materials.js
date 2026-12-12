import * as THREE from 'three';
import { fbm } from './geomUtil.js';

// 천 재질: 은은한 sheen. tint 는 map 을 쓰는 경우의 실제 원단 색
export function fabric(color, { tint = color, roughness = 0.92 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness, metalness: 0, sheen: 0.35, sheenRoughness: 0.7,
    sheenColor: new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.25),
  });
}

export function plastic(color, roughness = 0.45) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
}

export function metal(color = 0xb8b8b8, roughness = 0.3) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 });
}

// 캔버스로 만든 노이즈 텍스처 (콘크리트/플라스터)
export function noiseTexture({ size = 512, base = '#777', spread = 24, repeat = 1, specks = 0 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * spread;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // 부드러운 얼룩
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 20 + Math.random() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const a = Math.random() * 0.06;
    grd.addColorStop(0, `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${a})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < specks; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
    g.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 네온/로고용 텍스트 텍스처
export function textTexture(text, { w = 1024, h = 256, font = '900 150px "Helvetica Neue", Arial, sans-serif', color = '#fff', glow = null, bg = null, letter = 0 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = `${letter}px`;
  if (glow) {
    g.shadowColor = glow;
    for (const blur of [60, 30, 12]) { g.shadowBlur = blur; g.fillStyle = color; g.fillText(text, w / 2, h / 2); }
  }
  g.shadowBlur = 0;
  g.fillStyle = color;
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const tex = (c, rx = 1, ry = 1, srgb = true) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
// 픽셀 함수로 캔버스 채우기. f(u,v) → [r,g,b]
function paint(size, f) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), d = g.createImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) { const p = f(x / size, y / size); d.data[i] = p[0]; d.data[i + 1] = p[1]; d.data[i + 2] = p[2]; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
// 이어지는(타일링) 노이즈: 원통에 감아 샘플
const tile = (u, v, f, o = 4) => { const s = (x, y) => fbm(x * f, y * f, o), a = u, b = v; return (s(a, b) * (1 - a) + s(a - 1, b) * a) * (1 - b) + (s(a, b - 1) * (1 - a) + s(a - 1, b - 1) * a) * b; };

// 미장 벽
export function plaster({ base = [228, 221, 210], rx = 1, ry = 1, amp = 11 } = {}) {
  const c = paint(512, (u, v) => { const n = tile(u, v, 5, 5) * amp + tile(u, v, 26, 2) * 3 + (Math.random() - .5) * 3; return base.map((b) => b + n); });
  return new THREE.MeshStandardMaterial({ map: tex(c, rx, ry), bumpMap: tex(c, rx, ry, false), bumpScale: 0.8, roughness: 0.96 });
}
// 고운 자갈을 섞은 밝은 바닥
export function gravel({ rx = 1, ry = 1 } = {}) {
  const S = 1024, c = paint(S, (u, v) => { const n = tile(u, v, 6, 4) * 5 + (Math.random() - .5) * 16; return [213 + n, 212 + n, 204 + n]; }), g = c.getContext('2d'), cols = ['#f3f2ec', '#b9b6a8', '#dedcd2', '#a5a498', '#ffffff', '#cbc8b8'];
  for (let i = 0; i < 15000; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = .35 + Math.random() * .45; g.beginPath(); g.ellipse(Math.random() * S, Math.random() * S, 1.2 + Math.random() * 2.6, 1 + Math.random() * 1.8, Math.random() * 3, 0, 7); g.fill(); }
  return new THREE.MeshPhysicalMaterial({ map: tex(c, rx, ry), roughness: .62, clearcoat: .22, clearcoatRoughness: .35 });
}
// 은백색 금속 패널 (텍스처 한 장 = 폭 5m, 패널 4장)
export function metalPanel({ rx = 1, ry = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { const x = i * 512, q = g.createLinearGradient(x, 0, x + 512, 0), t = [232, 228, 234, 230][i]; q.addColorStop(0, `rgb(${t - 9},${t - 6},${t})`); q.addColorStop(.4, `rgb(${t + 4},${t + 6},${t + 10})`); q.addColorStop(1, `rgb(${t - 5},${t - 2},${t + 4})`); g.fillStyle = q; g.fillRect(x, 0, 512, 1024); }
  g.globalAlpha = .05; for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? '#fff' : '#8b95a1'; g.fillRect(Math.random() * 2048, Math.random() * 1024, 1, 40 + Math.random() * 260); } g.globalAlpha = 1;
  for (let i = 0; i < 4; i++) { g.fillStyle = '#8f979f'; g.fillRect(i * 512, 0, 4, 1024); g.fillStyle = '#fff'; g.fillRect(i * 512 + 4, 0, 2, 1024); }
  return new THREE.MeshStandardMaterial({ map: tex(c, rx, ry), roughness: .36, metalness: .28 });
}
// 구름처럼 빛이 번지는 천장 (텍스처 한 장 = 5m)
export function cloudCeiling(rx, ry) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#b9c6d6'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (const [dx, dy, w, h, a] of [[.5, .42, .62, .3, .95], [.32, .62, .4, .22, .7], [.72, .66, .34, .2, .6]]) { const X = (x + dx + Math.sin(x * 3 + y * 5) * .06) * 256, Y = (y + dy) * 256; g.save(); g.translate(X, Y); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 256); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.4, `rgba(246,251,255,${a * .6})`); q.addColorStop(1, 'rgba(230,242,255,0)'); g.fillStyle = q; g.fillRect(-256, -256, 512, 512); g.restore(); }
  g.fillStyle = 'rgba(150,164,180,.55)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 256, 0, 2, S); g.fillRect(0, i * 256, S, 2); }
  g.fillStyle = '#2c3036'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 128 + 64, y * 128 + 64, 4, 0, 7); g.fill(); }
  return tex(c, rx, ry);
}
// 붉은 벽돌 (UV 1 = 1m)
export function brick() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#3a2a25'; g.fillRect(0, 0, S, S); const h = S / 14, w = S / 5;
  for (let r = 0; r < 14; r++) for (let k = -1; k < 6; k++) { const t = fbm(r * 3.7, (k + 5) % 5 * 5.1, 2) * 26, x = (k + (r % 2) * .5) * w; g.fillStyle = `rgb(${132 + t},${58 + t * .6},${42 + t * .45})`; g.fillRect(x + 4, r * h + 4, w - 8, h - 8); }
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 22; for (let q = 0; q < 3; q++) d.data[i + q] += n; } g.putImageData(d, 0, 0);
  return new THREE.MeshStandardMaterial({ map: tex(c, 1, 1), bumpMap: tex(c, 1, 1, false), bumpScale: 1.5, roughness: .92 });
}
