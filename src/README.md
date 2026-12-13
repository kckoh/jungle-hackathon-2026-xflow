# XFLOW DEPT. — 3D 가상 매장 (해커톤 프로토타입)

브라우저에서 매장을 걸어다니며 상품을 집어 돌려 보고, 내 키·체형·얼굴로 만든 아바타에 입혀 본 뒤 장바구니에 담는 쇼핑 데모입니다.

## 실행
```bash
cd src               # (팀 레포에서는 src/ 폴더가 이 앱)
npm install
cp .env.example .env   # OpenAI 키는 'AI 실사 피팅'을 쓸 때만 필요
npm run dev            # http://localhost:5173
```
> 휴대폰 데모가 필요하면 `npm run dev:host` (같은 와이파이의 누구나 피팅 API = 내 OpenAI 키 요금을 쓸 수 있으니 필요할 때만 켜고 끄세요).

API 에 인증이 없어서 기본은 내 컴퓨터에서만 열려요. 빌드 결과는 `npm run build && npm run preview` 로 확인합니다.

## 쇼핑 흐름
0. **옷 가져오기**: 첫 화면이나 피팅룸의 `+ 옷 가져오기` 에서 사진(파일, 붙여넣기)이나 쇼핑몰 링크를 넣으면 옷만 오려 아바타에 입혀요. 자동으로 안 오려지면 직접 따라 그릴 수 있고, 로봇 접근을 막는 사이트는 사진을 저장해서 올려 주세요.
1. **나 만들기**: 모델, 키, 체형, 피부색, 머리색을 고릅니다.
2. **둘러보기**: 화면을 클릭하면 마우스로 시선을 돌려요. ESC 는 메뉴(다른 매장으로 이동, 피팅룸, 아바타 다시 만들기). 바닥 클릭 또는 WASD(이동), Shift(달리기), V(1인칭/3인칭).
3. **집어 보기**: 상품을 클릭하면 상세가 열리고, 끌어서 돌리고 휠로 확대합니다. 색상과 사이즈를 고를 수 있어요.
4. **입어 보기**: 피팅룸에서 옷을 바꿔 입고 사이즈별 핏을 비교합니다. 작은 사이즈는 붙고 큰 사이즈는 품과 길이가 늘어나요.
5. **장바구니 → 주문하기**: 담은 상품의 공식 쇼핑몰 구매 페이지가 열리고, 고른 사이즈와 수량을 보면서 담을 수 있어요. 쇼핑몰이 외부에서 장바구니를 채우는 공개 주소를 주지 않아서 담기와 결제는 쇼핑몰에서 직접 해요.

### 상품 목록 (직접 추가)
입장 화면의 **상품 관리 (직접 추가)** 에서 사이트에서 고른 상품의 이름, 가격(`$168` 또는 `235000`), 종류, 상품 링크, 이미지(주소 또는 파일)를 넣으면 `data/catalog.json` 과 `data/images/` 에 저장되고 매장에 진열돼요.
- 로컬 데모 전용이에요. 상품 사진·상표는 각 브랜드 소유라 공개·상업적 사용은 하지 마세요. (`data/` 는 git 에서 제외)
- `node scripts/fetch-ader.mjs` : 아더에러 공식 사이트의 현재 판매 상품(품절 제외)과 모델 착용 사진을 소량(기본 40개, 1초 간격) 받아 `data/catalog.json` 에 저장. robots.txt 를 지키고 차단되면 멈춰요.
- `npm run dev` 할 때 `data/catalog.json` 이 없으면 위 스크립트를 자동으로 한 번 실행해요 (`.env` 에서 `AUTO_FETCH=0` 으로 끌 수 있음). 끝나면 브라우저를 새로고침하세요.
- 피팅 기본 모델 사진: `data/images/default-person.jpg` 를 넣으면 `기본 모델` 버튼이 그 사진을 써요 (개인 사진이라 레포에는 없음). 없으면 밝은 배경에서 찍은 내 3D 아바타를 써요.
- 목록이 비어 있으면 XFLOW DEPT. 데모 3D 상품으로 동작해요.

### 키 설정 (`.env`)
- `OPENAI_API_KEY`: 피팅룸에서 내 전신 사진 + 상품 사진 → 실사 합성 (`gpt-image-2`, 기본 medium). 키는 서버(`server/api.js`)에서만 쓰이고 브라우저로 나가지 않아요.

### 배포
- `npm run build && npm start` 로 배포용 서버를 켜요 (기본 포트 3000). Railway 는 `Dockerfile` 을 사용합니다.
- `S3_*` 환경변수 4개를 모두 채우면 상품 목록과 사진을 S3 호환 저장소에 두고, 비우면 `data/` 폴더를 써요. 링크에서 가져온 후보 사진은 고르기 전까지 서버 임시 폴더에만 있어요.
- 로그인 기능이 없어서, 공개 주소로 배포하면 누구나 상품을 바꾸거나 AI 피팅(내 OpenAI 요금)을 쓸 수 있어요.

## 구조
- `src/main.js` 화면 모드(만들기/걷기/상품/피팅룸), 카메라, 이동, 장바구니
- `src/store.js` 매장 공간(아더 성수 스페이스를 참고한 은백색 쇼룸)·집기·조명·진열 위치
- `src/garments.js` 실루엣·봉제선·주름에서 입체 의류를 만드는 모듈, `src/products.js` 상품 데이터와 모자·신발·가방
- `src/realAvatar.js` 리깅 아바타: 몸에서 옷을 재단해 덧입히기, 사이즈별 핏, 피부톤·머리색·얼굴
- `src/photoGarment.js`, `src/cutout.worker.js` 상품 사진에서 옷을 오려 입체 옷과 아바타 텍스처로 변환 (결과는 IndexedDB 에 보관)
- `src/importer.js` 옷 가져오기 창, `src/priceTags.js` 매장 가격표
- `src/geomUtil.js` 메쉬 자르기, 인스턴싱, 노이즈, `src/materials.js` 금속 패널·발광 천장·벽돌·천 재질
- `src/fitting.js` AI 실사 피팅, `src/tryonCache.js` 피팅 결과 보관(브라우저), `src/manage.js` 상품 관리, `src/order.js` 쇼핑몰 주문 연결, `src/realMerch.js` 실제 상품 사진 진열
- `server/api.js` 상품/이미지/AI 피팅 API (`dev`, `preview`, `start` 공통), `server/import.js` 상품 링크 읽기와 주소 안전 검사
- `server/prod.js` 배포용 서버, `server/storage.js` 상품·사진 저장소(로컬 `data/` 또는 S3), `server/config.js` 환경변수

## 아바타 에셋 출처 / 라이선스
- 남성: Rocketbox `Male_Adult_16`, 여성: Rocketbox `Female_Adult_08`, 애니메이션: Rocketbox idle/walk/run
- 출처: https://github.com/microsoft/Microsoft-Rocketbox — **MIT License** (상업적 사용·수정·재배포 가능, 저작권 고지 포함 필요)
- 라이선스 전문: `public/avatars/LICENSE-Rocketbox.md`
- 원본 FBX/TGA를 FBX2glTF로 GLB 변환, 텍스처는 2048(컬러)/1024(노멀) JPEG로 줄여서 포함

## 다음 단계 아이디어
- 얼굴 점 자동 인식(MediaPipe 등). 지금은 손으로 맞춤
- 실제 상품 3D 스캔(glTF) 모델로 교체, 상품 데이터 API/DB 연동
- 천 시뮬레이션 기반 피팅, 결제 플로우
