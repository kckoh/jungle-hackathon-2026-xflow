# 20분 중간 점검 & 5인 병렬 싱크 가이드

5명이 각자 `bash ralph.sh <track>`을 돌려 둔 뒤, **20분마다** 아래 순서대로 개인 점검 → 팀 병합/싱크를 진행합니다.
루프가 정체(`🛑 연속 N회 진전이 없어 중단`)되었거나 커밋 누락으로 중단되었을 때도 이 문서의 순서대로 복구하세요.

---

## 1. 개인 20분 체크포인트 (각자 터미널에서)

본인 트랙 이름을 `<track>`(예: `track-1`)으로 바꿔 실행합니다.

```bash
# 1) 전체 트랙 진행 현황 한눈에 보기
bash status.sh

# 2) 최근 커밋이 태스크별로 깔끔하게 쌓이고 있는지 확인
git log --oneline -5

# 3) 커밋되지 않고 남아 있는 변경 파일 확인 (+ Owned Paths 밖을 건드리지 않았는지 확인)
git status

# 4) 내 트랙 완료/차단 기록 확인 (BLOCKED 줄 확인)
tail -n 20 tracks/<track>/progress.txt

# 5) 가장 최근 로그의 마지막 50줄 확인
tail -n 50 "$(ls -t logs/<track>/ralph-*.log | head -1)"
```

---

## 2. 5인 팀 싱크 & `main` 병합 프로토콜 (20분/40분 체크포인트)

5개 트랙이 서로 다른 `Owned Paths`와 전용 `tracks/<track>/` 파일만 수정했다면, `main` 병합 시 충돌이 거의 발생하지 않습니다.

### A. 내 트랙 작업을 원격에 올리기 (각자)
1. 실행 중인 `ralph.sh`가 있다면 현재 반복이 끝난 뒤 `Ctrl+C`로 잠시 멈춥니다 (또는 `RALPH_MINUTES=20`으로 맞춰 자동 종료되게 둡니다).
2. 작업 트리가 깨끗한지 확인(`git status`) 후 푸시합니다.
```bash
git push -u origin feat/<track>
```

### B. `main`에 병합하고 각 브랜치 최신화 (통합 담당자 1명 → 전원 pull)
```bash
# [통합 담당자] 각 트랙 브랜치를 main에 병합 (PR 또는 로컬 merge)
git checkout main
git pull origin main
git merge --no-ff origin/feat/track-1 -m "merge: track-1"
git merge --no-ff origin/feat/track-2 -m "merge: track-2"
git merge --no-ff origin/feat/track-3 -m "merge: track-3"
git merge --no-ff origin/feat/track-4 -m "merge: track-4"
git merge --no-ff origin/feat/track-5 -m "merge: track-5"
git push origin main
```

```bash
# [전원 각자] 최신 main을 내 트랙 브랜치로 가져오기
git checkout feat/<track>
git fetch origin
git merge origin/main
```

### C. 공유 계약(`CONTRACTS.md`)이나 공통 의존성 변경이 필요할 때
- 에이전트가 `progress.txt`에 `TASK <n> BLOCKED — Need contract change: ...`를 남겼다면:
  1. 5명이 2분간 합의해 **`main` 브랜치에서만** `CONTRACTS.md` / `package.json` / `requirements.txt`를 수정·커밋·푸시합니다.
  2. 전원 각자 `feat/<track>`에서 `git fetch origin && git merge origin/main`을 실행합니다.
  3. 필요하면 `tracks/<track>/PRD.md`의 태스크를 갱신·커밋한 뒤 `bash ralph.sh <track>`을 재실행합니다.

---

## 3. PRD 체크(`[x]`)와 Git 커밋이 어긋난 경우

`ralph.sh`는 커밋이 누락되거나 작업 트리가 깨끗하지 않으면 작업 내용을 보존한 채 즉시 중단합니다.

