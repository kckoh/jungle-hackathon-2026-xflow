# Track PRD — track-2 ({{역할: 예. Backend API}})

> 이 파일은 `track-2` 에이전트가 매 반복마다 읽는 작업 지시서입니다.
> 모든 `{{ }}` 빈칸을 채우고 커밋해야 `bash ralph.sh track-2`가 실행됩니다.

## Track Info
- **Track ID**: `track-2`
- **Owner**: {{담당자 이름}}
- **Branch**: `feat/track-2`
- **Goal**: {{이 트랙이 완성해야 하는 목표 한 줄}}

## Owned Paths (수정 허용 경로)
> 에이전트는 아래 경로와 `tracks/track-2/PRD.md`, `tracks/track-2/progress.txt` 외의 파일은 절대 수정하지 마세요.
- `{{예: backend/app/}}`
- `{{예: backend/tests/}}`

## Read-Only References
- `PRD.md` (전체 기획)
- `CONTRACTS.md` (API·데이터 스키마 계약)
- `AGENTS.md` (전역 규칙)

## Agent Operating Rules (Ralph Loop)
- Complete **exactly ONE unchecked task** per iteration (the lowest-numbered `[ ]` in this file).
- Read `AGENTS.md`, `PRD.md`, `CONTRACTS.md`, `tracks/track-2/PRD.md`, and `tracks/track-2/progress.txt` first.
- Modify **ONLY** files under `Owned Paths`, plus `tracks/track-2/PRD.md` and `tracks/track-2/progress.txt`.
- Verify the task against its **Done when** criteria by running concrete checks before marking it complete.
- **If verification fails** (or if a shared contract/file outside `Owned Paths` must be changed): fix the issue and re-verify. If you still cannot satisfy **Done when**, do **NOT** mark `[x]` and do **NOT** commit — leave it `[ ]`, append `TASK <n> BLOCKED — <short reason>` to `tracks/track-2/progress.txt`, and stop.
- **If verification passes**: mark the task `[x]` in `tracks/track-2/PRD.md`, **append** a line to `tracks/track-2/progress.txt` (`TASK <n> DONE — <one-line summary>`, never delete history), and commit the task's code changes **together with `tracks/track-2/PRD.md` and `tracks/track-2/progress.txt`** in a single commit (`feat(track-2): task <n> — <summary>`).
- Do NOT run `git push`, `git merge`, or switch branches. Stop after completing ONE task.

## Tasks
<!-- 태스크 1개 = 10분 목표 / 15분 타임아웃 안에 끝낼 수 있는 크기. Done when은 실행 가능한 명령과 기대 출력으로 작성. -->
- [ ] 1. {{트랙 2 첫 번째 작업: 서버/라우터 뼈대 및 /health 엔드포인트}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 2. {{트랙 2 두 번째 작업: CONTRACTS.md 기반 핵심 API 엔드포인트 구현}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 3. {{트랙 2 세 번째 작업: 비즈니스 로직/저장소 연동 및 에러 응답 규격화}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 4. {{트랙 2 네 번째 작업: API 통합 테스트 작성 및 검증}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
