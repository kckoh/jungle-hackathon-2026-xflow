# Master PRD — jungle-hackathon-2026-xflow

> 이 파일은 5명 전원과 모든 에이전트가 공유하는 **읽기 전용 마스터 기획서**입니다.
> 5명이 함께 이 파일과 `CONTRACTS.md`를 먼저 합의·커밋한 뒤, 각자 `tracks/track-1` ~ `tracks/track-5`에서 병렬로 Ralph Loop를 실행합니다.

## 1. Problem (한 문장)
{{누가, 어떤 상황에서, 무엇 때문에 불편한지 한 문장으로 작성}}

## 2. User & Core Feature
- **사용자**: {{누가 쓰는가}}
- **핵심 기능 1개 (데모 시나리오)**: {{이것 하나만 돌아가면 심사 데모가 되는 핵심 흐름}}
- **형태 / 기술 스택**: {{예: Next.js(Frontend) + FastAPI(Backend) + Gemini API(Agent)}}

## 3. Architecture Overview
{{전체 컴포넌트가 어떻게 연결되는지 3~5줄 요약. 상세 스키마/API는 CONTRACTS.md에 작성}}

## 4. 5-Person Track Allocation & File Ownership

> **충돌 방지 핵심 원칙**: 각 트랙의 `Owned Paths`는 **서로 겹치지 않게** 나눕니다.
> 트랙 이름(`track-1`~`track-5`)은 필요하면 `tracks/frontend`, `tracks/backend` 등으로 바꿔도 됩니다 (`bash ralph.sh <폴더명>`으로 실행).

| Track | 역할 (예시) | 담당자 | 작업 브랜치 | Owned Paths (수정 허용 경로) | 핵심 책임 |
|-------|-------------|--------|-------------|------------------------------|-----------|
| `track-1` | Frontend UI | {{이름 1}} | `feat/track-1` | `{{예: frontend/src/components/, frontend/src/pages/}}` | {{담당 기능 요약}} |
| `track-2` | Backend API | {{이름 2}} | `feat/track-2` | `{{예: backend/app/api/, backend/app/services/}}` | {{담당 기능 요약}} |
| `track-3` | AI / Agent Core | {{이름 3}} | `feat/track-3` | `{{예: agent/}}` | {{담당 기능 요약}} |
| `track-4` | Data / Infra / Integration | {{이름 4}} | `feat/track-4` | `{{예: shared/, scripts/, infra/}}` | {{담당 기능 요약}} |
| `track-5` | QA / Demo / Docs | {{이름 5}} | `feat/track-5` | `{{예: tests/, demo/, docs/demo/}}` | {{E2E 검증, 데모 데이터, 발표/문서}} |

## 5. Tech Constraints
- {{예: Node 20+, Python 3.11+, 외부 DB 없이 SQLite/JSON 사용}}
- API 키는 코드에 쓰지 않고 `.env`에 두며 `.env`는 절대 커밋하지 않는다.
- 공통 의존성(`package.json`, `requirements.txt` 등)은 Phase 0에서 `main`에 미리 세팅해 두고 분기한다.

## 6. Integration Milestones
- **T+00m (Phase 0)**: `PRD.md`, `CONTRACTS.md`, 초기 보일러플레이트/의존성 `main` 커밋 → 5명 각자 `feat/track-N` 분기
- **T+20m (1차 싱크)**: 각 트랙 핵심 스켈레톤 완료 → `main` 병합 & 각 브랜치 최신화
- **T+40m (2차 싱크)**: 핵심 기능 E2E 연동 확인 → `CONTRACTS.md` 불일치 정리
- **T+60m (기능 동결)**: 새 기능 중단, 버그 수정 & 데모 시나리오 고정

## 7. Definition of Done
{{심사 때 보여줄 장면 한 줄. 예: "사용자가 입력을 넣으면 Agent가 워크플로우를 실행하고 결과가 화면에 실시간으로 렌더링된다."}}