| 상황 | 확인 방법 | 해결 방법 |
|------|-----------|-----------|
| **Case A. PRD는 `[x]`인데 커밋 누락/미커밋 파일 잔존** | `git status`에 수정된 파일 있음 | `Done when`을 만족하면 직접 커밋:<br>`git add -A && git commit -m "feat(<track>): task <n> — <요약>"`<br>불만족이면 Case C로 이동 |
| **Case B. 커밋은 됐는데 PRD가 `[ ]` 그대로** | `git log -1`에 태스크 커밋 있으나 PRD는 `[ ]` | `tracks/<track>/PRD.md`를 `[x]`로 바꾸고 `tracks/<track>/progress.txt`에 `TASK <n> DONE — <요약>` 추가 후 커밋 |
| **Case C. PRD는 `[x]`인데 실제 결과물이 미완성/오류** | 직접 실행 시 실패 | `tracks/<track>/PRD.md`에서 `[x]`를 `[ ]`로 되돌리고 커밋한 뒤, 아래 **4장(정체 대응)** 진행 |

---

## 4. 정체(Stall) 시 대응 순서

`🛑 [<track>] 연속 2회 진전이 없어 중단합니다.` 또는 타임아웃(`rc=3`)이 반복되면 아래 순서대로 조치합니다.

### 1단계: 태스크 쪼개기 (`tracks/<track>/PRD.md` 수정)
- 막힌 태스크를 **10분 안에 끝낼 수 있는 2~3개의 작은 태스크**로 나눕니다.
- `Done when`을 에이전트가 직접 실행해서 통과 여부를 판정할 수 있는 **명령 + 기대 출력**으로 구체화합니다.

### 2단계: `AGENTS.md`에 금지/가이드 규칙 추가
- 에이전트가 같은 실수를 반복하면(예: 다른 트랙 파일 수정 시도, 임의 패키지 설치) `AGENTS.md`에 금지 규칙을 한 줄 추가합니다.

### 3단계: 안전한 롤백 (스냅샷 커밋 → 백업 브랜치 → reset)
```bash
# 1) 실행 중인 ralph.sh 중단 확인
# 2) 현재 미커밋 변경 보존
git add -A
git commit -m "wip: backup before reset"

# 3) 백업 브랜치 생성
git branch "backup/<track>-$(date +%H%M)"

# 4) 안전했던 마지막 커밋 해시 확인
git log --oneline -10

# 5) 해당 커밋으로 되돌리기
git reset --hard <안전한-커밋-해시>
```

> 백업 브랜치에서 방금 수정해 둔 `tracks/<track>/PRD.md`만 꺼내오려면:
> ```bash
> git checkout backup/<track>-1420 -- tracks/<track>/PRD.md
> git add tracks/<track>/PRD.md && git commit -m "docs(<track>): restore refined PRD"
> ```

### 4단계: 재실행
```bash
git status   # working tree clean 확인
RALPH_MINUTES=20 bash ralph.sh <track>
```

---

## 5. 남은 시간에 맞춰 범위 줄이기 (Scope Cut)

| 남은 시간 | 판단 기준 및 행동 |
|-----------|-------------------|
| **60분 이상** | 5개 트랙 병렬 유지. 20분마다 `main` 싱크 |
| **40~60분** | 핵심 데모 시나리오에 직접 연결되지 않는 부가 태스크 삭제. `CONTRACTS.md` 동결 |
| **20~40분** | 새 기능 추가 중단. 통합 버그 수정 + `track-5` 데모/E2E 검증에 집중 (`RALPH_MINUTES=20`) |
| **20분 미만** | 모든 `ralph.sh` 종료. 현재 동작하는 `main` 버전을 보존하고 데모 영상·발표 준비 |

> **포기할 태스크 처리**: `ralph.sh`는 트랙 `PRD.md` 전체에서 `- [ ]` 줄을 찾으므로, 포기할 태스크는 **줄을 삭제하거나 `- [ ] `를 일반 글머리 `- `로 바꾼 뒤** 커밋하세요.
