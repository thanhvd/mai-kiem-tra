#!/usr/bin/env bash
# Deploy the newest origin/main from this checkout (the deploy checkout,
# ~/deploy/mai-kiem-tra). Run by GitHub Actions over SSH as the forced
# command of the deploy key, or by hand on the server. See deploy/README.md.
#
# Stage 1 (the copy on disk): lock, fast-forward to origin/main, then exec
# stage 2 from the freshly pulled copy so script changes apply at once.
# Stage 2: npm ci if the lock file changed, build + publish, check over HTTPS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE="$HOME/deploy"
LOG="$STATE/auto-deploy-mai-kiem-tra.log"
LOCK="$STATE/.auto-deploy-mai-kiem-tra.lock"
SITE="https://mai-kiem-tra.thanhvu.work"

if [ "${1:-}" != "--stage2" ]; then
  # The SSH client's command is only a commit SHA for the log. Never run it.
  req="${SSH_ORIGINAL_COMMAND:-}"
  if [ -n "$req" ] && ! [[ "$req" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Rejected: expected nothing or a 40-character commit SHA." >&2
    exit 2
  fi

  mkdir -p "$STATE"
  # One deploy at a time. fd 9 stays open across exec, so stage 2 keeps the lock.
  exec 9>"$LOCK"
  echo "== $(date -Is) deploy requested ${req:-by hand}; waiting for lock"
  flock -w 900 9 || { echo "Another deploy held the lock for 15 minutes. Giving up."; exit 1; }

  # Only the lock holder touches the log: trim it, then copy everything to it
  # and to the caller.
  [ -f "$LOG" ] && tail -n 2000 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"
  exec > >(tee -a "$LOG") 2>&1
  echo "== $(date -Is) lock taken (request ${req:-by hand})"

  cd "$ROOT"
  if [ -n "$(git status --porcelain)" ]; then
    echo "The deploy checkout $ROOT has local changes. Not touching it:"
    git status --short
    exit 1
  fi
  old="$(git rev-parse HEAD)"
  git fetch --quiet origin main
  if ! git merge --ff-only --quiet origin/main; then
    echo "Cannot fast-forward $(git rev-parse --short HEAD) to origin/main ($(git rev-parse --short origin/main))."
    echo "Was main rewritten? Fix the deploy checkout by hand."
    exit 1
  fi
  exec "$ROOT/scripts/auto-deploy.sh" --stage2 "$old"
fi

old="${2:?}"
cd "$ROOT"
echo "== deploying $(git log -1 --format='%h %s')"
if [ ! -d node_modules ] || ! git diff --quiet "$old" HEAD -- package-lock.json; then
  echo "== npm ci"
  npm ci --no-audit --no-fund
fi
scripts/deploy.sh
echo "== checking $SITE"
scripts/deploy.sh --check "$SITE"
echo "== $(date -Is) deployed $(git rev-parse --short HEAD)"
