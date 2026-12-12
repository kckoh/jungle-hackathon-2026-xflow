# jungle-hackathon-2026-xflow — 5인 병렬 Antigravity Ralph Loop 세팅

**DevFest 26 AFK Antigravity Ralph Guide**를 기반으로, **5명이 각자의 Antigravity(`agy`) 에이전트를 충돌 없이 병렬로 돌릴 수 있도록** 확장한 해커톤 워크스페이스입니다.

---

## 1. 왜 5인용으로 구조를 나눴나요?

1인용 Ralph Loop를 5명이 같은 저장소에서 그대로 돌리면 루트 `PRD.md`, `progress.txt`, 그리고 공용 소스 파일에서 **매 커밋마다 Git 충돌**이 납니다.
이 저장소는 아래 4가지 원칙으로 5개 에이전트를 격리합니다.

1. **공유 문서(Read-Only)와 트랙 문서(Writable) 분리**
   - [PRD.md](PRD.md), [CONTRACTS.md](CONTRACTS.md), [AGENTS.md](AGENTS.md): 5명이 Phase 0에서 합의해 `main`에 커밋하는 **공유 읽기 전용 기준서**
   - `tracks/track-1/` ~ `tracks/track-5/`: 각 멤버의 에이전트만 쓰고 커밋하는 **전용 `PRD.md` + `progress.txt`**
2. **파일 소유권 (`Owned Paths`) 강제**
   - 각 트랙은 서로 겹치지 않는 디렉터리(`Owned Paths`)만 수정합니다. ([AGENTS.md](AGENTS.md)에 전역 규칙으로 등록되어 매 세션 자동 로드됨)
3. **계약 기반 독립 개발 ([CONTRACTS.md](CONTRACTS.md))**
   - API 스키마, 데이터 모델, 환경변수 이름을 미리 합의해 두어 다른 트랙이 끝나길 기다리지 않고 Mock으로 독립 검증합니다.
4. **트랙별 브랜치 격리 (`feat/<track>`)**
   - [ralph.sh](ralph.sh)는 `main`/`master`에서 직접 실행되는 것을 차단하고, 각자 전용 브랜치(`feat/track-1` ~ `feat/track-5`)에서 커밋을 쌓은 뒤 20분 체크포인트에 `main`으로 병합합니다.

---

## 2. 디렉터리 구조

```text
.
├── PRD.md                    # 마스터 기획서 & 5인 트랙/소유 경로 배분표 (읽기 전용)
├── CONTRACTS.md              # 공유 API · 데이터 모델 · 인터페이스 계약서 (읽기 전용)
├── AGENTS.md                 # 모든 agy 세션이 자동 로드하는 전역 규칙/파일 소유권 가드레일
├── ralph.sh                  # 멀티 트랙 Ralph Loop 실행기 (bash ralph.sh <track>)
├── preflight.sh              # 사전 환경/도구 점검 스크립트
├── status.sh                 # 5개 트랙 전체 진행 현황 대시보드
├── docs/
│   └── checkpoint-20min.md   # 20분 체크포인트, 팀 병합 프로토콜, 트러블슈팅
└── tracks/
    ├── track-1/              # 트랙 1 전용 PRD.md + progress.txt (예: Frontend)
    ├── track-2/              # 트랙 2 전용 PRD.md + progress.txt (예: Backend)
    ├── track-3/              # 트랙 3 전용 PRD.md + progress.txt (예: AI/Agent)
    ├── track-4/              # 트랙 4 전용 PRD.md + progress.txt (예: Data/Infra)
    └── track-5/              # 트랙 5 전용 PRD.md + progress.txt (예: QA/Demo/Docs)
```

> 트랙 폴더 이름(`track-1`~`track-5`)은 `tracks/frontend`, `tracks/backend`처럼 팀에 맞게 바꿔도 그대로 동작합니다 (`bash ralph.sh <폴더명>`).

---

## 3. Quick Start (5명 시작 순서)

