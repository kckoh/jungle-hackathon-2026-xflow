# agent/ — 매장 직원 페르소나 (단독 테스트용)

XFLOW DEPT. 3D 매장의 AI 직원 **한서윤**(가상 인물)이에요. 아직 매장 화면과 연결하지 않았고, 터미널에서 따로 대화해 볼 수 있어요.

## 실행
```bash
cd src
npm install
cp .env.example .env        # OPENAI_API_KEY 입력 (이미 있으면 생략)
npm run agent               # 터미널 대화 (exit 종료, /reset 기록 초기화)
DEBUG=1 npm run agent       # 도구 호출 과정까지 보기
npm run agent:test          # 키 없이 도구·루프 검사 (LIVE=1 이면 실제 대화 1회)
npm run agent:prompt        # 실제로 들어가는 페르소나 프롬프트(가격표 포함) 출력
```

## 구성
- `persona.md` 페르소나 프롬프트 본문: 도입(연기 유지) / 역할 / 브랜드 정보·가격 데이터 / 추천 기준. 여기를 고치면 바로 반영돼요.
- `persona.js` 직원 이름(한서윤, 가상 인물)·인사말·`BRAND_NOTES`, 카탈로그 가격표를 md 에 채워 넣는 코드
- `tools.js` 직원이 쓰는 도구: `search_products`, `get_product`(소재·디테일·관리법 등 상세), `get_cart`(장바구니 합계), `recommend_size`. 외부 호출 없이 카탈로그 JSON만 읽어요.
- `agent.js` OpenAI Responses API + 함수 도구 루프 (`createStaffAgent().say(text)`)
- `aliases.js` 상품마다 한국어 이름·별칭(핑크 반팔티, 회색 비니, 체크 셔츠…)을 자동 생성. 손님의 애매한 말로 검색할 때 써요.
- `prices.js` 답변 속 가격·예산 검사
- `cli.mjs` 터미널 대화 (`/상품`, `/보기 <id>`, `/담기 <id> [사이즈]`, `/장바구니`, `/비우기`), `selftest.mjs` 테스트
- `sample-catalog.json` 레포용 가상 상품 (실제 브랜드 아님)

## 설정 (.env)
- `OPENAI_API_KEY` 필수. 키는 `.env`에만 두고 커밋하지 마세요.
- `OPENAI_AGENT_MODEL` 선택 (기본 `gpt-5.4-mini`)
- `AGENT_CATALOG` 선택: 카탈로그 경로. 없으면 `data/catalog.json`(로컬 수집본) → `agent/sample-catalog.json` 순서로 써요.

## 원칙
- 가격·사이즈·재고는 도구 결과만 말하고 지어내지 않아요.
- 소재·디테일·원산지·관리법·브랜드 소개는 손님이 물어볼 때만 말해요. 데이터는 `scripts/fetch-ader.mjs` 가 공식 상품 페이지에서 확인된 값만 모아요(사이즈 옵션은 사이트가 `/api/`로 불러와서 수집하지 않고, 매장 표시용은 `displaySizes`).
- 장바구니 합계는 `get_cart` 가 카탈로그 가격으로 다시 계산해요. 모델이 직접 더하지 않아요.
- 결제·카드번호·주소 같은 개인정보는 받지 않아요.
- 대화 기록은 메모리에만 있고 OpenAI 쪽에도 저장하지 않아요(`store: false`).

## 나중에 매장과 연결할 때
`server/api.js`에 `POST /api/agent` 같은 엔드포인트를 만들고 `createStaffAgent().say()`를 부르면 돼요. 세션별로 에이전트를 하나씩 두면 대화가 섞이지 않아요.

장바구니·보고 있는 상품: 브라우저는 `POST /api/agent` 에 `{ message, cart: [{ id, size }], viewing: '상품 id' }` 를 보내요(`state.cart` 에서 id·size만, `viewing` 은 `state.current?.id` — 손님이 바라보고 있는 상품). 서버는 `agent.say(message, { cart, viewing })` 로 넘기고, "이거 얼마예요?" 같은 말은 viewing 상품으로 답해요. 가격은 브라우저 값을 쓰지 않고 카탈로그에서 id로 다시 계산해요(가격 조작 방지).

## 매장 연결 (두 브랜드)

- 직원: `agent/brands.js` — `ader` 한서윤, `hatchingroom` 윤도하. 카탈로그는 `server/brands.js` 의 `catalogFile` 을 `storage.readCatalog()` 로 읽는다.
- CLI: `BRAND=hatchingroom npm run agent`
- API: `GET /api/agent?brand=` → 인사말, `POST /api/agent?brand=` body `{message, sessionId, cart:[{id,size,qty}], viewing}` → `{reply, links}`.
  - `OPENAI_API_KEY` 없으면 501, 메시지 500자, 세션 30분·최대 200개, 세션당 분당 20회.
  - 답에 인스타/DM 얘기가 나오면 서버가 `links:[{label:'공식 인스타그램', url}]` 를 붙인다 (모델이 주소를 쓰지 않음).
- 화면: 상단 "직원에게 물어보기" 또는 T 키, Esc 로 닫기 (`src/staffChat.js`).

## 매장 직원 아바타 · 담기
- 직원 아바타(`src/staffAvatar.js`)는 손님 아바타와 반대 성별로 서고, 손님을 2m 안팎으로 따라다녀요. 직원 앞에서 E 키 또는 클릭하면 대화창이 열려요.
- 직원 이름: 아더에러 여 한서윤 / 남 정우진, 해칭룸 남 윤도하 / 여 김하린 (가상 인물). 브라우저가 `staffGender` 를 보내요.
- `add_to_cart` 도구: 손님이 담아 달라고 하면 담고, 사이즈가 여럿이면 먼저 물어봐요(needs_size). 응답 `actions` 를 브라우저가 실제 장바구니에 반영해요.
- 화장실·주차·배송·할인 같은 매장 정보는 데이터에 없어서 "문의는 인스타 DM으로 부탁드려요 ~^^" 로 답해요 (빠지면 서버가 붙임).
