#!/usr/bin/env bash
# Cron chạy bằng user postgres, giữ 7 bản gần nhất
set -euo pipefail
DIR=/var/backups/linkapp
FILE="$DIR/linkapp-$(date +%F_%H%M).sql.gz"
umask 077
pg_dump --clean --if-exists linkapp | gzip > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
ls -1t "$DIR"/linkapp-*.sql.gz | tail -n +8 | xargs -r rm -f
echo "Backup: $FILE"
