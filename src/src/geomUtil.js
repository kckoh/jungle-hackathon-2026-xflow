// 메쉬 자르기 / 매끈한 노멀 유틸
import * as THREE from 'three';

/**
 * field(정점별 값)가 0 이상인 부분만 남기고 삼각형을 잘라낸다.
 * 텍스처 알파 대신 실제 지오메트리를 자르므로 그림자·AO 패스에서도 실루엣이 정확하다.
 */
export function clipGeometry(src, field) {
  const names = Object.keys(src.attributes);
  const out = {}; const map = new Map();
  for (const n of names) out[n] = [];
  const idx = [];
  const get = (n, i) => { const a = src.attributes[n], r = []; for (let k = 0; k < a.itemSize; k++) r.push(a.getComponent(i, k)); return r; };
  let count = 0;
  const push = (vals) => { for (const n of names) out[n].push(...vals[n]); return count++; };
  const keep = (i) => {
    if (!map.has(i)) { const v = {}; for (const n of names) v[n] = get(n, i); map.set(i, push(v)); }
    return map.get(i);
  };
  const cut = (a, b) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (map.has(key)) return map.get(key);
    const t = field[a] / (field[a] - field[b]);
    const v = {};
    for (const n of names) {
      if (n === 'skinIndex' || n === 'skinWeight') continue;
      const p = get(n, a), q = get(n, b); v[n] = p.map((x, k) => x + (q[k] - x) * t);
    }
    if (src.attributes.skinIndex) { // 두 정점의 뼈 가중치를 합쳐 상위 4개만
      const w = new Map();
      for (const [i, s] of [[a, 1 - t], [b, t]]) { const si = get('skinIndex', i), sw = get('skinWeight', i); si.forEach((j, k) => w.set(j, (w.get(j) || 0) + sw[k] * s)); }
      const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4); while (top.length < 4) top.push([0, 0]);
      const sum = top.reduce((s, x) => s + x[1], 0) || 1;
      v.skinIndex = top.map((x) => x[0]); v.skinWeight = top.map((x) => x[1] / sum);
    }
    const i = push(v); map.set(key, i); return i;
  };
  const I = src.index;
  for (let t = 0; t < I.count; t += 3) {
    const tri = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], poly = [];
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3], fa = field[a] >= 0, fb = field[b] >= 0;
      if (fa) poly.push(keep(a));
      if (fa !== fb) poly.push(cut(a, b));
    }
    for (let k = 2; k < poly.length; k++) idx.push(poly[0], poly[k - 1], poly[k]);
  }
  const g = new THREE.BufferGeometry();
  for (const n of names) {
    const size = src.attributes[n].itemSize;
    g.setAttribute(n, n === 'skinIndex' ? new THREE.Uint16BufferAttribute(out[n], size) : new THREE.Float32BufferAttribute(out[n], size));
  }
  g.setIndex(idx);
  return g;
}

// 같은 위치의 정점(UV 이음새)을 하나로 묶은 인덱스
export function weld(pos) {
  const m = new Map(), id = new Int32Array(pos.count); let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 5000)},${Math.round(pos.getY(i) * 5000)},${Math.round(pos.getZ(i) * 5000)}`;
    if (!m.has(k)) m.set(k, n++);
    id[i] = m.get(k);
  }
  return { id, n };
}

// UV 이음새에서도 끊기지 않는 노멀
export function smoothNormals(g) {
  g.computeVertexNormals();
  const N = g.attributes.normal, { id, n } = weld(g.attributes.position), s = new Float32Array(n * 3);
  for (let i = 0; i < N.count; i++) { s[id[i] * 3] += N.getX(i); s[id[i] * 3 + 1] += N.getY(i); s[id[i] * 3 + 2] += N.getZ(i); }
  for (let i = 0; i < N.count; i++) { const k = id[i] * 3, l = Math.hypot(s[k], s[k + 1], s[k + 2]) || 1; N.setXYZ(i, s[k] / l, s[k + 1] / l, s[k + 2] / l); }
  return g;
}

// 값 노이즈 (반복 없는 부드러운 난수)
const RAND = new Float32Array(65536); { let x = 123456789; for (let i = 0; i < 65536; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; RAND[i] = (x >>> 0) / 4294967296; } }
const hash = (x, y) => RAND[((x & 255) << 8) | (y & 255)];
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export const fbm = (x, y, o = 3) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += noise(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 17; y = y * 2.03 + 9; } return s / n; };

/** 같은 재질의 고정 메쉬를 하나로 합친다 (투명·특수 메쉬 제외) */
export function mergeStatic(root, merge) {
  root.updateMatrixWorld(true); const by = new Map();
  for (const o of [...root.children]) o.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.isReflector || m.material.transparent || m.userData.keep) return; const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
  for (const ms of by.values()) {
    if (ms.length < 2) continue;
    const gs = ms.map((m) => { const g = m.geometry.clone().applyMatrix4(m.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.morphAttributes = {}; return g; });
    const out = new THREE.Mesh(merge(gs), ms[0].material); out.castShadow = ms[0].castShadow; out.receiveShadow = true; ms.forEach((m) => m.removeFromParent()); root.add(out);
  }
}

/** 진열품을 (지오메트리, 재질)별 InstancedMesh 로 묶는다. 원래 객체는 위치·상자 정보만 가진 대리 객체로 남는다. */
export function instanceDisplays(scene, objs) {
  const by = new Map(), group = new THREE.Group(), m4 = new THREE.Matrix4();
  for (const o of objs) {
    o.updateMatrixWorld(true); o.userData.box = new THREE.Box3().setFromObject(o); o.userData.inst = [];
    o.traverse((m) => { if (!m.isMesh) return; const k = m.geometry.uuid + m.material.uuid; if (!by.has(k)) by.set(k, { g: m.geometry, m: m.material, list: [] }); by.get(k).list.push([o, m.matrixWorld.clone(), o.matrixWorld.clone().invert().multiply(m.matrixWorld)]); });
    o.removeFromParent();
  }
  for (const { g, m, list } of by.values()) { const im = new THREE.InstancedMesh(g, m, list.length); im.castShadow = im.receiveShadow = true; list.forEach(([o, w, l], i) => { im.setMatrixAt(i, w); o.userData.inst.push([im, i, l]); }); im.computeBoundingSphere(); group.add(im); }
  scene.add(group);
  group.sync = (o) => { o.updateMatrix(); for (const [im, i, l] of o.userData.inst) { im.setMatrixAt(i, m4.multiplyMatrices(o.matrix, l)); im.instanceMatrix.needsUpdate = true; } };
  return group;
}
