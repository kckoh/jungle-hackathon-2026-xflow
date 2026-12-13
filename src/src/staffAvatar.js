// 매장 직원 아바타: 손님 아바타와 반대 성별로 입구 옆에서 맞이해요.
// - RealAvatar(같은 glb·애니메이션 캐시)를 그대로 쓰고, 매장 톤에 맞춘 단정한 검정 셔츠·네이비 바지를 입혀요
// - 손님이 6m 넘게 멀어지면 잠깐 있다가 천천히 걸어와 3m쯤에서 멈춰요 (바짝 따라붙지 않음. 진열대·벽은 피하고, 손님 정면은 막지 않음). 대화창이 열리면 손님 앞에서 마주 봐요
// - 머리 위 이름표, 가까이서 바라보면 "E 대화하기" 안내. 레이어 0 이라 1인칭·3인칭·거울 모두 보여요
import * as THREE from 'three';
import { RealAvatar } from './realAvatar.js';

const OUTFIT = {
  top: { id: 'staff-top', type: 'top', style: 'shirt', color: 0x1b1d22 },
  pants: { id: 'staff-pants', type: 'pants', style: 'plain', color: 0x232a3b },
  shoes: { id: 'staff-shoes', type: 'shoes', color: 0x17181b, accent: 0x2b2d31 },
};
const HEIGHT = { female: 166, male: 179 };
const TALK = 3.4; // 이 거리 안에서 바라보면 E 로 대화
const FAR = 6, STOP = 3, WAIT = 1.2; // FAR 보다 멀어진 채 WAIT 초가 지나면 따라가기 시작해 STOP 거리에서 멈춤

function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(16,17,20,.86)'; g.beginPath(); g.roundRect(6, 10, 500, 92, 46); g.fill();
  g.fillStyle = '#fff'; g.font = '600 46px "Pretendard", "Apple SD Gothic Neo", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(.62, .136, 1); s.renderOrder = 5;
  return s;
}

/**
 * @param {object} o
 * @param {THREE.Scene} o.scene
 * @param {{pos: THREE.Vector3, rotY: number}} o.spot  매장의 직원 자리 (shop.staffSpot)
 * @param {'female'|'male'} o.gender
 * @param {string} o.name  직원 이름 (서버 /api/agent 의 이름과 같게)
 */
