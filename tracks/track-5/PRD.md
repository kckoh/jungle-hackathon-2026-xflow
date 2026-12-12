# Track PRD — track-5 ({{역할: 예. QA / Demo / Docs}})

> 이 파일은 `track-5` 에이전트가 매 반복마다 읽는 작업 지시서입니다.
> 모든 `{{ }}` 빈칸을 채우고 커밋해야 `bash ralph.sh track-5`가 실행됩니다.

## Track Info
- **Track ID**: `track-5`
- **Owner**: {{담당자 이름}}
- **Branch**: `feat/track-5`
- **Goal**: {{이 트랙이 완성해야 하는 목표 한 줄}}

## Owned Paths (수정 허용 경로)
> 에이전트는 아래 경로와 `tracks/track-5/PRD.md`, `tracks/track-5/progress.txt` 외의 파일은 절대 수정하지 마세요.
- `{{예: tests/}}`
- `{{예: demo/}}`

## Read-Only References
- `PRD.md` (전체 기획)
- `CONTRACTS.md` (API·데이터 스키마 계약)
- `AGENTS.md` (전역 규칙)

## Agent Operating Rules (Ralph Loop)
- Complete **exactly ONE unchecked task** per iteration (the lowest-numbered `[ ]` in this file).
- Read `AGENTS.md`, `PRD.md`, `CONTRACTS.md`, `tracks/track-5/PRD.md`, and `tracks/track-5/progress.txt` first.
- Modify **ONLY** files under `Owned Paths`, plus `tracks/track-5/PRD.md` and `tracks/track-5/progress.txt`.
- Verify the task against its **Done when** criteria by running concrete checks before marking it complete.
- **If verification fails** (or if a shared contract/file outside `Owned Paths` must be changed): fix the issue and re-verify. If you still cannot satisfy **Done when**, do **NOT** mark `[x]` and do **NOT** commit — leave it `[ ]`, append `TASK <n> BLOCKED — <short reason>` to `tracks/track-5/progress.txt`, and stop.
- **If verification passes**: mark the task `[x]` in `tracks/track-5/PRD.md`, **append** a line to `tracks/track-5/progress.txt` (`TASK <n> DONE — <one-line summary>`, never delete history), and commit the task's code changes **together with `tracks/track-5/PRD.md` and `tracks/track-5/progress.txt`** in a single commit (`feat(track-5): task <n> — <summary>`).
- Do NOT run `git push`, `git merge`, or switch branches. Stop after completing ONE task.

## Tasks
<!-- 태스크 1개 = 10분 목표 / 15분 타임아웃 안에 끝낼 수 있는 크기. Done when은 실행 가능한 명령과 기대 출력으로 작성. -->
- [ ] 1. {{트랙 5 첫 번째 작업: 데모용 샘플 입력/픽스처 데이터 생성}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 2. {{트랙 5 두 번째 작업: CONTRACTS.md 기준 E2E/스모크 테스트 스크립트 작성}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 3. {{트랙 5 세 번째 작업: 데모 시나리오 스크립트 및 실행 가이드 작성}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
- [ ] 4. {{트랙 5 네 번째 작업: 최종 발표/데모 체크리스트 및 프로젝트 실행 문서 정리}}
      **Done when:** {{실행 가능한 검증 명령과 기대 출력}}
