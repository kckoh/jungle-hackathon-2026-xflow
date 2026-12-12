import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AVATARS } from './avatarConfig.js';
import { buildCap, buildBag, buildShoe } from './products.js';
import { drawPrint } from './garments.js';
import { clipGeometry, smoothNormals, weld, fbm } from './geomUtil.js';
import { fabric } from './materials.js';
import { photoSampler } from './photoGarment.js';

const loader = new GLTFLoader();
const cache = new Map();
const load = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url).catch((e) => { cache.delete(url); throw e; })); return cache.get(url); };

// 루트 모션 제거: Bip01 위치의 수평 이동(x,z)을 0으로 → 제자리 걷기
function inPlace(clip) {
  const c = clip.clone();
  c.tracks = c.tracks.filter((t) => !t.name.startsWith('MotionExtractionHelper'));
  for (const t of c.tracks) if (t.name === 'Bip01.position') for (let i = 0; i < t.values.length; i += 3) { t.values[i] = 0; t.values[i + 2] = 0; }
  return c;
}

// 아무것도 고르지 않았을 때의 기본 옷 (장바구니·합계에는 안 잡힘)
const BASIC = {
  top: { id: 'basic-top', type: 'top', style: 'plain', color: 0xeeebe4 },
  pants: { id: 'basic-pants', type: 'pants', style: 'plain', color: 0x33373f },
  shoes: { id: 'basic-shoes', type: 'shoes', color: 0xe9e6df, accent: 0xb9b4a8 },
};

// 머리 스타일. 남성: 두피 위 머리카락 층의 길이·빗는 방향 / 여성: 긴 머리 메쉬를 자르는 높이
//   len 길이(m), a [옆 길이, 윗 길이, 앞머리 추가 길이, 세우는 정도], b [윗머리를 앞(+)·뒤(-)로, 앞머리를 위(+)·아래(-)로, 앞머리를 앞으로]
export const HAIR_STYLES = {
  male: {
    crop: { label: '기본', len: .027, a: [.42, 1.35, .5, .62], b: [.55, 1, .25] },
    buzz: { label: '반삭', len: .009, a: [.85, 1, 0, .9], b: [.1, .2, .05] },
    volume: { label: '볼륨', len: .04, a: [.36, 1.5, .7, .82], b: [.15, 1.7, .1] },
    fringe: { label: '내린 머리', len: .037, a: [.45, 1.25, .55, .5], b: [.75, -2.2, .2] },
    back: { label: '올백', len: .036, a: [.38, 1.3, .5, .45], b: [-1.3, 1.1, -.5] },
  },
  female: {
    wave: { label: '웨이브' }, straight: { label: '스트레이트', cards: false },
    mid: { label: '중단발', cards: false, cut: -.11 }, bob: { label: '단발', cards: false, cut: -.055 },
  },
};
export const HAIR = { black: 0x1d1815, brown: 0x4a3222, light: 0x8a6238, blonde: null, ash: 0x77716b };

// 피부: 은은한 유분기와 윤곽의 붉은 기(피부 속 산란 흉내)
function skinMaterial(src) {
  const m = new THREE.MeshPhysicalMaterial({ map: src.map, normalMap: src.normalMap, roughness: 1, metalness: 0, sheen: .22, sheenRoughness: .45, sheenColor: new THREE.Color(0xd8543c), specularIntensity: .55 });
  if (src.normalScale) m.normalScale.copy(src.normalScale); m.name = src.name; return m;
}
// 머리카락 한 올의 길이(R)와 밝기(G)
let strandTex = null;
function strands() {
  if (strandTex) return strandTex; const S = 1024, d = new Uint8Array(S * S * 4);
  for (let n = 0; n < 52000; n++) { const x = Math.random() * S | 0, y = Math.random() * S | 0, h = 110 + Math.random() * 145, l = 90 + Math.random() * 165; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = 1 - Math.hypot(i, j) / 2.6; if (q <= 0) continue; const k = (((y + j + S) % S) * S + (x + i + S) % S) * 4, v = h * Math.sqrt(q); if (v > d[k]) { d[k] = v; d[k + 1] = l; } } }
  strandTex = new THREE.DataTexture(d, S, S); strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping; strandTex.magFilter = THREE.LinearFilter; strandTex.minFilter = THREE.LinearMipmapLinearFilter; strandTex.generateMipmaps = true; strandTex.anisotropy = 4; strandTex.needsUpdate = true; return strandTex;
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TEX = 1024;

/**
 * 실사풍 리깅 아바타.
 *  - setHeight / setBuild : 체형
 *  - wear(product, fit)   : 몸 메쉬를 부풀려 만든 별도의 옷 메쉬를 덧입힌다. fit(-2~2)은 추천 사이즈 대비 여유
 *  - setLook(...)         : 피부톤·머리색
 */
export class RealAvatar {
  static async create(presetKey) {
    const a = new RealAvatar(presetKey);
    await a._init();
    return a;
  }

  constructor(presetKey) {
    this.preset = AVATARS[presetKey];
    this.presetKey = presetKey;
    this.root = new THREE.Group();
    this.heightCm = 175;
    this.build = 1;
    this.worn = { top: null, pants: null, cap: null, shoes: null, bag: null };
    this.fit = {};
    this.parts = {};
    this.walkPhase = 0;
  }

