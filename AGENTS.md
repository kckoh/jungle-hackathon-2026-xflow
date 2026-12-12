# AGENTS.md — 5-Person Parallel Ralph Loop Guardrails

> Antigravity(`agy`)는 매 세션 시작 시 이 파일을 자동으로 읽습니다.
> 5명의 에이전트가 같은 저장소에서 충돌 없이 병렬로 작업하기 위한 전역 규칙입니다.

## 1. 파일 소유권 (Strict File Ownership)
- **허용된 파일만 수정하세요**: 본인 트랙의 `tracks/<track>/PRD.md`에 명시된 **`Owned Paths`** 하위 파일과, 본인 트랙의 `tracks/<track>/PRD.md`, `tracks/<track>/progress.txt`만 생성·수정·삭제할 수 있습니다.
- **공유 문서 수정 금지**: 루트 `PRD.md`, `CONTRACTS.md`, `AGENTS.md`, `ralph.sh`, 그리고 **다른 트랙(`tracks/<other-track>/`)의 파일은 절대 수정하지 마세요.**
- **공유 계약 변경이 필요한 경우**: 임의로 공유 파일이나 다른 트랙 파일을 고치지 말고, 작업을 중단한 뒤 본인 트랙의 `progress.txt`에 `TASK <n> BLOCKED — Need contract change: <내용>`을 기록하고 종료하세요.

## 2. 인터페이스 계약 준수
- API 엔드포인트, 요청/응답 JSON 스키마, 공유 데이터 타입, 환경변수 이름은 반드시 루트 `CONTRACTS.md`를 따르세요.
- 다른 트랙이 아직 구현되지 않았더라도 `CONTRACTS.md` 기준으로 Mock/Stub을 사용해 본인 트랙을 독립적으로 검증하세요.

## 3. Git & 커밋 규칙
- 태스크 검증(`Done when`)이 통과했을 때만 커밋하세요.
- 커밋 메시지 형식: `feat(<track>): task <n> — <short summary>`
- 커밋에는 해당 태스크의 코드 변경 + `tracks/<track>/PRD.md` + `tracks/<track>/progress.txt`를 **단일 커밋**으로 함께 포함하세요.
- `git push`, `git merge`, `git rebase`, `git checkout main` 등 브랜치 이동/원격 조작은 절대 실행하지 마세요. (병합은 사람이 20분 체크포인트에서 수행합니다.)

## 4. 안전 및 품질 규칙
- API 키·비밀번호·토큰을 소스 코드에 하드코딩하지 마세요. `.env` 파일은 절대 커밋하지 마세요.
- 기존 테스트 파일을 삭제하거나 건너뛰지 마세요.
- 테스트용 서버/백그라운드 프로세스를 띄웠다면 검증이 끝난 뒤 반드시 종료하고 세션을 마치세요.
- 팀이 공통으로 합의하지 않은 무거운 외부 패키지를 임의로 설치하지 마세요.

## 5. 팀 추가 금지 규칙 (운영 중 반복 실수 발견 시 여기에 한 줄씩 추가)
- (예시) `package.json` 의존성 추가가 필요하면 `BLOCKED`로 보고한다.
