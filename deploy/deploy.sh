#!/usr/bin/env bash
# Chạy trên VPS bởi user deploy: deploy.sh <git-sha>. Health fail thì tự rollback.
set -euo pipefail
SHA="$1"
BASE=/opt/linkapp
NEW="$BASE/releases/$SHA"
PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"

switch_to() {
  ln -sfn "$1" "$BASE/current.tmp"
  mv -T "$BASE/current.tmp" "$BASE/current"
  sudo /usr/bin/systemctl restart linkapp
}

healthy() {
  for _ in $(seq 1 15); do
    if curl -fsS --max-time 3 http://127.0.0.1:8080/api/health | grep -q "\"version\":\"$1\""; then
      return 0
    fi
    sleep 2
  done
  return 1
}

rm -rf "$NEW"
mkdir -p "$NEW"
tar -xzf "/tmp/linkapp-$SHA.tar.gz" -C "$NEW"
rm -f "/tmp/linkapp-$SHA.tar.gz"
echo "$SHA" > "$NEW/server/VERSION"

switch_to "$NEW"
if ! healthy "$SHA"; then
  echo "Health check FAIL"
  if [ -n "$PREV" ] && [ -d "$PREV" ] && [ "$PREV" != "$NEW" ]; then
    echo "Rollback về $(basename "$PREV")"
    switch_to "$PREV"
  fi
  exit 1
fi
echo "Deploy OK: $SHA"
# giữ 5 bản gần nhất
cd "$BASE/releases" && ls -1t | tail -n +6 | xargs -r rm -rf