export async function createStaff({ scene, spot, gender, name }) {
  const avatar = await RealAvatar.create(gender);
  for (const p of Object.values(OUTFIT)) avatar.wear(p);
  avatar.setHeight(HEIGHT[gender]); avatar.setLook({ hair: 0x1d1815, skin: [212, 167, 142] });
  const holder = new THREE.Group(); holder.position.copy(spot.pos); holder.add(avatar.root);
  avatar.root.rotation.y = spot.rotY;
  const tag = nameTag(`${name} · STAFF`); tag.position.y = HEIGHT[gender] / 100 + .15; holder.add(tag);
  scene.add(holder);
  avatar.update(0, 0);

  const H = HEIGHT[gender] / 100, pos = holder.position;
  const box = new THREE.Box3(), to = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), goal = new THREE.Vector3(), vel = new THREE.Vector3(), wish = new THREE.Vector3(), before = new THREE.Vector3();
  let near = false, moving = false, wasVisible = false, following = false, lag = 0;
  const syncBox = () => box.min.set(pos.x - .35, 0, pos.z - .35) && box.max.set(pos.x + .35, H + .1, pos.z + .35);
  syncBox();

  return {
    gender, name, holder,
    get near() { return near; },
    /** @returns {number|null} 광선이 직원에 닿는 거리 */
    hit(ray) { const p = ray.intersectBox(box, to); return p ? p.distanceTo(ray.origin) : null; },
    /**
     * 손님을 1.8~2.5m 거리로 따라다님. 손님 정면 1m 안으로는 안 들어오고, 대화 중이면 손님 앞에서 마주 봄
     * @param {number} dt
     * @param {object} s
     * @param {THREE.Vector3} s.playerPos
     * @param {number} s.playerYaw  손님이 보는 방향 (main.js state.yaw)
     * @param {THREE.Camera} s.camera
     * @param {boolean} s.visible  매장 안일 때 (아바타 만들기 화면이면 false → 제자리로)
     * @param {boolean} s.walking  매장을 걷는 중 (E 안내를 띄울 때)
     * @param {boolean} s.talking  대화창 열림
     * @param {(p: THREE.Vector3) => void} s.collide  진열대·벽 충돌 처리 (main.js 와 같은 함수)
     * @param {{minX:number,maxX:number,minZ:number,maxZ:number}} s.bounds  매장 안쪽 (밖으로 안 나감)
     */
    update(dt, { playerPos, playerYaw, camera, visible, walking, talking, collide, bounds }) {
      holder.visible = visible;
      if (!visible) { if (wasVisible) { pos.copy(spot.pos); avatar.root.rotation.y = spot.rotY; vel.set(0, 0, 0); syncBox(); } wasVisible = false; following = false; lag = 0; near = false; avatar.update(dt, 0); return; }
      wasVisible = true;
      fwd.set(-Math.sin(playerYaw), 0, -Math.cos(playerYaw)); right.set(-fwd.z, 0, fwd.x);
      to.copy(pos).sub(playerPos).setY(0); const d = to.length();
      const ahead = to.dot(fwd), side = to.dot(right) >= 0 ? 1 : -1;
      if (following) { if (d < STOP + .2) { following = false; lag = 0; } } else { lag = d > FAR ? lag + dt : 0; if (lag > WAIT) following = true; }
      if (talking) goal.copy(playerPos).addScaledVector(fwd, 2.2).addScaledVector(right, .45); // 손님 앞에서 마주 보기 (왼쪽 대화창에 안 가리게 살짝 오른쪽)
      else if (ahead > -.2 && d < 2.4 && Math.abs(to.dot(right)) < 1) goal.copy(playerPos).addScaledVector(right, side * 1.5).addScaledVector(fwd, -.6); // 정면을 막으면 옆으로 비킴
      else if (following) goal.copy(playerPos).addScaledVector(to.normalize(), STOP); // 멀어졌을 때만 3m 거리까지 다가감
      else goal.copy(pos);
      goal.x = THREE.MathUtils.clamp(goal.x, bounds.minX, bounds.maxX); goal.z = THREE.MathUtils.clamp(goal.z, bounds.minZ, bounds.maxZ);
      if (talking && Math.hypot(goal.x - playerPos.x, goal.z - playerPos.z) < 1.3) { // 손님이 벽을 보고 있어 앞자리가 없으면 지금 있는 쪽에서 1.8m 떨어져 섬 (손님과 겹치지 않게)
        if (d > .05) goal.copy(playerPos).addScaledVector(to.setY(0).normalize(), 1.8); else goal.copy(playerPos).addScaledVector(fwd, -1.8);
        goal.x = THREE.MathUtils.clamp(goal.x, bounds.minX, bounds.maxX); goal.z = THREE.MathUtils.clamp(goal.z, bounds.minZ, bounds.maxZ);
      }
      wish.copy(goal).sub(pos).setY(0); const gd = wish.length();
      moving = gd > (moving ? .15 : .5);
      const speed = moving ? Math.min(talking ? (gd > 4 ? 3 : 1.5) : gd > 9 ? 2 : 1.2, gd * 2 + .3) : 0; // 따라올 땐 느긋하게, 불렀을 땐 빨리
      if (moving) wish.normalize().multiplyScalar(speed); else wish.set(0, 0, 0);
      vel.lerp(wish, 1 - Math.exp(-dt * 6)); before.copy(pos); pos.addScaledVector(vel, dt);
      { const dx = pos.x - playerPos.x, dz = pos.z - playerPos.z, m = Math.hypot(dx, dz); if (m < 1) { if (m > .01) { pos.x = playerPos.x + dx / m; pos.z = playerPos.z + dz / m; } else pos.addScaledVector(right, 1); } } // 손님과 겹치지 않게 1m 는 떨어짐 (돌아서 지나감)
      collide(pos); pos.y = 0;
      pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX, bounds.maxX); pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ, bounds.maxZ);
      const real = before.distanceTo(pos) / Math.max(dt, 1e-4);
      // 걸을 땐 가는 쪽, 서 있으면 손님 쪽을 봄
      const face = real > .3 ? Math.atan2(vel.x, vel.z) : Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
      let diff = face - avatar.root.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      avatar.root.rotation.y += diff * Math.min(1, dt * (real > .3 ? 7 : 3));
      syncBox();
      // 화면 가까이·앞쪽에 있을 때만 E 로 말 걸기
      camera.getWorldDirection(to); fwd.set(pos.x, H * .75, pos.z).sub(camera.position); const cd = fwd.length();
      near = walking && Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) < TALK && fwd.normalize().dot(to) > .75 && cd < TALK + 1.5;
      avatar.update(dt, Math.min(real, 3.5));
    },
    dispose() {
      scene.remove(holder); tag.material.map.dispose(); tag.material.dispose();
    },
  };
}
