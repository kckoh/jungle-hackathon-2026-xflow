# Track PRD — track-1 ({{역할: 예. Frontend UI}})

> 이 파일은 `track-1` 에이전트가 매 반복마다 읽는 작업 지시서입니다.
> 모든 `{{ }}` 빈칸을 채우고 커밋해야 `bash ralph.sh track-1`이 실행됩니다.

## Track Info
- **Track ID**: `track-1`
- **Owner**: {{담당자 이름}}
- **Branch**: `feat/track-1`
- **Goal**: {{이 트랙이 완성해야 하는 목표 한 줄}}

## Owned Paths (수정 허용 경로)
> 에이전트는 아래 경로와 `tracks/track-1/PRD.md`, `tracks/track-1/progress.txt` 외의 파일은 절대 수정하지 마세요.
- `{{예: frontend/src/}}`
- `{{예: frontend/public/}}`

## Read-Only References
- `PRD.md` (전체 기획)
- `CONTRACTS.md` (API·데이터 스키마 계약)
- `AGENTS.md` (전역 규칙)

## Agent Operating Rules (Ralph Loop)
- Complete **exactly ONE unchecked task** per iteration (the lowest-numbered `[ ]` in this file).
- Read `AGENTS.md`, `PRD.md`, `CONTRACTS.md`, `tracks/track-1/PRD.md`, and `tracks/track-1/progress.txt` first.
- Modify **ONLY** files under `Owned Paths`, plus `tracks/track-1/PRD.md` and `tracks/track-1/progress.txt`.
- Verify the task against its **Done when** criteria by running concrete checks before marking it complete.
- **If verification fails** (or if a shared contract/file outside `Owned Paths` must be changed): fix the issue and re-verify. If you still cannot satisfy **Done when**, do **NOT** mark `[x]` and do **NOT** commit — leave it `[ ]`, append `TASK <n> BLOCKED — <short reason>` to `tracks/track-1/progress.txt`, and stop.
- **If verification passes**: mark the task `[x]` in `tracks/track-1/PRD.md`, **append** a line to `tracks/track-1/progress.txt` (`TASK <n> DONE — <one-line summary>`, never delete history), and commit the task's code changes **together with `tracks/track-1/PRD.md` and `tracks/track-1/progress.txt`** in a single commit (`feat(track-1): task <n> — <summary>`).
- Do NOT run `git push`, `git merge`, or switch branches. Stop after completing ONE task.

## Tasks
<!-- 태스크 1개 = 10분 목표 / 15분 타임아웃 안에 끝낼 수 있는 크기. Done when은 실행 가능한 명령과 기대 출력으로 작성. -->
- [ ] 1. {{트랙 1 첫 번째 작업: 뼈대/레이아웃 생성}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 2. {{트랙 1 두 번째 작업: 핵심 컴포넌트/기능 구현 (CONTRACTS.md 기준 Mock 연동 포함)}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 3. {{트랙 1 세 번째 작업: 실제 API/모듈 연동 및 상태 처리}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 4. {{트랙 1 네 번째 작업: 예외 처리·다듬기 및 검증}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
