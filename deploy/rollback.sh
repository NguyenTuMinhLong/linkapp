#!/usr/bin/env bash
# Quay về release liền trước (hoặc: rollback.sh <sha>). Chạy bằng user deploy.
set -euo pipefail
BASE=/opt/linkapp
CUR="$(basename "$(readlink -f "$BASE/current")")"
TARGET="${1:-$(ls -1t "$BASE/releases" | grep -vx "$CUR" | head -n1)}"
[ -n "$TARGET" ] && [ -d "$BASE/releases/$TARGET" ] || { echo "Không có bản để rollback"; exit 1; }
ln -sfn "$BASE/releases/$TARGET" "$BASE/current"
sudo /usr/bin/systemctl restart linkapp
sleep 3
curl -fsS http://127.0.0.1:8080/api/health && echo " <- rollback về $TARGET"
