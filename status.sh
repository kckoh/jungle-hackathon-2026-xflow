#!/usr/bin/env bash
# Team Ralph Status Dashboard — shows progress across all tracks at a glance.
# Usage: bash status.sh
set -uo pipefail
REPO="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"

branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
echo "== Team Ralph Status (branch: $branch) =="
echo

if [ ! -d "$REPO/tracks" ]; then
  echo "tracks/ 폴더가 없습니다."
  exit 1
fi

printf "%-14s %-10s %-10s %s\n" "TRACK" "PROGRESS" "STATUS" "LATEST LOG"
printf "%-14s %-10s %-10s %s\n" "--------------" "----------" "----------" "----------------------------------------"

for d in "$REPO"/tracks/*/; do
  [ -d "$d" ] || continue
  track="$(basename "$d")"
  prd="$d/PRD.md"
  prog="$d/progress.txt"

  done_cnt=0
  todo_cnt=0
  if [ -f "$prd" ]; then
    done_cnt="$(grep -cE '^- \[[xX]\]' "$prd" 2>/dev/null || true)"
    todo_cnt="$(grep -cE '^- \[ \]' "$prd" 2>/dev/null || true)"
    done_cnt="${done_cnt:-0}"
    todo_cnt="${todo_cnt:-0}"
  fi
  total=$((done_cnt + todo_cnt))

  status="READY"
  if [ ! -f "$prd" ]; then
    status="NO_PRD"
  elif grep -q '{{' "$prd"; then
    status="TEMPLATE"
  elif [ "$total" -gt 0 ] && [ "$todo_cnt" -eq 0 ]; then
    status="DONE"
  elif [ -f "$prog" ] && grep -v '^#' "$prog" | tail -n 1 | grep -q 'BLOCKED'; then
    status="BLOCKED"
  elif [ -d "$REPO/.ralph.${track}.lock" ]; then
    status="RUNNING"
  elif [ "$done_cnt" -gt 0 ]; then
    status="IN_PROG"
  fi

  latest="-"
  if [ -f "$prog" ]; then
    last_line="$(grep -v '^#' "$prog" | grep -v '^[[:space:]]*$' | tail -n 1 || true)"
    [ -n "$last_line" ] && latest="$last_line"
  fi

  printf "%-14s %-10s %-10s %s\n" "$track" "${done_cnt}/${total}" "$status" "$latest"
done
echo
