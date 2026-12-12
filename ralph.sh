#!/usr/bin/env bash
# Multi-Track Ralph Loop runner for Antigravity (agy CLI) — 5-Person Hackathon Edition
# Based on DevFest 26 AFK Antigravity Ralph Guide, adapted for parallel multi-agent teamwork.
#
# Usage:
#   bash ralph.sh <track>
#   RALPH_MINUTES=60 bash ralph.sh track-1
#   RALPH_MODEL="gemini-4-hydrogen-medium" RALPH_MINUTES=60 bash ralph.sh track-2
#
# Each iteration = a FRESH agy session that re-reads:
#   - Root PRD.md, CONTRACTS.md, AGENTS.md (read-only shared context)
#   - tracks/<track>/PRD.md, tracks/<track>/progress.txt (track-owned state)
# does exactly ONE task, verifies it, marks [x], appends progress, and commits.
set -uo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"

TRACK="${1:-${RALPH_TRACK:-}}"
if [ -z "$TRACK" ]; then
  echo "사용법: bash ralph.sh <track>"
  echo "예시:   RALPH_MINUTES=60 bash ralph.sh track-1"
  echo
  echo "사용 가능한 트랙:"
  if [ -d "$REPO/tracks" ]; then
    for d in "$REPO"/tracks/*/; do
      [ -d "$d" ] && echo "  - $(basename "$d")"
    done
  else
    echo "  (tracks/ 폴더가 없습니다)"
  fi
  exit 1
fi

TRACK_DIR="tracks/$TRACK"
PRD="$TRACK_DIR/PRD.md"
PROGRESS="$TRACK_DIR/progress.txt"

if [ ! -f "$PRD" ]; then
  echo "🛑 $PRD 파일이 없습니다. 트랙 이름을 확인하세요."
  exit 1
fi

# Prevent running directly on main/master so 5 people don't collide on the default branch.
CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")"
if { [ "$CURRENT_BRANCH" = "main" ] || [ "$CURRENT_BRANCH" = "master" ]; } && [ "${RALPH_ALLOW_MAIN:-0}" != "1" ]; then
  echo "🛑 현재 브랜치가 '$CURRENT_BRANCH' 입니다. 5인 병렬 작업 시 충돌 방지를 위해 전용 브랜치에서 실행하세요."
  echo "   다음 명령으로 트랙 브랜치를 만들고 다시 실행하세요:"
  echo "     git checkout -b feat/$TRACK"
  echo "   (정말 $CURRENT_BRANCH 에서 실행해야 한다면 RALPH_ALLOW_MAIN=1 을 지정하세요.)"
  exit 1
fi

# macOS: keep the machine awake while the loop runs (lid must stay open).
if [ "$(uname)" = "Darwin" ] && [ -z "${RALPH_CAFFEINATED:-}" ] && command -v caffeinate >/dev/null; then
  RALPH_CAFFEINATED=1 exec caffeinate -i bash "$0" "$@"
fi

LOCK_DIR="$REPO/.ralph.${TRACK}.lock"
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  echo "🛑 이미 '$TRACK' 트랙의 ralph.sh 프로세스가 실행 중입니다 (.ralph.${TRACK}.lock 존재)."
  echo "   실행 중인 루프가 없다면 'rmdir .ralph.${TRACK}.lock' 후 다시 시도하세요."
  exit 1
fi
trap 'rmdir "$LOCK_DIR" 2>/dev/null || true' EXIT

MODEL="${RALPH_MODEL:-}"               # empty = use account default model (recommended)
MAX_ITERS="${RALPH_MAX_ITERS:-15}"
MAX_STALLS="${RALPH_MAX_STALLS:-2}"
MINUTES="${RALPH_MINUTES:-0}"          # 0 = no time budget
ITER_TIMEOUT_MIN=15
MIN_ITER_MIN=3                         # don't start an iteration with less time than this left

model_args=()
[ -n "$MODEL" ] && model_args=(--model "$MODEL")

mkdir -p "logs/$TRACK"
LOG="logs/$TRACK/ralph-$(date +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG") 2>&1

# Refuse to run on an unfilled track PRD template (placeholders look like {{...}}).
if grep -q '{{' "$PRD"; then
  echo "🛑 $PRD 에 아직 채우지 않은 {{ }} 칸이 있습니다:"
  grep -n '{{' "$PRD"
  exit 1
fi

if ! grep -qE '^- \[[ xX]\]' "$PRD"; then
  echo "🛑 $PRD 에 태스크 항목('- [ ] ...')이 없습니다. Tasks 섹션을 확인하세요."
  exit 1
fi

# Warn (non-blocking) if shared docs still have placeholders.
for shared_doc in PRD.md CONTRACTS.md; do
  if [ -f "$shared_doc" ] && grep -q '{{' "$shared_doc"; then
    echo "⚠️  공유 문서 $shared_doc 에 아직 채우지 않은 {{ }} 칸이 남아 있습니다. 팀 합의 후 채워두는 것을 권장합니다."
  fi
done

is_clean_tree() { [ -z "$(git status --porcelain 2>/dev/null)" ]; }
count_done() { grep -cE '^- \[[xX]\]' "$PRD" 2>/dev/null || true; }
# Done ONLY when track PRD.md exists and has no unchecked "- [ ]" tasks left.
all_done() { [ -f "$PRD" ] && ! grep -qE '^- \[ \]' "$PRD"; }

if ! is_clean_tree; then
  echo "🛑 작업 트리에 커밋되지 않은 변경이 있습니다. 먼저 커밋하거나 정리한 뒤 실행하세요."
  git status -s
  exit 1
fi

case "$(uname -s)" in
  Darwin) echo "☕ caffeinate 로 절전을 막고 있습니다. 노트북 덮개는 닫지 마세요." ;;
  *)      echo "⚠ Windows/Linux: 전원 설정에서 '절전 모드 안 함'으로 바꾸고 덮개를 닫지 마세요." ;;
esac

if all_done; then
  echo "✅ [$TRACK] 남은 태스크가 없습니다. $PRD 에 새 태스크('- [ ] ...')를 추가한 뒤 다시 실행하세요."
  exit 0
fi

# Ensure progress.txt exists
if [ ! -f "$PROGRESS" ]; then
  echo "🛑 $PROGRESS 파일이 없습니다. 먼저 생성하고 커밋하세요."
  exit 1
fi

# Keep operating rules in track PRD.md & AGENTS.md as the source of truth.
PROMPT="The project directory is: $REPO
You are assigned to track: $TRACK (branch: $CURRENT_BRANCH).
All file reads, file writes, and git commits MUST happen inside that exact directory.
cd into it first, then read:
1. ./AGENTS.md (global multi-agent rules & file ownership)
2. ./PRD.md and ./CONTRACTS.md (read-only shared architecture & interface contracts)
3. ./$PRD and ./$PROGRESS (your track's tasks and progress)

You are running ONE iteration of a Ralph Loop for track '$TRACK'.
Follow ./AGENTS.md and the \"Agent Operating Rules (Ralph Loop)\" section of ./$PRD EXACTLY.
Do NOT modify files outside your track's Owned Paths (plus ./$PRD and ./$PROGRESS)."

deadline=0
[ "$MINUTES" -gt 0 ] && deadline=$(( $(date +%s) + MINUTES * 60 ))
echo "▶ track=$TRACK  branch=$CURRENT_BRANCH  model=${MODEL:-account-default}  max_iters=$MAX_ITERS  minutes=$MINUTES  log=$LOG"

stalls=0
for i in $(seq 1 "$MAX_ITERS"); do
  if all_done && is_clean_tree; then
    echo "✅ [$TRACK] 모든 태스크 완료 — 루프를 종료합니다."
    exit 0
  fi

  timeout_min=$ITER_TIMEOUT_MIN
  if [ "$deadline" -gt 0 ]; then
    left=$(( (deadline - $(date +%s)) / 60 ))
    if [ "$left" -lt "$MIN_ITER_MIN" ]; then
      echo "⏰ [$TRACK] 시간 예산 ${MINUTES}분을 다 썼습니다. 점검 후 다시 실행하세요: bash ralph.sh $TRACK"
      exit 0
    fi
    [ "$left" -lt "$timeout_min" ] && timeout_min=$left
  fi

  echo "───────────────────────────── [$TRACK] Ralph iteration $i / $MAX_ITERS  ($(date +%H:%M), model: ${MODEL:-account-default})"
  before_head="$(git rev-parse HEAD 2>/dev/null || echo none)"
  before_done="$(count_done)"; before_done="${before_done:-0}"

  # exit code 3 = --print-timeout cut the turn short (requires agy >= 1.5.0)
  agy -p "$PROMPT" \
      ${model_args[@]+"${model_args[@]}"} \
      --add-dir "$REPO" \
      --mode accept-edits \
      --dangerously-skip-permissions \
      --print-timeout "${timeout_min}m" 2>&1
  rc=$?

  after_head="$(git rev-parse HEAD 2>/dev/null || echo none)"
  after_done="$(count_done)"; after_done="${after_done:-0}"

  if [ "$rc" -ne 0 ]; then
    if all_done && is_clean_tree; then
      echo "✅ [$TRACK] 모든 태스크 완료 (커밋 후 agy 종료 코드 rc=$rc) — $i 회 반복 후 종료합니다."
      exit 0
    fi
    stalls=$((stalls + 1))
    if [ "$rc" -eq 3 ]; then
      echo "❌ [$TRACK] agy 타임아웃 종료 (rc=3, ${timeout_min}m 초과). 무진전 $stalls/$MAX_STALLS"
    else
      echo "❌ [$TRACK] agy 비정상 종료 (rc=$rc). 무진전 $stalls/$MAX_STALLS"
    fi
  elif [ "$after_done" -gt "$before_done" ]; then
    if [ "$after_head" = "$before_head" ] || ! is_clean_tree; then
      echo "🛑 [$TRACK] 태스크($before_done → $after_done)는 체크됐지만 커밋이 누락되었거나 작업 트리가 깨끗하지 않습니다."
      echo "   작업 트리를 그대로 보존하고 중단합니다. docs/checkpoint-20min.md 2장을 확인하세요."
      git status -s
      exit 1
    fi
    echo "✔ [$TRACK] 진행: 태스크 $before_done → $after_done, 커밋 $after_head"
    stalls=0
    if all_done; then
      echo "✅ [$TRACK] 모든 태스크 완료 — $i 회 반복 후 종료합니다."
      exit 0
    fi
  else
    if ! is_clean_tree; then
      echo "🛑 [$TRACK] 태스크 완료 표시는 늘지 않았지만 작업 트리에 커밋되지 않은 변경이 남아 있습니다."
      echo "   작업 트리를 그대로 보존하고 중단합니다. docs/checkpoint-20min.md 2장을 확인하세요."
      if [ -f "$PROGRESS" ]; then
        blocked="$(grep 'BLOCKED' "$PROGRESS" | tail -n 3 || true)"
        [ -n "$blocked" ] && { echo "   최근 BLOCKED 기록:"; echo "$blocked" | sed 's/^/     /'; }
      fi
      git status -s
      exit 1
    fi
    stalls=$((stalls + 1))
    echo "⚠ [$TRACK] 이번 반복에서 완료된 태스크 없음 (완료 $after_done 개 유지). 정체 $stalls/$MAX_STALLS"
  fi

  if [ "$stalls" -ge "$MAX_STALLS" ]; then
    echo "🛑 [$TRACK] 연속 $stalls 회 진전이 없어 중단합니다. docs/checkpoint-20min.md 순서대로 점검하세요."
    if [ -f "$PROGRESS" ]; then
      blocked="$(grep 'BLOCKED' "$PROGRESS" | tail -n 3 || true)"
      if [ -n "$blocked" ]; then
        echo "   최근 BLOCKED 기록:"
        echo "$blocked" | sed 's/^/     /'
      fi
    fi
    echo "   확인: git log --oneline -5 ; git status ; tail $PROGRESS ; tail -50 $LOG"
    exit 1
  fi

  if [ "$stalls" -gt 0 ]; then sleep 15; else sleep 2; fi
done

echo "⚠️ [$TRACK] RALPH_MAX_ITERS=$MAX_ITERS 에 도달했습니다. 다시 실행하면 이어서 진행합니다."
exit 1
