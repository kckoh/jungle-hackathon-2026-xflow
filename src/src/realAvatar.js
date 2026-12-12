import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AVATARS } from './avatarConfig.js';
import { buildCap, buildBag } from './products.js';
import { textTexture } from './materials.js';

const loader = new GLTFLoader();
const cache = new Map();
const load = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); };

// 루트 모션 제거: Bip01 위치의 수평 이동(x,z)을 0으로 → 제자리 걷기
function inPlace(clip) {
  const c = clip.clone();
  for (const t of c.tracks) {
    if (t.name === 'Bip01.position') {
      for (let i = 0; i < t.values.length; i += 3) { t.values[i] = 0; t.values[i + 2] = 0; }
    }
  }
  return c;
}

const LABEL = { top: 1, pants: 2, shoes: 3, sleeve: 4 };

/**
 * 실사풍 리깅 아바타.
 *  - 프리셋(avatarConfig.js)에서 모델을 불러옴
 *  - setHeight / setBuild 로 체형 커스터마이즈
 *  - wear(product) 는 옷 부위 텍스처를 상품 색으로 다시 칠함(주름·음영 유지)
 *  - setHeadTexture(texture) 는 나중에 "내 얼굴" 텍스처를 끼우는 자리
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
    this.slots = {};
    this.walkPhase = 0;
  }

  async _init() {
    const p = this.preset;
    const [gltf, idle, walk, run] = await Promise.all([load(p.url), load(p.anims.idle), load(p.anims.walk), load(p.anims.run)]);
    this.model = skeletonClone(gltf.scene);
    this.root.add(this.model);
    this.model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        o.material = o.material.clone();
        const n = o.material.name;
        if (n.endsWith('_body')) this.bodyMat = o.material;
        if (n.endsWith('_head')) this.headMat = o.material;
        if (o.material.map) o.material.map.anisotropy = 8;
      }
    });
    this.bones = {
      head: this.model.getObjectByName('Bip01_Head'),
      spine: this.model.getObjectByName('Bip01_Spine2'),
      pelvis: this.model.getObjectByName('Bip01_Pelvis'),
    };

    // 액세서리 부착용: 바인드 포즈(애니메이션 적용 전)에서 뼈 기준 오프셋 계산
    this.model.updateMatrixWorld(true);
    const headWorld = this.bones.head.matrixWorld.clone();
    const hp = this.model.worldToLocal(this.bones.head.getWorldPosition(new THREE.Vector3()));
    const modelW = this.model.matrixWorld.clone();
    const placeIn = (bone, pos) => new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(modelW).multiply(new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z));
    this.attachBind = {
      cap: { bone: this.bones.head, m: placeIn(this.bones.head, new THREE.Vector3(hp.x, hp.y + p.cap.y, hp.z + p.cap.z)) },
      bag: { bone: this.bones.pelvis, m: placeIn(this.bones.pelvis, new THREE.Vector3(0.17, 0.95, 0.12)) },
    };
    void headWorld;

    // 애니메이션
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {
      idle: this.mixer.clipAction(inPlace(idle.animations[0])),
      walk: this.mixer.clipAction(inPlace(walk.animations[0])),
      run: this.mixer.clipAction(inPlace(run.animations[0])),
    };
    for (const a of Object.values(this.actions)) { a.play(); a.setEffectiveWeight(0); }
    this.actions.idle.setEffectiveWeight(1);

    this._prepareWardrobe();
  }

  // ── 체형 ─────────────────────────────
  setHeight(cm) { this.heightCm = cm; this._applyScale(); }
  setBuild(f) { this.build = f; this._applyScale(); } // 0.88(슬림) ~ 1.15(건장)
  _applyScale() {
    const s = (this.heightCm / 100) / this.preset.modelHeight;
    this.model.scale.set(s * this.build, s, s * (0.5 + this.build * 0.5));
  }
  get eyeHeight() { return (this.heightCm / 100) * 0.935; }

  // ── 얼굴 커스터마이즈 자리 ─────────────────────────────
  // 사진→3D 얼굴 생성 결과(같은 UV의 머리 텍스처)를 받으면 여기로 교체
  setHeadTexture(texture) {
    texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace;
    this.headMat.map = texture; this.headMat.needsUpdate = true;
  }

  // ── 옷 갈아입기 (텍스처 리컬러) ─────────────────────────────
  _prepareWardrobe() {
    const img = this.bodyMat.map.image;
    const w = img.width, h = img.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    this.baseData = g.getImageData(0, 0, w, h);
    this.canvas = c; this.ctx = g; this.texW = w; this.texH = h;

    // 픽셀마다 부위 라벨
    const label = new Uint8Array(w * h);
    const d = this.baseData.data;
    const isSkin = (i) => {
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      return r > 80 && r > gg && gg > b && r - b > 25 && r - gg < 90;
    };
    const R = this.preset.regions;
    const mark = (rects, lab, skinOnly, any = false) => {
      for (const [u0, v0, u1, v1] of rects) {
        for (let y = Math.floor(v0 * h); y < Math.ceil(v1 * h); y++) {
          for (let x = Math.floor(u0 * w); x < Math.ceil(u1 * w); x++) {
            const k = y * w + x, i = k * 4;
            const skin = isSkin(i);
            if (any || (skinOnly ? skin : !skin)) { if (!label[k]) label[k] = lab; }
            // 아주 어두운 배경(UV 바깥) 제외
            if (d[i] + d[i + 1] + d[i + 2] < 12) label[k] = 0;
          }
        }
      }
    };
    mark(R.top, LABEL.top, false);
    mark(R.pants, LABEL.pants, false);
    mark(R.shoes, LABEL.shoes, false, !!R.shoesAnyColor);
    mark(R.sleeve, LABEL.sleeve, true);
    this.label = label;

    // 부위별 평균 밝기 (주름 음영 보존용)
    this.avgLum = {};
    for (const [name, lab] of Object.entries(LABEL)) {
      let s = 0, n = 0;
      for (let k = 0; k < label.length; k++) if (label[k] === lab) { const i = k * 4; s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
      this.avgLum[name] = n ? s / n : 128;
    }

    this.tex = new THREE.CanvasTexture(c);
    this.tex.flipY = false; this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.bodyMat.map = this.tex; this.bodyMat.needsUpdate = true;
  }

  _repaint() {
    const out = new ImageData(new Uint8ClampedArray(this.baseData.data), this.texW, this.texH);
    const d = out.data, L = this.label;
    const top = this.worn.top, longSleeve = top && top.style !== 'tee';
    const colorFor = { 1: top?.color, 2: this.worn.pants?.color, 3: this.worn.shoes?.color, 4: longSleeve ? top.color : undefined };
    const lumFor = { 1: this.avgLum.top, 2: this.avgLum.pants, 3: this.avgLum.shoes, 4: this.avgLum.sleeve };
    const tmp = new THREE.Color();
    const rgb = {};
    for (const k of [1, 2, 3, 4]) if (colorFor[k] !== undefined) { tmp.set(colorFor[k]); rgb[k] = [tmp.r * 255, tmp.g * 255, tmp.b * 255]; }
    for (let k = 0; k < L.length; k++) {
      const lab = L[k]; if (!lab || !rgb[lab]) continue;
      const i = k * 4;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // 원래 밝기 / 부위 평균 → 상품 색에 곱함 (대비를 살짝 눌러서 프린트 흔적 줄임)
      const f = 1 + (lum / lumFor[lab] - 1) * (lab === 4 ? 0.35 : 0.6);
      const c = rgb[lab];
      d[i] = c[0] * f; d[i + 1] = c[1] * f; d[i + 2] = c[2] * f;
    }
    this.ctx.putImageData(out, 0, 0);
    // 상의 가슴 로고
    if (top) {
      const [u, v, size, rot] = this.preset.regions.chest;
      const g = this.ctx, W = this.texW;
      g.save(); g.translate(u * W, v * this.texH); g.rotate(rot);
      const pw = size * W, ph = pw * 0.31;
      g.fillStyle = '#d22'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = '#fff'; g.font = `900 ${ph * 0.72}px "Helvetica Neue", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('NOVA', 0, ph * 0.04);
      g.restore();
    }
    this.tex.needsUpdate = true;
  }

  wear(p) {
    this.worn[p.type] = p;
    if (p.type === 'top' || p.type === 'pants' || p.type === 'shoes') this._repaint();
    else if (p.type === 'cap') {
      if (this.slots.cap) this.slots.cap.removeFromParent();
      const cap = buildCap(p);
      this._attach(cap, this.bones.head, 'cap');
      this.slots.cap = cap;
    } else if (p.type === 'bag') {
      if (this.slots.bag) this.slots.bag.removeFromParent();
      const bag = buildBag(p, { strap: false });
      this._attach(bag, this.bones.pelvis, 'bag');
      this.slots.bag = bag;
    }
    this.applyLayer();
  }

  // 뼈에 액세서리 붙이기: 바인드 포즈에서 계산한 뼈 기준 위치 사용 → 걷거나 포즈가 바뀌어도 어긋나지 않음
  _attach(obj, bone, kind) {
    const holder = new THREE.Group();
    const bind = this.attachBind[kind];
    bind.m.decompose(holder.position, holder.quaternion, holder.scale);
    if (kind === 'cap') { obj.scale.set(...this.preset.cap.scale); obj.rotation.x = this.preset.cap.tilt; }
    if (kind === 'bag') { obj.rotation.set(0, 0.3, -0.12); obj.scale.setScalar(0.8); }
    holder.add(obj);
    bind.bone.add(holder);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  // 1인칭 때 내 몸이 카메라를 가리지 않도록 레이어 분리
  setLayer(layer) { this.layer = layer; this.applyLayer(); }
  applyLayer() {
    if (this.layer === undefined) return;
    this.root.traverse((o) => o.layers.set(this.layer));
  }

  update(dt, speed) {
    // 속도에 따라 idle / walk / run 블렌딩
    const w = this.actions;
    const walkW = THREE.MathUtils.clamp(speed / 1.8, 0, 1) * (1 - THREE.MathUtils.clamp((speed - 2.2) / 1.6, 0, 1));
    const runW = THREE.MathUtils.clamp((speed - 2.2) / 1.6, 0, 1);
    const idleW = 1 - Math.min(1, walkW + runW);
    w.idle.setEffectiveWeight(idleW);
    w.walk.setEffectiveWeight(walkW);
    w.run.setEffectiveWeight(runW);
    w.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 1.45, 0.6, 1.4));
    w.run.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 3.6, 0.7, 1.3));
    this.mixer.update(dt);
    this.walkPhase += dt * speed * 3;
  }
}
