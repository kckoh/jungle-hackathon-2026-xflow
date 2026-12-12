# CONTRACTS.md — Shared Interfaces & Data Contracts

> **5인 병렬 개발의 핵심 합의 문서**입니다. (루프 실행 중에는 **읽기 전용**)
> 모든 에이전트는 다른 트랙이 완성되길 기다리지 않고, 이 문서의 스키마를 기준으로 구현하고 Mock 테스트를 통과시킵니다.
> 계약 변경이 필요하면 사람이 팀과 합의해 `main`에서 수정한 뒤 각 브랜치에 반영하세요.

## 1. Environment Variables (`.env.example` 기준)
```dotenv
# 예:
# GEMINI_API_KEY=
# API_BASE_URL=http://localhost:8000
```

## 2. API Endpoints (HTTP / WebSocket)

### `POST /api/{{endpoint-name}}`
- **담당**: `track-2` (구현) / `track-1` (호출)
- **Request JSON**:
```json
{
  "input": "string"
}
```
- **Response JSON (`200 OK`)**:
```json
{
  "id": "string",
  "status": "ok",
  "result": {}
}
```
- **Error Response (`4xx / 5xx`)**:
```json
{
  "error": {
    "code": "STRING_CODE",
    "message": "human readable message"
  }
}
```

## 3. Shared Data Models / Types
```text
{{트랙 간 주고받는 핵심 객체 필드명과 타입을 정확히 명시}}
예:
TaskItem:
  - id: string
  - title: string
  - status: "pending" | "running" | "done" | "error"
  - createdAt: string (ISO-8601)
```

## 4. Module / CLI / Function Boundaries
- {{예: `track-3`의 `agent/runner.py`는 `run_workflow(input_text: str) -> dict` 함수를 export한다.}}
- {{예: `track-5`의 E2E 테스트는 `http://localhost:3000`과 `http://localhost:8000/health`를 기준으로 검증한다.}}
