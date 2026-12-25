#!/usr/bin/env bash
# Build and publish to the static host on 15.235.167.42 (see deploy/README.md).
#
#   scripts/deploy.sh                 test, build, sync build -> deploy/www/, start container
#   scripts/deploy.sh --check [url]   check the live site (default: the container)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE="$ROOT/deploy/docker-compose.yml"
CONTAINER=mai-kiem-tra
TEST_CMD=""     # empty: tests run only in GitHub Actions
BUILD_CMD="npm run build:web"
DIST="apps/game/dist"

container_url() {
  local ip
  ip="$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' "$CONTAINER" | awk '{print $1}')"
  [ -n "$ip" ] || { echo "Container $CONTAINER is not running." >&2; exit 1; }
  echo "http://$ip"
}

check() {
  local base="${1:-$(container_url)}" fails=0 h home js p
  base="${base%/}"
  pass() { echo "PASS  $1"; }
  fail() { echo "FAIL  $1"; fails=$((fails + 1)); }
  headers() { curl -s -D - -o /dev/null "$@" | tr -d '\r'; }

  h="$(headers "$base/")"
  grep -q '^HTTP/[0-9.]* 200' <<<"$h" && pass "home page is 200" || fail "home page is 200"
  grep -qi '^cache-control: no-cache' <<<"$h" && pass "home page is no-cache" || fail "home page is no-cache"
  home="$(curl -s "$base/")"
  js="$(grep -oE '(\./)?/?assets/[^"]*\.js' <<<"$home" | head -1 | sed 's#^\./##; s#^/##')"
  if [ -n "$js" ]; then
    h="$(headers "$base/$js")"
    grep -q '^HTTP/[0-9.]* 200' <<<"$h" && grep -qi '^cache-control:.*immutable' <<<"$h" \
      && pass "/$js is 200 and immutable" || fail "/$js is 200 and immutable"
  else
    fail "home page links an assets/*.js file"
  fi
  for p in /.git/config /package.json /no-such-page; do
    [ "$(curl -s -o /dev/null -w '%{http_code}' "$base$p")" = 404 ] && pass "$p is 404" || fail "$p is 404"
  done
  if [[ "$base" == https://* ]]; then
    h="$(headers "http://${base#https://}/")"
    grep -qE '^HTTP/[0-9.]* 30[18]' <<<"$h" && grep -qi '^location: https://' <<<"$h" \
      && pass "http redirects to https" || fail "http redirects to https"
  fi
  echo
  if [ "$fails" -eq 0 ]; then echo "All checks passed."; else echo "$fails check(s) failed."; exit 1; fi
}

if [ "${1:-}" = "--check" ]; then
  check "${2:-}"
  exit 0
fi

# Only the checkout the running container serves may publish. No container yet = first deploy.
served="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$CONTAINER" 2>/dev/null || true)"
if [ -n "$served" ] && [ "$served" != "$ROOT/deploy" ]; then
  echo "Refusing to deploy from $ROOT: the site is served from ${served%/deploy}." >&2
  exit 1
fi

cd "$ROOT"
if [ -n "$TEST_CMD" ]; then echo "== $TEST_CMD"; $TEST_CMD; fi
echo "== $BUILD_CMD"
$BUILD_CMD
[ -f "$DIST/index.html" ] || { echo "Build did not produce $DIST/index.html" >&2; exit 1; }
mkdir -p deploy/www
# New files land first; old ones are removed only at the end.
rsync -a --delete-delay "$DIST/" deploy/www/
docker compose -f "$COMPOSE" up -d
# A bind-mounted file keeps the old inode after git replaces it: restart when the config inside differs.
for f in nginx.conf:/etc/nginx/conf.d/default.conf headers.conf:/etc/nginx/snippets/headers.conf; do
  docker exec "$CONTAINER" cat "${f#*:}" | cmp -s - "deploy/${f%%:*}" || { docker restart "$CONTAINER" >/dev/null; echo "nginx config changed: restarted."; break; }
done
echo "Deployed. Run: scripts/deploy.sh --check"
