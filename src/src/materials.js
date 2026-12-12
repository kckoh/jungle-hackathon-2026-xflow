import * as THREE from 'three';

// 패브릭 느낌의 재질 (sheen으로 천 질감)
export function fabric(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.9,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35),
    ...opts.extra,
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
