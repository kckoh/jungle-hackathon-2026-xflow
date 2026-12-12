# NOVA DEPT. — 3D 가상 매장 (해커톤 프로토타입)

웹 브라우저에서 오리지널 스트리트웨어 브랜드 "NOVA DEPT." 매장에 직접 들어가 걸어다니고,
남/여 실사풍 아바타를 고르고 내 키와 체형에 맞춘 뒤 상품을 입어보는 랜딩 페이지입니다.

## 실행
```bash
cd src               # (팀 레포에서는 src/ 폴더가 이 앱)
npm install
cp .env.example .env   # OpenAI 키 입력
npm run dev            # http://localhost:5173
```
> 휴대폰 데모가 필요하면 `npm run dev:host` (같은 와이파이의 누구나 피팅 API = 내 OpenAI 키 요금을 쓸 수 있으니 필요할 때만 켜고 끄세요).

### 상품 목록 (직접 추가)
입장 화면의 **상품 관리 (직접 추가)** 에서 사이트에서 고른 상품의 이름, 가격(`$168` 또는 `235000`), 종류, 상품 링크, 이미지(주소 또는 파일)를 넣으면 `data/catalog.json` 과 `data/images/` 에 저장되고 매장에 진열돼요.
- 로컬 데모 전용이에요. 상품 사진·상표는 각 브랜드 소유라 공개·상업적 사용은 하지 마세요. (`data/` 는 git 에서 제외)
- `node scripts/fetch-ader.mjs` : 아더에러 공식 사이트의 현재 판매 상품(품절 제외)과 모델 착용 사진을 소량(기본 40개, 1초 간격) 받아 `data/catalog.json` 에 저장. robots.txt 를 지키고 차단되면 멈춰요.
- `npm run dev` 할 때 `data/catalog.json` 이 없으면 위 스크립트를 자동으로 한 번 실행해요 (`.env` 에서 `AUTO_FETCH=0` 으로 끌 수 있음). 끝나면 브라우저를 새로고침하세요.
- 피팅룸 기본 사진: `data/images/default-person.jpg` 를 넣으면 기본값으로 쓰여요 (개인 사진이라 레포에는 없음). 없으면 피팅룸에서 직접 올리면 됩니다.
- 목록이 비어 있으면 NOVA DEPT. 데모 3D 상품으로 동작해요.

### 키 설정 (`.env`)
- `OPENAI_API_KEY`: 피팅룸에서 내 전신 사진 + 상품 사진 → 실사 합성 (`gpt-image-2`, 기본 medium). 키는 `server/api.js`(Vite 개발 서버)에서만 쓰이고 브라우저로 나가지 않아요.

## 조작
| 키 | 동작 |
|---|---|
| WASD / 방향키 | 이동 (Shift 달리기) |
| 마우스 | 둘러보기 (화면 클릭 시 마우스 잠금) |
| 상품 바라보기 | 좌상단에 이름 · 가격 · 사이즈 표시 |
| E | 3D 아바타에 착용 (자동으로 3인칭 전환) |
| F | 피팅룸 열기 → 내 사진으로 AI 실사 피팅 |
| B | 실제 판매 페이지 열기 |
| C | 장바구니 담기 |
| 1~4 | 사이즈 선택 (키 기준 추천 사이즈 자동 선택) |
| V | 1인칭 / 3인칭 전환 |
| ESC | 메뉴 |

뒷벽 오른쪽 FITTING MIRROR 앞에 서면 착용한 모습을 거울로 볼 수 있어요.

## 구조
- `src/store.js` 매장 공간, 조명, 진열대, 거울, 충돌 박스
- `src/products.js` 상품 데이터(가격/사이즈/색상) + 절차적 3D 의류 모델
- `src/avatarConfig.js` 아바타 프리셋(모델 경로, 애니메이션, 옷 부위 UV 영역). 새 아바타는 여기에 추가
- `src/realAvatar.js` 리깅 아바타 로드, 키·체형 스케일, 대기/걷기/달리기 블렌딩, 텍스처 리컬러로 옷 입히기, 모자·가방 뼈에 부착, `setHeadTexture()` (내 얼굴 텍스처 꽂는 자리)
- `public/avatars/` 아바타 GLB + 애니메이션 GLB
- `server/api.js` 상품 목록/이미지 프록시/실사 피팅 API
- `src/manage.js` 상품 관리(직접 추가) 화면
- `src/realMerch.js` 실제 상품 사진 카드 진열, `src/fitting.js` 피팅룸 UI
- `src/main.js` 렌더링 루프, 1/3인칭 카메라, 이동, 상품 포커스/HUD

## 아바타 에셋 출처 / 라이선스
- 남성: Rocketbox `Male_Adult_16`, 여성: Rocketbox `Female_Adult_08`, 애니메이션: Rocketbox idle/walk/run
- 출처: https://github.com/microsoft/Microsoft-Rocketbox — **MIT License** (상업적 사용·수정·재배포 가능, 저작권 고지 포함 필요)
- 라이선스 전문: `public/avatars/LICENSE-Rocketbox.md`
- 원본 FBX/TGA를 FBX2glTF로 GLB 변환, 텍스처는 2048(컬러)/1024(노멀) JPEG로 줄여서 포함

## 다음 단계 아이디어
- 내 얼굴: 사진 → 같은 UV의 머리 텍스처(또는 머리 메시) 생성 후 `setHeadTexture()`로 교체
- 실제 상품 3D 스캔(glTF) 모델로 교체, 상품 데이터 API/DB 연동
- 천 시뮬레이션 기반 피팅, 결제 플로우