  async _init() {
    const p = this.preset;
    const [gltf, idle, walk, run] = await Promise.all([load(p.url), load(p.anims.idle), load(p.anims.walk), load(p.anims.run)]);
    this.model = skeletonClone(gltf.scene);
    this.root.add(this.model);
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      o.material = o.material.clone(); o.material.vertexColors = false;
      const n = o.material.name;
      if (n.endsWith('_body')) { this.bodyMat = o.material; this.body = o; }
      if (n.endsWith('_head')) { this.headMat = o.material = skinMaterial(o.material); this.head = o; }
      if (n.endsWith('_opacity')) { this.hairMat = o.material; o.material.alphaTest = .42; o.material.transparent = false; o.material.depthWrite = true; o.material.roughness = .95; o.material.envMapIntensity = .4; o.receiveShadow = false; }
      o.material.metalness = 0;
      if (o.material.map) o.material.map.anisotropy = 8;
    });
    const bone = (n) => this.model.getObjectByName(n);
    this.bones = { head: bone('Bip01_Head'), neck: bone('Bip01_Neck'), spine: bone('Bip01_Spine2'), pelvis: bone('Bip01_Pelvis'), lFoot: bone('Bip01_L_Foot'), rFoot: bone('Bip01_R_Foot') };

    // 바인드 포즈 기준 좌표 (옷 재단·액세서리 부착에 사용)
    this.model.updateMatrixWorld(true);
    const at = (n) => bone(n).getWorldPosition(new THREE.Vector3());
    this.j = { neck: at('Bip01_Neck'), head: at('Bip01_Head'), pelvis: at('Bip01_Pelvis'), arm: at('Bip01_L_UpperArm'), hand: at('Bip01_L_Hand'), lFoot: at('Bip01_L_Foot'), rFoot: at('Bip01_R_Foot'), lToe: at('Bip01_L_Toe0'), rToe: at('Bip01_R_Toe0') };
    const inv = (b) => b.matrixWorld.clone().invert();
    this.boneInv = { head: inv(this.bones.head), spine: inv(this.bones.spine), neck: inv(this.bones.neck), pelvis: inv(this.bones.pelvis), lFoot: inv(this.bones.lFoot), rFoot: inv(this.bones.rFoot) };

    this._analyzeBody();
    this.headM = this.head.matrixWorld.clone(); // 바인드 포즈 기준 (이후 키·위치가 바뀌어도 그대로)
    this._sculptFace(); this._groomHair(); this.hairStyle = Object.keys(HAIR_STYLES[this.presetKey] || {})[0];

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {
      idle: this.mixer.clipAction(inPlace(idle.animations[0])),
      walk: this.mixer.clipAction(inPlace(walk.animations[0])),
      run: this.mixer.clipAction(inPlace(run.animations[0])),
    };
    for (const a of Object.values(this.actions)) { a.play(); a.setEffectiveWeight(0); }
    this.actions.idle.setEffectiveWeight(1);

    this.setLook({});
    for (const k of ['top', 'pants', 'shoes']) this._dress(k);
    this._hideCovered();
  }

  // ── 체형 ─────────────────────────────
  setHeight(cm) { this.heightCm = cm; this._applyScale(); }
  setBuild(f) { this.build = f; this._applyScale(); } // 0.88(슬림) ~ 1.15(건장)
  _applyScale() {
    const s = (this.heightCm / 100) / this.preset.modelHeight;
    this.model.scale.set(s * this.build, s, s * (0.5 + this.build * 0.5));
  }
  get eyeHeight() { return (this.heightCm / 100) * 0.935; }

  // ── 몸 분석: 정점마다 팔/다리/몸통 구분, 매끈한 노멀 ─────────────
  _analyzeBody() {
    // 원본 메쉬는 Z-up 이라 분석용으로 Y-up 사본을 만든다
    const raw = this.body.geometry, g = this.geoY = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) { const a = raw.attributes[k], o = new (k === 'skinIndex' ? Uint16Array : Float32Array)(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize)); }
    g.setIndex(raw.index.clone()); this.toLocal = this.body.matrixWorld.clone().invert(); g.applyMatrix4(this.body.matrixWorld);
    const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
    const names = this.body.skeleton.bones.map((b) => b.name), n = P.count;
    const arm = new Float32Array(n), armT = new Float32Array(n), foot = new Float32Array(n);
    const dir = this.j.hand.clone().sub(this.j.arm), len = dir.length(); dir.divideScalar(len);
    for (let i = 0; i < n; i++) {
      let a = 0, f = 0;
      for (let k = 0; k < 4; k++) { const b = names[SI.getComponent(i, k)] || '', w = SW.getComponent(i, k); if (/UpperArm|Forearm|Hand|Finger/.test(b)) a += w; if (/Foot|Toe/.test(b)) f += w; }
      arm[i] = a; foot[i] = f;
      armT[i] = ((Math.abs(P.getX(i)) - this.j.arm.x) * dir.x + (P.getY(i) - this.j.arm.y) * dir.y + (P.getZ(i) - this.j.arm.z) * dir.z) / len;
    }
    // 살짝 다듬은 몸 표면: 옷이 근육·기존 옷 주름을 그대로 따라가지 않게
    const { id, n: m } = weld(P), q = new Float32Array(m * 3);
    for (let i = 0; i < n; i++) { const k = id[i]; q[k * 3] = P.getX(i); q[k * 3 + 1] = P.getY(i); q[k * 3 + 2] = P.getZ(i); }
    const I = g.index, links = Array.from({ length: m }, () => new Set());
    for (let t = 0; t < I.count; t += 3) { const a = id[I.getX(t)], b = id[I.getX(t + 1)], c = id[I.getX(t + 2)]; links[a].add(b).add(c); links[b].add(a).add(c); links[c].add(a).add(b); }
    const relax = (it) => { let s = q.slice(); for (let r = 0; r < it; r++) { const o = s.slice(); for (let i = 0; i < m; i++) { if (!links[i].size) continue; for (let c = 0; c < 3; c++) { let v = 0; for (const j of links[i]) v += s[j * 3 + c]; o[i * 3 + c] = s[i * 3 + c] * .5 + v / links[i].size * .5; } } s = o; } return s; };
    const ng = g.clone(); smoothNormals(ng);
    this.an = { arm, armT, foot, id, soft: relax(3), normal: ng.attributes.normal, count: n };
    this.baseIndex = g.index.clone();
  }

  // 텍스처 픽셀마다 옷 위의 3D 좌표 (봉제선·프린트를 몸 좌표계로 그리기 위함). geo 에는 arm, armT 속성이 있어야 함
  _posMap(geo) {
    const U = geo.attributes.uv, P = geo.attributes.position, Nn = geo.attributes.normal, AR = geo.attributes.arm, AT = geo.attributes.armT, I = geo.index;
    const map = new Float32Array(TEX * TEX * 6), has = new Uint8Array(TEX * TEX); // has: 1=안쪽, 2=이음새 여백
    for (let t = 0; t < I.count; t += 3) {
      const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], x = v.map((i) => U.getX(i) * TEX), y = v.map((i) => U.getY(i) * TEX);
      const den = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]); if (Math.abs(den) < 1e-6) continue;
      const val = v.map((i) => [P.getX(i), P.getY(i), P.getZ(i), Nn.getZ(i), AR.getX(i), AT.getX(i)]);
      const x0 = Math.max(0, Math.floor(Math.min(...x)) - 2), x1 = Math.min(TEX - 1, Math.ceil(Math.max(...x)) + 2), y0 = Math.max(0, Math.floor(Math.min(...y)) - 2), y1 = Math.min(TEX - 1, Math.ceil(Math.max(...y)) + 2);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const k = yy * TEX + xx; if (has[k] === 1) continue;
        const a = ((y[1] - y[2]) * (xx + .5 - x[2]) + (x[2] - x[1]) * (yy + .5 - y[2])) / den, b = ((y[2] - y[0]) * (xx + .5 - x[2]) + (x[0] - x[2]) * (yy + .5 - y[2])) / den, c = 1 - a - b;
        const inside = a >= 0 && b >= 0 && c >= 0; if (!inside && (has[k] || a < -.3 || b < -.3 || c < -.3)) continue;
        for (let q = 0; q < 6; q++) map[k * 6 + q] = a * val[0][q] + b * val[1][q] + c * val[2][q];
        has[k] = inside ? 1 : 2;
      }
    }
    return { map, has };
  }

  /**
   * 통 모양 재단: 부풀린 몸(src)을 axis 방향으로 잘라 단면 반지름을 구하고, 천이 아래로 떨어지는 형태의 깔끔한 통 메쉬를 만든다.
   * first row 는 src 단면과 정확히 이어진다.
   */
  _tube(src, use, { o, axis, s0, s1, rows, cols, drop, grow = 9, adjust, uv, arm = 0, center = false }) {
    const P = src.attributes.position, I = src.index, u = new THREE.Vector3(), w = new THREE.Vector3();
    u.crossVectors(new THREE.Vector3(0, 0, 1), axis).normalize(); w.crossVectors(axis, u).normalize();
    const X = new Float32Array(P.count), Y = new Float32Array(P.count), S = new Float32Array(P.count), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(o); X[i] = v.dot(u); Y[i] = v.dot(w); S[i] = v.dot(axis); }
    const tris = []; for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (use(a) && use(b) && use(c)) tris.push([a, b, c]); }
    let prev = null, pc = null; const R = [], C = [];
    for (let r = 0; r <= rows; r++) {
      const s = s0 + (s1 - s0) * r / rows, seg = [];
      for (const T of tris) { const pt = []; for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3], da = S[a] - s, db = S[b] - s; if (da * db < 0) { const q = da / (da - db); pt.push(X[a] + (X[b] - X[a]) * q, Y[a] + (Y[b] - Y[a]) * q); } } if (pt.length === 4) seg.push(pt); }
      let cx = 0, cy = 0;
      if (center && seg.length) { let mx = 1e9, Mx = -1e9, my = 1e9, My = -1e9; for (const q of seg) { mx = Math.min(mx, q[0], q[2]); Mx = Math.max(Mx, q[0], q[2]); my = Math.min(my, q[1], q[3]); My = Math.max(My, q[1], q[3]); } cx = (mx + Mx) / 2; cy = (my + My) / 2; if (pc) { cx = cx * .5 + pc[0] * .5; cy = cy * .5 + pc[1] * .5; } } else if (pc) [cx, cy] = pc;
      let rad = new Float32Array(cols);
      for (let c = 0; c < cols; c++) { const a = c / cols * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); for (const q of seg) { const ax = q[0] - cx, ay = q[1] - cy, ex = q[2] - q[0], ey = q[3] - q[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = (ax * ey - ay * ex) / den, k = (ax * dy - ay * dx) / den; if (t > 0 && k >= -.02 && k <= 1.02) rad[c] = Math.max(rad[c], t); } }
      for (let c = 0; c < cols; c++) if (!rad[c]) rad[c] = prev ? prev[c] : .05;
      if (prev) { const ds = Math.abs(s1 - s0) / rows; for (let c = 0; c < cols; c++) rad[c] = Math.min(Math.max(rad[c], prev[c] - drop * ds), prev[c] + grow * ds); for (let it = 0; it < 3; it++) { const q = rad.slice(); for (let c = 0; c < cols; c++) rad[c] = Math.max(q[c] * .75 + (q[(c + 1) % cols] + q[(c + cols - 1) % cols]) * .125, q[c] - .003); } }
      prev = rad; pc = [cx, cy]; R.push(rad); C.push(pc);
    }
    const n = (rows + 1) * (cols + 1), pos = new Float32Array(n * 3), uvs = new Float32Array(n * 2), ar = new Float32Array(n).fill(arm ? 1 : 0), at = new Float32Array(n), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), idx = [];
    const GI = this.geoY.attributes.skinIndex, GW = this.geoY.attributes.skinWeight, BP = this.geoY.attributes.position, cand = []; for (let i = 0; i < BP.count; i++) if (use(i)) cand.push(i);
    for (let r = 0; r <= rows; r++) {
      const s = s0 + (s1 - s0) * r / rows, row = [];
      for (let c = 0; c <= cols; c++) {
        const i = r * (cols + 1) + c, a = c / cols * Math.PI * 2, f = r / rows, rd = Math.max(.02, R[r][c % cols] + (r ? adjust(f, Math.cos(a), Math.sin(a), s) : 0));
        v.copy(o).addScaledVector(axis, s).addScaledVector(u, C[r][0] + Math.cos(a) * rd).addScaledVector(w, C[r][1] + Math.sin(a) * rd);
        pos.set([v.x, v.y, v.z], i * 3); uvs.set([uv[0] + (uv[2] - uv[0]) * c / cols, uv[1] + (uv[3] - uv[1]) * f], i * 2); at[i] = arm ? s / arm : 0; row.push(v.clone());
        if (r < rows && c < cols) { const b = i + cols + 1; idx.push(i, i + 1, b, b, i + 1, b + 1); }
      }
      for (let c = 0; c <= cols; c++) { // 가까운 몸 정점들의 뼈 가중치를 부드럽게 섞음
        const i = r * (cols + 1) + c, q = row[c % cols], near = new Map(); const best = [];
        for (const k of cand) { const d = (BP.getX(k) - q.x) ** 2 + ((BP.getY(k) - q.y) ** 2) * 2 + (BP.getZ(k) - q.z) ** 2; if (best.length < 10 || d < best[best.length - 1][0]) { best.push([d, k]); best.sort((x, y) => x[0] - y[0]); if (best.length > 10) best.pop(); } }
        for (const [d, k] of best) { const z = 1 / (d + 4e-4); for (let e = 0; e < 4; e++) { const b = GI.getComponent(k, e), ww = GW.getComponent(k, e) * z; if (ww) near.set(b, (near.get(b) || 0) + ww); } }
        const top = [...near].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, y) => x + y[1], 0) || 1; top.forEach(([b, ww], e) => { si[i * 4 + e] = b; sw[i * 4 + e] = ww / sum; });
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, arr, z] of [['position', pos, 3], ['uv', uvs, 2], ['arm', ar, 1], ['armT', at, 1], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(arr, z));
    g.setIndex(idx); g.computeVertexNormals();
    // 바깥을 향하는지 확인
    const N = g.attributes.normal, mid = Math.floor(rows / 2) * (cols + 1); v.copy(o).addScaledVector(axis, s0 + (s1 - s0) * .5).addScaledVector(u, C[rows >> 1][0]).addScaledVector(w, C[rows >> 1][1]);
    const out = new THREE.Vector3().fromBufferAttribute(g.attributes.position, mid).sub(v); if (out.dot(new THREE.Vector3().fromBufferAttribute(N, mid)) < 0) { const A = g.index.array; for (let i = 0; i < A.length; i += 3) { const t = A[i + 1]; A[i + 1] = A[i + 2]; A[i + 2] = t; } }
    return smoothNormals(g);
  }

  // ── 옷 재단 규칙 ─────────────────────────────
  _cut(p, fit) {
    const J = this.j, female = this.presetKey === 'female';
    if (p.type === 'pants') {
      return { pants: true, waist: J.pelvis.y + .015, hem: .045, ease: (p.style === 'plain' ? .005 : .011) + fit * .004, flare: p.style === 'plain' ? .006 : .02 };
    }
    const S = { plain: { hem: .02, sleeve: .34, ease: .009, cuff: .01, neck: .012 }, tee: { hem: .06, sleeve: .46, ease: .015, cuff: .022, neck: .012 }, hoodie: { hem: .085, sleeve: .97, ease: .026, cuff: .008, neck: .016 }, jacket: { hem: .075, sleeve: .965, ease: .025, cuff: .012, neck: .018 }, shirt: { hem: .1, sleeve: .965, ease: .022, cuff: .011, neck: .015 }, sweat: { hem: .085, sleeve: .97, ease: .024, cuff: .008, neck: .012 } }[p.style] || { hem: .06, sleeve: .46, ease: .015, cuff: .02, neck: .012 };
    return { hem: J.pelvis.y - S.hem - fit * .016 + (female ? .01 : 0), sleeve: S.sleeve + (S.sleeve < .9 ? fit * .025 : Math.min(0, fit * .02)), ease: S.ease + fit * .0055, cuff: S.cuff + fit * .003, neck: S.neck };
  }

  _shell(p, fit) {
    const g = this.geoY, P = g.attributes.position, A = this.an, c = this._cut(p, fit), J = this.j;
    const geo = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) geo.setAttribute(k, g.attributes[k].clone());
    geo.setIndex(this.baseIndex.clone());
    geo.setAttribute('arm', new THREE.BufferAttribute(A.arm, 1)); geo.setAttribute('armT', new THREE.BufferAttribute(A.armT, 1));
    const pos = geo.attributes.position, field = new Float32Array(A.count), isPants = !!c.pants, armLen = J.arm.distanceTo(J.hand);
    const yJoin = J.neck.y - .275, tJoin = .3, yLeg = J.pelvis.y - .14; // 이 아래는 통 재단으로 대체
    for (let i = 0; i < A.count; i++) {
      const y = P.getY(i), k = A.id[i] * 3, armed = A.arm[i] > .45;
      let f, off;
      if (isPants) {
        f = Math.min(armed || A.arm[i] > .25 ? -1 : 1, c.waist - y, y - yLeg + .008);
        const leg = smooth(J.pelvis.y - .1, .1, y); off = (c.ease + c.flare * leg) * smooth(J.pelvis.y + .02, J.pelvis.y - .13, y) + .003;
        if (A.foot[i] > .5) off += .012;
      } else if (armed) {
        f = (tJoin + .015 - A.armT[i]) * .5; off = c.ease * .8 + c.cuff * smooth(c.sleeve * .4, c.sleeve, A.armT[i]);
        if (c.sleeve > .9) off = c.ease * .85 - .012 * smooth(c.sleeve - .07, c.sleeve, A.armT[i]) + .006 * smooth(c.sleeve - .2, c.sleeve - .08, A.armT[i]) * (1 - smooth(c.sleeve - .07, c.sleeve, A.armT[i]));
      } else {
        f = y - yJoin + .008; const nk = smooth(J.neck.y - .09, J.neck.y - .005, y); off = c.ease * (1 - nk) + c.neck * .35 * nk;
        off += .006 * smooth(c.hem + .25, c.hem + .07, y) - (p.style === 'hoodie' || p.style === 'sweat' ? .009 * smooth(c.hem + .07, c.hem, y) : 0);
      }
      field[i] = f;
      const mix = isPants ? .75 : armed ? .6 : .85;
      const w = [0, 1, 2].map((q) => pos.getComponent(i, q) * (1 - mix) + A.soft[k + q] * mix);
      const px = P.getX(i), pz = P.getZ(i), fold = off > .008 ? fbm(px * 13 + 5, y * 9 + pz * 6, 2) * .0045 : 0;
      pos.setXYZ(i, w[0] + A.normal.getX(i) * (off + fold), w[1] + A.normal.getY(i) * (off + fold) * .6, w[2] + A.normal.getZ(i) * (off + fold));
    }
    // 다듬느라 줄어든 부분이 몸 안으로 파고들지 않게 최소 간격 확보
    for (let i = 0; i < A.count; i++) {
      const nx = A.normal.getX(i), ny = A.normal.getY(i), nz = A.normal.getZ(i), d = (pos.getX(i) - P.getX(i)) * nx + (pos.getY(i) - P.getY(i)) * ny + (pos.getZ(i) - P.getZ(i)) * nz, min = isPants ? .004 : .007;
      if (d < min) pos.setXYZ(i, pos.getX(i) + nx * (min - d), pos.getY(i) + ny * (min - d), pos.getZ(i) + nz * (min - d));
    }
    smoothNormals(geo);
    const tubes = [], wr = (f, a, b, amp) => fbm(a * 2.2 + f * 3, b * 2.2 + f * 2, 2) * amp;
    if (isPants) {
      for (const q of [0, 1]) {
        const sg = q ? -1 : 1, use = (i) => P.getX(i) * sg > .004 && A.arm[i] < .2 && P.getY(i) < J.pelvis.y + .05 && !(A.foot[i] > .6 && P.getY(i) < .09);
        tubes.push(this._tube(geo, use, { o: new THREE.Vector3(0, 0, 0), axis: new THREE.Vector3(0, 1, 0), s0: yLeg, s1: c.hem, rows: 34, cols: 40, drop: p.style === 'plain' ? .1 : .035, center: true, uv: q ? [.5, 0, 1, 1] : [0, 0, .5, 1], adjust: (f, a, b) => wr(f, a * 1.5 + q * 5, b * 1.5, .004) * smooth(0, .2, f) + fbm(a * 1.4 + q * 4, f * 26 + b, 2) * .007 * smooth(.68, .95, f) }));
      }
    } else {
      const ribbed = p.style === 'hoodie' || p.style === 'sweat', body = (i) => A.arm[i] < .3 && P.getY(i) > J.pelvis.y - .2;
      tubes.push(this._tube(geo, body, { o: new THREE.Vector3(0, 0, J.pelvis.z), axis: new THREE.Vector3(0, 1, 0), s0: yJoin, s1: c.hem, rows: 26, cols: 72, drop: .06, uv: [0, 0, 1, .5], adjust: (f, a, b) => .01 * smooth(.2, .8, f) + wr(f, a, b, .009) * smooth(0, .3, f) + fbm(a * 5, b * 5 + f, 2) * .006 * smooth(.3, 1, f) - (ribbed ? .017 * smooth(.86, .94, f) : 0) + (ribbed ? .006 * smooth(.6, .84, f) * (1 - smooth(.86, .93, f)) : 0) }));
      for (const q of [0, 1]) {
        const sg = q ? -1 : 1, O = J.arm.clone(); O.x *= sg; const dir = J.hand.clone().sub(J.arm).normalize(); dir.x *= sg; const long = c.sleeve > .9;
        tubes.push(this._tube(geo, (i) => P.getX(i) * sg > 0 && A.arm[i] > .5, { o: O, axis: dir, s0: tJoin * armLen, s1: c.sleeve * armLen, rows: long ? 32 : 12, cols: 36, drop: long ? .05 : .04, grow: .06, center: true, arm: armLen, uv: q ? [.5, .5, 1, 1] : [0, .5, .5, 1], adjust: (f, a, b) => (long ? fbm(f * 13 + a * .8, b * 1.2 + q * 9, 2) * .006 * smooth(0, .2, f) - (ribbed ? .011 : .004) * smooth(.84, .92, f) : smooth(0, 1, f) * c.cuff * .35) }));
      }
    }
    const group = new THREE.Group(); this.body.parent.add(group);
    const add = (g, map, normal) => {
      const mat = fabric(0xffffff, { tint: p.color }); mat.side = THREE.DoubleSide; mat.map = map;
      if (normal && this.bodyMat.normalMap) { mat.normalMap = this.bodyMat.normalMap; mat.normalScale.copy(this.bodyMat.normalScale).multiplyScalar(.2); }
      const m = new THREE.SkinnedMesh(g.applyMatrix4(this.toLocal), mat);
      m.position.copy(this.body.position); m.quaternion.copy(this.body.quaternion); m.scale.copy(this.body.scale); group.add(m); m.updateMatrixWorld(true);
      m.bind(this.body.skeleton, this.body.bindMatrix); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    };
    const upper = clipGeometry(geo, field), low = mergeGeometries(tubes);
    const mapA = this._paint(p, c, this._posMap(upper)), mapB = this._paint(p, c, this._posMap(low));
    add(upper, mapA, true); add(low, mapB, false);
    return group;
  }

  // 옷 텍스처: 몸 좌표계에서 원단·봉제선·주름·프린트를 계산해 그린다
  _paint(p, c, { map, has }) {
    const J = this.j, canvas = document.createElement('canvas'); canvas.width = canvas.height = TEX;
    const g = canvas.getContext('2d'), im = g.createImageData(TEX, TEX), d = im.data;
    const col = new THREE.Color(p.color).getRGB({}, THREE.SRGBColorSpace), base = [col.r * 255, col.g * 255, col.b * 255];
    const st = p.type === 'pants' ? 'pants' : p.style, plain = p.style === 'plain';
    const ln = (v, at, w) => Math.max(0, 1 - Math.abs(v - at) / w); // 선
    // 프린트: 가슴 좌표(x,y)에 투영
    let pr = null; const PW = 512; const real = !!p.image, photo = p.photo && photoSampler(p, c, J, map, has);
    const top = J.neck.y, pw = st === 'tee' ? .25 : .2, py = top - (st === 'tee' ? .19 : .22);
    if (!real && (st === 'tee' || st === 'hoodie')) { const pc = document.createElement('canvas'); pc.width = pc.height = PW; const q = pc.getContext('2d', { willReadFrequently: true }); q.translate(PW / 2, PW / 2); drawPrint(q, p, PW * .96); pr = q.getImageData(0, 0, PW, PW).data; }
    for (let k = 0; k < TEX * TEX; k++) {
      if (!has[k]) continue;
      const m = k * 6, x = map[m], y = map[m + 1], z = map[m + 2], front = map[m + 3] > 0, arm = map[m + 4] > .45, t = map[m + 5], ax = Math.abs(x), an = Math.atan2(z, ax < 1e-5 ? 1e-5 : x);
      let s = 1, over = null;
      if (photo) { // 실제 상품 사진을 그대로 입힘. 봉제선·무늬는 사진에 이미 있으므로 옅은 주름만 더한다
        s += fbm(x * 11 + z * 5 + 3, y * 10 + ax * 9, 3) * .1; const q = photo(k); for (let e = 0; e < 3; e++) d[k * 4 + e] = q[e] * s; d[k * 4 + 3] = 255; continue;
      }
      s += fbm(x * 11 + z * 5 + 3, y * 10 + ax * 9, 3) * .16 + (Math.random() - .5) * .05; // 주름 음영 + 원단 결
      if (st === 'pants') {
        const lx = ax - .095; s += fbm(lx * 22, y * 24, 2) * .12 * smooth(.35, .06, y);
        s -= ln(y, c.hem + .028, .0025) * .28; s -= ln(y, c.waist - .04, .003) * .3;
        if (!plain) {
          const side = ax > .115, py2 = y; // 옆선 카고 포켓
          if (side && py2 < .66 && py2 > .46) { const zr = Math.abs(z - .0); if (zr < .085) { s += .035; s -= Math.max(ln(py2, .465, .004), ln(zr, .082, .004), ln(py2, .612, .004)) * .4; if (py2 > .612) s += .05; } }
          if (front) s -= ln(x, 0, .002) * (y > J.pelvis.y - .06 ? .4 : 0);
        }
      } else if (arm) {
        s += Math.sin(t * 60 + fbm(x * 9, z * 30, 2) * 5) * .035 * smooth(.2, .6, t);
        if (st === 'hoodie' && t > c.sleeve - .085) { s -= .05 + (Math.sin(Math.atan2(z, y) * 260) * .5 + .5) * .16; s -= ln(t, c.sleeve - .085, .006) * .3; }
        else s -= ln(t, c.sleeve - (st === 'jacket' ? .1 : .045), .005) * .3;
        if (!plain) s -= ln(t, .03, .008) * .18;
      } else {
        s -= smooth(.13, .2, ax) * .06;
        if (st === 'hoodie') {
          if (y < c.hem + .062) s -= .04 + (Math.sin(an * 190) * .5 + .5) * .16;
          s -= ln(y, c.hem + .062, .003) * .35;
          if (front) {
            const b0 = c.hem + .07, b1 = b0 + .155, hw = y > b0 + .075 ? .15 - (y - b0 - .075) * .75 : .15;
            if (y > b0 && y < b1) { if (ax < hw) s += .045; s -= Math.max(ln(ax, hw, .004), ln(y, b1 - .002, .004) * (ax < hw ? 1 : 0)) * .42; }
            for (const q of [-1, 1]) if (y < top - .035 && y > top - .16 && Math.abs(x - q * .035) < .0042) { s = 1.15 - Math.abs(x - q * .035) * 60; over = [233, 229, 220]; }
          }
        } else {
          s -= Math.max(ln(y, c.hem + .022, .002), ln(y, c.hem + .027, .0015)) * .25;
          const nd = Math.hypot(x, (y - top) * 1.0, z - J.neck.z); if (st !== 'jacket' && !plain && nd < .1) s += .05 - ln(nd, .1, .003) * .4;
        }
        if (st === 'jacket') {
          s -= ln(y, top - .12, .002) * .28;
          if (front) {
            s -= Math.max(ln(x, .02, .0022), ln(x, -.02, .0016)) * .45;
            const bt = (top - .09 - y) / .085, bi = Math.round(bt); if (bi >= 0 && bi < 6 && Math.hypot(x, (bt - bi) * .085) < .0065) { over = [196, 180, 148]; s = 1.02; }
            const cy = top - .155, cx = ax - .095; if (Math.abs(cx) < .055 && y < cy && y > cy - .125) { s += .04; s -= Math.max(ln(Math.abs(cx), .053, .003), ln(y, cy - .123, .003), ln(y, cy - .035 - (.055 - Math.abs(cx)) * .25, .003)) * .42; }
          }
        }
        if (pr && front) { const u = Math.round((x / pw + .5) * PW), v = Math.round((.5 - (y - py) / pw) * PW); if (u >= 0 && v >= 0 && u < PW && v < PW) { const q = (v * PW + u) * 4, a = pr[q + 3] / 255; if (a > 0) over = base.map((b, e) => b * (1 - a) + pr[q + e] * a); } }
      }
      const src = over || base; s = Math.max(.3, s);
      d[k * 4] = src[0] * s; d[k * 4 + 1] = src[1] * s; d[k * 4 + 2] = src[2] * s; d[k * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(canvas); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
  }

  wear(p, fit = 0) {
    this.worn[p.type] = p; this.fit[p.type] = fit;
    this._dress(p.type); this._hideCovered(); this.applyLayer();
  }
  takeOff(type) { this.worn[type] = null; this.fit[type] = 0; this._dress(type); this._hideCovered(); this.applyLayer(); }

  _dress(type) {
    if (type === 'cap' && this.shells) for (const o of this.shells) o.visible = !this.worn.cap;
    for (const o of this.parts[type] || []) { o.removeFromParent(); o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (m.isSkinnedMesh) { m.material.map?.dispose(); m.material.dispose(); } } }); }
    const p = this.worn[type] || BASIC[type], out = this.parts[type] = []; if (!p) return;
    const fit = this.fit[type] || 0, J = this.j;
    if (type === 'top' || type === 'pants') {
      const s = this._shell(p, fit); out.push(s);
      if (type === 'top' && p.style === 'hoodie') out.push(this._attach(this._hood(p), 'spine', new THREE.Vector3(0, J.neck.y, J.neck.z)));
      if (type === 'top' && (p.style === 'jacket' || p.style === 'shirt')) out.push(this._attach(this._collar(p), 'spine', new THREE.Vector3(0, J.neck.y, J.neck.z)));
    } else if (type === 'shoes') {
      for (const k of ['l', 'r']) {
        const f = J[k + 'Foot'], toe = J[k + 'Toe'], sh = buildShoe(p), a = Math.atan2(toe.x - f.x, toe.z - f.z);
        if (k === 'l') sh.scale.x = -1; const z = this.preset.modelHeight < 1.75 ? .86 : .97; sh.scale.multiplyScalar(z); sh.rotation.y = a;
        const c = new THREE.Vector3(f.x, 0, f.z).add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(.062 * z));
        sh.traverse((o) => { if (o.isMesh && k === 'l') o.material.side = THREE.DoubleSide; });
        out.push(this._attach(sh, k + 'Foot', c));
      }
    } else if (type === 'cap') {
      const c = buildCap(p); c.scale.set(...this.preset.cap.scale); c.rotation.x = this.preset.cap.tilt;
      out.push(this._attach(c, 'head', new THREE.Vector3(0, J.head.y + this.preset.cap.y, J.head.z + this.preset.cap.z)));
    } else if (type === 'bag') {
      if (p.photo) { // 사진 가방: 끈째로 어깨에 멘다
        const b = buildBag(p), h = new THREE.Box3().setFromObject(b); b.position.y = -h.max.y; const o = new THREE.Group(); o.add(b); o.rotation.set(0, Math.PI / 2 - .15, 0); const t = new THREE.Group(); t.rotation.z = .2; t.add(o);
        out.push(this._attach(t, 'spine', new THREE.Vector3(.135, J.neck.y + .005, J.neck.z + .01))); return;
      }
      const b = buildBag(p, { strap: false }); b.scale.setScalar(.82); b.rotation.set(0, .75, 0);
      out.push(this._attach(b, 'pelvis', new THREE.Vector3(.2, J.pelvis.y - .02, .12)));
      out.push(this._strap(p));
    }
  }

  // 크로스백 끈: 몸통을 비스듬히 감싸는 띠
  _strap(p) {
    const J = this.j, P = this.geoY.attributes.position, pts = [], rad = [], dirs = [], A = this.an;
    const a = new THREE.Vector3(.17, J.pelvis.y + .05, .02), b = new THREE.Vector3(-.085, J.neck.y - .035, J.neck.z + .01), ax = b.clone().sub(a).normalize(), side = new THREE.Vector3(0, 0, 1), cen = a.clone().add(b).multiplyScalar(.5);
    const L = a.distanceTo(b) / 2;
    for (let i = 0; i < 40; i++) { // 중심에서 각도별로 몸 표면까지의 거리를 구해 그 바깥을 지난다
      const t = i / 40 * Math.PI * 2, dir = ax.clone().multiplyScalar(Math.cos(t)).addScaledVector(side, Math.sin(t));
      const nrm = new THREE.Vector3().crossVectors(ax, side).normalize(); let r = 0;
      for (let k = 0; k < P.count; k++) { if (A.arm[k] > .3) continue; const v = new THREE.Vector3().fromBufferAttribute(P, k).sub(cen); if (Math.abs(v.dot(nrm)) > .035) continue; const l = v.length(); if (l > L * 1.25) continue; if (v.dot(dir) / (l || 1) > .97) r = Math.max(r, l); }
      rad.push(r || L); dirs.push(dir);
    }
    for (let it = 0; it < 14; it++) { const q = rad.slice(); for (let i = 0; i < 40; i++) rad[i] = Math.max(it < 3 ? q[i] : 0, (q[(i + 39) % 40] + q[i] * 2 + q[(i + 1) % 40]) / 4); }
    for (let i = 0; i < 40; i++) pts.push(cen.clone().addScaledVector(dirs[i], rad[i] + (this.worn.top && this.worn.top.style !== 'tee' ? .052 : .038)));
    const s = new THREE.Shape(); s.moveTo(-.0016, -.016); s.lineTo(.0016, -.016); s.lineTo(.0016, .016); s.lineTo(-.0016, .016);
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 90, .007, 8, true);
    const m = new THREE.Mesh(geo, fabric(new THREE.Color(p.color).multiplyScalar(.7))); m.castShadow = true;
    return this._attach(m, 'spine', new THREE.Vector3());
  }

  // 등 뒤로 넘긴 후드
  _hood(p) {
    const g = new THREE.Group(), pos = [], idx = [], nu = 48, nv = 18;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * Math.PI * 2, v = j / nv * Math.PI * 2, back = Math.max(0, -Math.cos(u)), R = .088 + back * .012, r = .021 + back * .034;
      const n = fbm(Math.sin(u) * 4 + 5, Math.cos(v) * 1.6 + u, 2) * .006, rr = r + n;
      pos.push(Math.sin(u) * (R + Math.cos(v) * rr), Math.sin(v) * rr * (1 + back * .9) - back * .028 - Math.max(0, Math.cos(u)) * .034 - .008, Math.cos(u) * (R * .86 + Math.cos(v) * rr) - .004);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); smoothNormals(geo);
    const mat = fabric(p.color); mat.side = THREE.DoubleSide; const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return g;
  }
  _collar(p) {
    const pos = [], uv = [], idx = [], nu = 40, nv = 6;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = (i / nu - .5) * 5.3 + Math.PI, v = j / nv, f = Math.max(0, Math.cos(u)), stand = Math.sin(v * Math.PI * .95);
      const R = .068 + v * .036 + f * .012 * v; // 세웠다가 바깥으로 접힌 깃
      pos.push(Math.sin(u) * R, .012 + stand * .03 - v * .022 - f * (.028 + v * .035), Math.cos(u) * R * .95); uv.push(i / nu * 1.6, .1 + v * .25);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); smoothNormals(geo);
    const mat = fabric(new THREE.Color(p.color).multiplyScalar(.93)); mat.side = THREE.DoubleSide; if (p.photo?.patterned) { mat.color.set(0xffffff); mat.map = p.photo.swatch; } const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
  }

  // 바인드 포즈의 모델 좌표(at)에 있는 물건을 뼈에 고정
  _attach(obj, boneKey, at) {
    const h = new THREE.Group();
    this.boneInv[boneKey].clone().multiply(new THREE.Matrix4().makeTranslation(at.x, at.y, at.z)).decompose(h.position, h.quaternion, h.scale);
    h.add(obj); this.bones[boneKey].add(h);
    h.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return h;
  }

  // 옷에 완전히 덮인 몸 부분은 그리지 않음 → 움직일 때 살이 옷을 뚫고 나오지 않음
  _hideCovered() {
    const A = this.an, P = this.geoY.attributes.position, top = this._cut(this.worn.top || BASIC.top, this.fit.top || 0), J = this.j, I = this.baseIndex, idx = [];
    const hid = (i) => { const y = P.getY(i); if (A.foot[i] > .35 && y < .13) return true; if (A.arm[i] > .45) return A.armT[i] < top.sleeve - .07; if (A.arm[i] > .2) return y < J.neck.y - .05; return y < J.neck.y - .075; };
    for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (!(hid(a) && hid(b) && hid(c))) idx.push(a, b, c); }
    if (!this.ownBody) { this.body.geometry = this.body.geometry.clone(); this.ownBody = true; }
    this.body.geometry.setIndex(idx);
  }

  // ── 얼굴·피부·머리 ─────────────────────────────
  /** look: { hair: 머리색 | null(원본), skin: [r,g,b] 피부색 | null(원본) } */
  setLook({ hair = null, skin = null }) {
    const S = 1024, src = (this.srcHead ||= this._retouch(this.headMat.map.image, S)), female = this.presetKey === 'female';
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, S, S);
    const im = g.getImageData(0, 0, S, S), d = im.data, lum = (i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
    // 볼 주변 평균 = 원래 피부색
    const ref = [0, 0, 0]; let n = 0;
    for (const u of [.4, .6]) for (let y = .33 * S | 0; y < .4 * S; y++) for (let x = (u - .03) * S | 0; x < (u + .03) * S; x++) { const i = (y * S + x) * 4; for (let k = 0; k < 3; k++) ref[k] += d[i + k]; n++; }
    const ratio = ref.map((v, k) => (skin ? THREE.MathUtils.clamp(skin[k] / (v / n), .3, 1.6) : 1));
    const hairMask = this._hairMask(d, S, female), hc = hair == null ? null : new THREE.Color(hair).getRGB({}, THREE.SRGBColorSpace);
    let hl = 0, hn = 0; for (let k = 0; k < S * S; k += 7) if (hairMask[k] > .9) { hl += lum(k * 4); hn++; } hl = hl / hn || 100;
    const back = female ? this._backUV(S) : null; // 뒷머리가 쓰는 텍스처 칸은 눈·치아 칸과 겹쳐도 머리카락으로 칠한다
    for (let k = 0; k < S * S; k++) {
      const i = k * 4, u = k % S / S, v = (k / S | 0) / S, h = hairMask[k], special = !(back && back[k]) && (v > .6 && u < .135 + (v - .6) * .33 || v > .838 && Math.hypot(u - .27, v - .93) < .088);
      if (special) { // 눈동자: 짙은 갈색으로
        const e = Math.hypot(u - .2635, v - .932); if (hc && e < .019) { const l = lum(i) / 255; if (l < .72) { d[i] = l * 120; d[i + 1] = l * 78; d[i + 2] = l * 52; } }
        continue;
      }
      const l = lum(i), sk = [0, 1, 2].map((q) => d[i + q] * ratio[q]);
      const hh = hc ? [hc.r, hc.g, hc.b].map((q) => q * 255 * (.35 + .65 * (l / hl) ** 1.25)) : [d[i], d[i + 1], d[i + 2]];
      for (let q = 0; q < 3; q++) d[i + q] = sk[q] * (1 - h) + hh[q] * h;
    }
    g.putImageData(im, 0, 0);
    const old = this.headTex; this.headTex = new THREE.CanvasTexture(c); this.headTex.flipY = false; this.headTex.colorSpace = THREE.SRGBColorSpace; this.headTex.anisotropy = 8;
    this.headMat.map = this.headTex; this.headMat.needsUpdate = true; old?.dispose();
    if (this.shells) {
      if (!this.hairU.mask.value) { const b = new Uint8Array(S * S * 4); for (let k = 0; k < S * S; k++) b[k * 4] = hairMask[k] * 255; const t = new THREE.DataTexture(b, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.hairU.mask.value = t; }
      for (const o of this.shells) { const had = !!o.material.map; o.material.map = this.headTex; if (!had) o.material.needsUpdate = true; }
    }
    if (!this.headMat.sheenColorMap) { // 피부 광택은 머리카락에 적용하지 않음
      const b = new Uint8Array(S * S * 4); for (let k = 0; k < S * S; k++) b[k * 4] = b[k * 4 + 1] = b[k * 4 + 2] = 255 * (1 - hairMask[k]); const t = new THREE.DataTexture(b, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.headMat.sheenColorMap = t; this.headMat.needsUpdate = true;
    }
    if (!this.headMat.roughnessMap) { // 부위별 광택: 눈은 촉촉하게, 입술·콧등은 약간, 머리카락은 매트하게
      const q = document.createElement('canvas'); q.width = q.height = 512; const r = q.getContext('2d'), spot = (x, y, rx, ry, v) => { r.filter = 'blur(7px)'; r.fillStyle = `rgb(0,${v * 255 | 0},0)`; r.beginPath(); r.ellipse(x * 512, y * 512, rx * 512, ry * 512, 0, 0, 7); r.fill(); };
      r.fillStyle = 'rgb(0,140,0)'; r.fillRect(0, 0, 512, 512); spot(.5, .3, .022, .06, .45); spot(.5, .21, .07, .03, .48); spot(.5, .407, .045, .02, .38); r.filter = 'none'; r.fillStyle = 'rgb(0,20,0)'; r.fillRect(0, .6 * 512, .36 * 512, .4 * 512);
      const t = new THREE.CanvasTexture(q); t.flipY = false; this.headMat.roughnessMap = t; this.headMat.needsUpdate = true;
    }
    this._styleHair();
    // 손·목: 같은 비율로
    const lin = ratio.map((r) => r ** 2.2); this.bodyMat.color.setRGB(...lin);
    if (this.hairMat?.map) { // 머리 가닥(긴 머리 위에 덧댄 층)도 같은 색으로: 밝기만 남기고 색을 입힌다
      const img = (this.cardSrc ||= this.hairMat.map.image), w = Math.min(1024, img.width), hgt = Math.min(1024, img.height), q = document.createElement('canvas'); q.width = w; q.height = hgt;
      const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, hgt);
      if (hc) { const m = x.getImageData(0, 0, w, hgt), e = m.data; let sum = 0, cnt = 0; for (let k = 0; k < e.length; k += 28) if (e[k + 3] > 128) { sum += .299 * e[k] + .587 * e[k + 1] + .114 * e[k + 2]; cnt++; } const avg = sum / cnt || 60;
        for (let k = 0; k < e.length; k += 4) { const l = (.299 * e[k] + .587 * e[k + 1] + .114 * e[k + 2]) / avg, f = .35 + .65 * Math.min(2.2, l) ** 1.25; e[k] = Math.min(255, hc.r * 255 * f); e[k + 1] = Math.min(255, hc.g * 255 * f); e[k + 2] = Math.min(255, hc.b * 255 * f); } x.putImageData(m, 0, 0); }
      const o = this.hairMat.map, t = new THREE.CanvasTexture(q); t.flipY = o.flipY; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = o.wrapS; t.wrapT = o.wrapT; t.anisotropy = 8; this.hairMat.map = t; this.hairMat.color.set(0xffffff); this.hairMat.needsUpdate = true; if (o.image !== this.cardSrc) o.dispose();
    }
  }

  // 얼굴형 다듬기: 뼈대의 눈·코·입 위치를 기준으로 눈은 또렷하게, 코와 턱선은 갸름하게
  _sculptFace() {
    const g = this.head.geometry = this.head.geometry.clone(), P = g.attributes.position, M = this.head.matrixWorld, I = M.clone().invert(), v = new THREE.Vector3(), f = this.preset.face;
    const at = (n) => this.model.getObjectByName('Bip01_' + n).getWorldPosition(new THREE.Vector3()), eL = at('LEye'), eR = at('REye'), nose = at('MNose'), mL = at('LMouthCorner'), mR = at('RMouthCorner');
    const E = eL.distanceTo(eR), eyeY = (eL.y + eR.y) / 2, cx = (eL.x + eR.x) / 2, mouthY = (mL.y + mR.y) / 2, front = mL.z, chinY = mouthY - (eyeY - mouthY) * .68, bell = (d) => (d >= 1 ? 0 : (1 - d * d) ** 2);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); const x0 = v.x - cx, y0 = v.y, z0 = v.z; let x = x0, y = y0, z = z0;
      const low = smooth(eyeY - E * .25, chinY + E * .1, y0) * smooth(chinY - E * .75, chinY - E * .12, y0), fore = smooth(front - E * 2.1, front - E * .9, z0); // 광대 아래 ~ 턱, 목은 그대로
      x *= 1 - f.jaw * low * fore; y += f.chin * E * bell(Math.hypot(x0 / (E * .5), (y0 - chinY) / (E * .55))) * fore;
      const nw = bell(Math.hypot(x0 / (E * .42), (y0 - nose.y) / (E * .5))) * smooth(front - E * .5, front, z0); x *= 1 - f.nose * nw; z -= f.noseOut * E * nw;
      for (const e of [eL, eR]) { const ex = e.x - cx, k = bell(Math.hypot((x0 - ex) / (E * .42), (y0 - e.y) / (E * .34), (z0 - e.z) / (E * .6))); if (k) { x += (x0 - ex) * f.eye * k; y += (y0 - e.y) * f.eye * 1.15 * k + Math.max(0, Math.abs(x0) - E * .5) * f.tilt * k; } }
      const lip = bell(Math.hypot(x0 / (E * .5), (y0 - mouthY) / (E * .26))) * smooth(front - E * .4, front - E * .1, z0); y += (y0 - mouthY) * f.lips * lip + Math.abs(x0) * f.smile * lip;
      v.set(x + cx, y, z).applyMatrix4(I); P.setXYZ(i, v.x, v.y, v.z);
    }
    smoothNormals(g);
  }

  // 피부결 정돈 + 눈썹·속눈썹·입술. 한 번만 계산해 둔다
  _retouch(src, S) {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), female = this.presetKey === 'female'; g.drawImage(src, 0, 0, S, S);
    const b = document.createElement('canvas'); b.width = b.height = S; const q = b.getContext('2d', { willReadFrequently: true }); q.filter = 'blur(9px)'; q.drawImage(c, 0, 0);
    const im = g.getImageData(0, 0, S, S), d = im.data, w = q.getImageData(0, 0, S, S).data, ref = [0, 0, 0]; let n = 0;
    for (const u of [.4, .6]) for (let y = .33 * S | 0; y < .39 * S; y++) for (let x = (u - .03) * S | 0; x < (u + .03) * S; x++) { const i = (y * S + x) * 4; for (let k = 0; k < 3; k++) ref[k] += d[i + k]; n++; } for (let k = 0; k < 3; k++) ref[k] /= n;
    for (let y = .13 * S | 0; y < .78 * S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, du = Math.abs(u - .5), i = (y * S + x) * 4; if (v > .6 && u < .36) continue;
      const face = smooth(.2, .13, du) * smooth(.14, .19, v) * smooth(.6, .5, v), keep = Math.max(smooth(1.35, .9, Math.hypot((du - .0695) / .043, (v - .281) / .026)), smooth(1.4, .9, Math.hypot(du / .055, (v - .407) / .022)), smooth(1.3, .8, Math.hypot(du / .032, (v - .352) / .016)));
      const a = face * (1 - keep); if (a <= 0) continue; const brow = !female && du > .03 && du < .12 && v > .235 && v < .268 ? .5 : 0, even = female ? .3 : .5;
      for (let k = 0; k < 3; k++) { const t = w[i + k] + (d[i + k] - w[i + k]) * (.4 - brow * .3); d[i + k] += ((t + (ref[k] - t) * even) - d[i + k]) * a; }
    }
    g.putImageData(im, 0, 0);
    const soft = (x, y, rx, ry, col, blur) => { g.save(); g.filter = `blur(${S * blur}px)`; g.fillStyle = col; g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, 7); g.fill(); g.restore(); };
    for (const s of [-1, 1]) {
      soft(.5 + s * .105, .35, .03, .018, female ? 'rgba(232,120,112,.2)' : 'rgba(214,120,96,.1)', .016); // 혈색
      const X = (u) => (.5 + s * u) * S, Y = (v) => v * S; g.save(); g.lineCap = 'round';
      if (!female) soft(.5 + s * .066, .2515, .034, .0055, 'rgba(52,36,28,.34)', .0035);
      g.strokeStyle = female ? 'rgba(24,14,12,.9)' : 'rgba(34,22,18,.62)'; g.lineWidth = S * (female ? .0042 : .0028); g.filter = `blur(${S * .0007}px)`; g.beginPath(); g.moveTo(X(.043), Y(.2835)); g.bezierCurveTo(X(.055), Y(.2695), X(.082), Y(.2675), X(.0965), Y(.281)); if (female) g.lineTo(X(.102), Y(.2765)); g.stroke(); // 윗속눈썹 선
      g.filter = 'none'; let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); // 눈썹을 한 올씩
      for (let k = 0; k < (female ? 170 : 420); k++) { const t = rnd(), o = rnd() - .5, x = (female ? .034 : .03) + t * (female ? .076 : .078), arch = (female ? .2475 : .2545) - Math.sin(Math.min(1, t * 1.22) * Math.PI * .62) * (female ? .0115 : .0075) + Math.max(0, t - .72) * .022, th = (female ? .0072 : .0165) * (1 - .66 * t ** 1.7) * Math.min(1, .55 + t * 3), len = .0085 * (1 - t * .25); g.strokeStyle = `rgba(${female ? '46,30,24' : '30,21,17'},${female ? .28 + rnd() * .32 : .2 + rnd() * .3})`; g.lineWidth = S * .00105; g.beginPath(); g.moveTo(X(x), Y(arch + o * th)); g.quadraticCurveTo(X(x + len * .5), Y(arch + o * th - .0035 * (1 - t)), X(x + len), Y(arch + o * th * .7 - .0026 * (1 - t * 1.7))); g.stroke(); }
      g.restore();
    }
    g.save(); g.globalCompositeOperation = 'multiply'; soft(.5, .407, .04, .0135, female ? 'rgba(226,96,104,.5)' : 'rgba(214,128,116,.32)', .005); g.restore();
    return c;
  }

  // 짧은 머리: 두피 위에 얇은 층을 겹쳐 머리카락 결과 부드러운 윤곽을 만든다
  _groomHair() {
    if (this.presetKey === 'female') return;
    const inv = this.head.matrixWorld.clone().invert(), dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(inv), unit = new THREE.Vector3().setFromMatrixScale(inv).x;
    this.hairU = { unit, a: { value: new THREE.Vector4(.42, 1.35, .5, .62) }, b: { value: new THREE.Vector3(.55, 1, .25) }, len: { value: .027 * unit }, mask: { value: null }, strand: { value: strands() }, fwd: { value: dir(0, 0, 1) }, up: { value: dir(0, 1, 0) } }; this.shells = [];
    const N = 26;
    for (let i = 1; i <= N; i++) {
      const m = new THREE.MeshPhysicalMaterial({ roughness: .62, specularIntensity: .16, envMapIntensity: .45 }), h = i / N, U = this.hairU;
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { uA: U.a, uB: U.b, uLen: U.len, uMask: U.mask, uStrand: U.strand, uFwd: U.fwd, uUp: U.up, uH: { value: h } });
        s.vertexShader = 'uniform float uLen, uH; uniform vec4 uA; uniform vec3 uB; uniform vec3 uFwd, uUp; uniform sampler2D uMask;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          { float k = smoothstep(.55, 1., texture2D(uMask, uv).r), top = clamp(dot(normal, uUp), 0., 1.), front = clamp(dot(normal, uFwd), 0., 1.);
            float L = uLen * k * mix(uA.x, uA.y, smoothstep(.05, .8, top)) * (1. + front * uA.z);
            vec3 comb = uFwd * mix(-.35, uB.x, top) - uUp * mix(.8, .0, top) + uUp * front * mix(.15, .5, top) * uB.y + uFwd * front * uB.z; transformed += normal * L * (uH * uA.w) + comb * L * uH * uH * .95; }`);
        s.fragmentShader = 'uniform float uH; uniform sampler2D uMask, uStrand;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          { float k = smoothstep(.55, 1., texture2D(uMask, vMapUv).r); vec4 st = texture2D(uStrand, vMapUv * vec2(2.6, 2.2)); float a = st.r * (.35 + .75 * k) - uH * .93; float w = max(fwidth(a), .02); a = clamp(a / w + .5, 0., 1.) * step(.04, k); if (a < .5) discard;
            diffuseColor.rgb *= mix(.45, 1.5, uH) * (.6 + st.g * .9); }`);
      };
      m.customProgramCacheKey = () => 'hair-shell';
      const o = new THREE.SkinnedMesh(this.head.geometry, m); o.position.copy(this.head.position); o.quaternion.copy(this.head.quaternion); o.scale.copy(this.head.scale); this.head.parent.add(o); o.updateMatrixWorld(true); o.bind(this.head.skeleton, this.head.bindMatrix);
      o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; this.shells.push(o);
    }
  }

  /** 머리 스타일 바꾸기 (HAIR_STYLES 의 키) */
  setHairStyle(key) { if (!HAIR_STYLES[this.presetKey]?.[key] || key === this.hairStyle && this.styled === key) return; this.hairStyle = key; this._styleHair(); }
  _styleHair() {
    const st = HAIR_STYLES[this.presetKey]?.[this.hairStyle]; if (!st || !this.hm) return; this.styled = this.hairStyle;
    if (this.shells) { const U = this.hairU; U.len.value = st.len * U.unit; U.a.value.set(...st.a); U.b.value.set(...st.b); return; }
    // 긴 머리: 가닥 메쉬를 켜고 끄고, 자르는 높이 아래의 머리카락을 그 높이로 말아 올린다
    this.model.traverse((o) => { if (o.isMesh && o.material === this.hairMat) o.visible = st.cards !== false && !this.isMannequin; });
    const g = this.head.geometry, P = g.attributes.position, uv = g.attributes.uv, S = Math.sqrt(this.hm.length), M = this.headM, I = M.clone().invert(), v = new THREE.Vector3();
    this.hairBase ||= P.array.slice(); P.array.set(this.hairBase);
    if (st.cut != null) {
      const cutY = this.j.neck.y + st.cut, cx = this.j.head.x, cz = this.j.head.z - .01;
      for (let i = 0; i < P.count; i++) {
        const m = this.hm[Math.min(S - 1, uv.getY(i) * S | 0) * S + Math.min(S - 1, uv.getX(i) * S | 0)]; if (m < .5) continue;
        v.fromBufferAttribute(P, i).applyMatrix4(M); const below = cutY - v.y; if (below <= 0) continue;
        const k = 1 - .3 * smooth(0, .12, below); v.y = cutY - below * .06; v.x = cx + (v.x - cx) * k; v.z = cz + (v.z - cz) * k; // 끝을 안쪽으로
        v.applyMatrix4(I); P.setXYZ(i, v.x, v.y, v.z);
      }
    }
    P.needsUpdate = true;
  }

  // 머리 뒤쪽(얼굴·눈·입 뒤)에 있는 면이 텍스처에서 차지하는 자리
  _backUV(S) {
    if (this.backUV) return this.backUV;
    const g = this.head.geometry, P = g.attributes.position, uv = g.attributes.uv, ix = g.index, v = new THREE.Vector3(), z0 = this.j.head.z - .012;
    const behind = new Uint8Array(uv.count); for (let i = 0; i < uv.count; i++) behind[i] = v.fromBufferAttribute(P, i).applyMatrix4(this.headM).z < z0 ? 1 : 0;
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round';
    for (let t = 0, n = ix ? ix.count : uv.count; t < n; t += 3) {
      const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, d = ix ? ix.getX(t + 2) : t + 2; if (!(behind[a] && behind[b] && behind[d])) continue;
      x.beginPath(); x.moveTo(uv.getX(a) * S, uv.getY(a) * S); x.lineTo(uv.getX(b) * S, uv.getY(b) * S); x.lineTo(uv.getX(d) * S, uv.getY(d) * S); x.closePath(); x.fill(); x.stroke();
    }
    const px = x.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S); for (let k = 0; k < out.length; k++) out[k] = px[k * 4 + 3] > 127 ? 1 : 0;
    return (this.backUV = out);
  }

  _hairMask(d, S, female) {
    if (this.hm) return this.hm;
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
    if (!female) { // 얼굴·귀·목 바깥 = 머리카락
      const poly = [[0, 0], [1, 0], [1, .425], [.86, .425], [.81, .37], [.79, .3], [.74, .285], [.7, .325], [.672, .32], [.655, .26], [.628, .195], [.575, .158], [.5, .14], [.425, .158], [.372, .195], [.345, .26], [.328, .32], [.3, .325], [.26, .285], [.21, .3], [.19, .37], [.14, .425], [0, .425]];
      g.filter = `blur(${S * .009}px)`; g.fillStyle = '#fff'; g.beginPath(); poly.forEach(([x, y]) => g.lineTo(x * S, y * S)); g.fill();
    } else {
      const m = g.createImageData(S, S);
      for (let k = 0; k < S * S; k++) { const i = k * 4, u = k % S / S, v = (k / S | 0) / S, l = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2], inner = u > .37 && u < .63 && v > .2 && v < .5; m.data[i + 3] = inner ? 0 : 255 * smooth(112, 62, l); }
      g.putImageData(m, 0, 0);
    }
    const a = g.getImageData(0, 0, S, S).data, r = new Float32Array(S * S); for (let k = 0; k < r.length; k++) r[k] = a[k * 4 + 3] / 255;
    return (this.hm = r);
  }

  // 매장 마네킹: 피부·머리를 무광 단색으로
  toMannequin(color = 0xd9d4ca) {
    this.isMannequin = true;
    const m = new THREE.MeshStandardMaterial({ color, roughness: .55 });
    this.model.traverse((o) => { if (o.isMesh && (o.material === this.bodyMat || o.material === this.headMat)) o.material = m; if (o.isMesh && this.hairMat && o.material === this.hairMat || this.shells?.includes(o)) o.visible = false; });
    this.mixer.update(0); return this;
  }

  // 1인칭 때 내 몸이 카메라를 가리지 않도록 레이어 분리
  setLayer(layer) { this.layer = layer; this.applyLayer(); }
  applyLayer() { if (this.layer !== undefined) this.root.traverse((o) => o.layers.set(this.layer)); }

  update(dt, speed) {
    // 속도에 따라 idle / walk / run 블렌딩
    const w = this.actions;
    const runW = THREE.MathUtils.clamp((speed - 2.2) / 1.6, 0, 1), walkW = THREE.MathUtils.clamp(speed / 1.2, 0, 1) * (1 - runW);
    w.idle.setEffectiveWeight(1 - Math.min(1, walkW + runW));
    w.walk.setEffectiveWeight(walkW);
    w.run.setEffectiveWeight(runW);
    w.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 1.45, 0.6, 1.4));
    w.run.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 3.6, 0.7, 1.3));
    this.mixer.update(dt);
    this.walkPhase += dt * speed * 3;
  }
}