### Phase 0. 팀 공통 세팅 (`main` 브랜치에서 10분)
1. 5명이 함께 [PRD.md](PRD.md)의 `{{ }}` 빈칸과 **5인 트랙별 `Owned Paths`**(겹치지 않게!)를 채웁니다.
2. [CONTRACTS.md](CONTRACTS.md)에 트랙 간 주고받을 API/데이터 스키마를 적습니다.
3. 프로젝트 초기 뼈대와 공통 의존성(`package.json`, `requirements.txt` 등)이 있다면 이 시점에 `main`에 커밋·푸시합니다.
```bash
git add PRD.md CONTRACTS.md AGENTS.md
git commit -m "docs: finalize master PRD and shared contracts"
git push origin main
```

### Phase 1. 개인 환경 점검 및 트랙 분기 (각자 노트북에서)
```bash
# 1) 최신 main 받기
git pull origin main

# 2) 내 트랙 브랜치 생성 (예: track-1)
git checkout -b feat/track-1

# 3) 사전 점검 (agy 설치·로그인·실제 파일 쓰기 도구 호출까지 검증)
bash preflight.sh track-1
# (빠른 점검만 하려면: bash preflight.sh track-1 --quick)
```

### Phase 2. 내 트랙 PRD 작성 및 Ralph Loop 실행 (각자 병렬 실행)
1. `tracks/track-1/PRD.md`를 열어 `{{ }}` 빈칸(담당자, `Owned Paths`, 태스크 1~4와 실행 가능한 `Done when`)을 채우고 커밋합니다.
```bash
git add tracks/track-1/PRD.md
git commit -m "docs(track-1): fill track PRD"
```
2. Ralph Loop를 실행합니다! (20분 싱크 주기에 맞춰 `RALPH_MINUTES=20` 또는 `60` 권장)
```bash
# 기본 실행 (계정 기본 모델, 20분 시간 예산)
RALPH_MINUTES=20 bash ralph.sh track-1

# 특정 모델 지정 실행 예시
RALPH_MODEL="gemini-4-hydrogen-medium" RALPH_MINUTES=60 bash ralph.sh track-1
```
- macOS에서는 `caffeinate -i`로 절전을 자동 방지합니다. **단, 노트북 덮개는 닫지 마세요.**
- Windows/Linux에서는 전원 설정에서 **절전 모드 안 함**으로 변경하세요.

### Phase 3. 20분마다 진행 현황 확인 & 팀 싱크
```bash
# 5개 트랙 진행률 한눈에 보기
bash status.sh
```
자세한 20분 점검 명령, `main` 병합 프로토콜, 계약 변경(`BLOCKED`) 대응, 롤백 방법은 **[docs/checkpoint-20min.md](docs/checkpoint-20min.md)**를 참고하세요.

---

## 4. 환경변수 & 안전 원칙

| 환경변수 | 기본값 | 설명 |
|----------|--------|------|
| `RALPH_MODEL` | *(계정 기본 모델)* | 사용할 모델 ID/표시 이름 (`agy models`로 확인) |
| `RALPH_MAX_ITERS` | `15` | 최대 반복 횟수 |
| `RALPH_MAX_STALLS` | `2` | 연속 무진전 시 자동 중단 임계치 |
| `RALPH_MINUTES` | `0` *(제한 없음)* | 전체 실행 시간 예산(분). 남은 시간 3분 미만이면 안전 종료 |
| `RALPH_ALLOW_MAIN` | `0` | `1`로 설정 시 `main` 브랜치 차단 해제 (비권장) |

### ⚠️ 실행 전 안전 안내
- `ralph.sh`는 비대화형 자율 실행을 위해 `--dangerously-skip-permissions`를 사용합니다.
- **본인 Google 계정으로만 실행**하고 계정을 공유하지 마세요.
- `.env`에는 행사용(임시) 키만 넣고 절대 커밋하지 마세요. (`.gitignore` 등록됨)
- 사용량 한도는 `agy` 대화창에서 `/usage`로 확인할 수 있습니다.
