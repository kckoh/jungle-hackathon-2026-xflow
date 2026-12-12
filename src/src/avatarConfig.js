// ── 아바타 프리셋 설정 ─────────────────────────────
// 새 아바타(다른 오픈소스 모델, 사진 기반 생성 모델 등)를 추가하려면
// 여기에 항목을 하나 더 만들면 됩니다. 뼈대(Bip01 리그)가 같으면 애니메이션을 공유합니다.
//
// regions: 몸통 텍스처(UV, 0~1, 좌상단 원점) 위에서 옷 부위가 어디 있는지.
//   top     : 상의 (티셔츠 몸판 + 소매)
//   sleeve  : 긴소매(후디/재킷)일 때 추가로 덮을 팔 피부
//   pants   : 하의
//   shoes   : 신발
//   chest   : 상의 로고를 찍을 가슴 위치 [u, v, 폭, 회전(rad)]
// 사각형 안에서도 피부색 픽셀은 자동으로 제외합니다(긴소매 sleeve 영역 제외).
// modelHeight: 머리 끝까지 모델 원본 키(m). 입력한 키에 맞춰 이 값 기준으로 스케일합니다.

export const AVATARS = {
  male: {
    label: '남성',
    url: '/avatars/male.glb',
    anims: { idle: '/avatars/anims/m_idle.glb', walk: '/avatars/anims/m_walk.glb', run: '/avatars/anims/m_run.glb' },
    modelHeight: 1.80, // 모델 원본 키(m)
    face: { jaw: .075, chin: -.035, nose: .12, noseOut: .015, eye: .13, tilt: .05, lips: .1, smile: .05 }, // 얼굴형 다듬기 정도
    cap: { y: 0.105, z: 0.012, scale: [1.02, 1.1, 1.08], tilt: -0.06 }, // 모자 위치(머리 뼈 기준)
    regions: {
      top: [[0.32, 0.02, 0.69, 0.87], [0.0, 0.43, 0.31, 0.59], [0.69, 0.43, 1.0, 0.59]],
      sleeve: [[0.0, 0.56, 0.31, 0.83], [0.69, 0.56, 1.0, 0.83]],
      pants: [[0.0, 0.0, 0.28, 0.43], [0.72, 0.0, 1.0, 0.43]],
      shoes: [[0.23, 0.70, 0.37, 1.0], [0.63, 0.70, 0.78, 1.0]],
      chest: [0.5, 0.62, 0.12, 0],
    },
  },
  female: {
    label: '여성',
    url: '/avatars/female.glb',
    anims: { idle: '/avatars/anims/f_idle.glb', walk: '/avatars/anims/f_walk.glb', run: '/avatars/anims/f_run.glb' },
    modelHeight: 1.70,
    face: { jaw: .085, chin: -.02, nose: .13, noseOut: .02, eye: .15, tilt: .07, lips: .14, smile: .08 },
    cap: { y: 0.095, z: 0.03, scale: [1.02, 1.08, 1.06], tilt: -0.1 },
    regions: {
      top: [[0.33, 0.0, 0.67, 0.76]],
      sleeve: [[0.0, 0.27, 0.33, 0.54], [0.67, 0.27, 1.0, 0.54]],
      pants: [[0.0, 0.56, 0.33, 0.98], [0.67, 0.56, 1.0, 0.98]],
      shoes: [[0.19, 0.11, 0.33, 0.27], [0.67, 0.11, 0.81, 0.27]],
      shoesAnyColor: true, // 갈색 부츠라 피부색 필터를 끔
      chest: [0.5, 0.5, 0.1, 0],
    },
  },
};
