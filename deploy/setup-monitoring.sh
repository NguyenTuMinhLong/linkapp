#!/usr/bin/env bash
# Chạy bằng root trên VPS, từ thư mục repo: DOMAIN=app.example.com bash deploy/setup-monitoring.sh
# Token/mật khẩu được hỏi ẩn, chỉ lưu trên VPS.
set -euo pipefail
: "${DOMAIN:?thiếu DOMAIN}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"

if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  apt-get update && apt-get install -y docker.io docker-compose-v2
fi
systemctl enable --now docker

mkdir -p /opt/monitoring
cp -r "$REPO/monitoring/." /opt/monitoring/
cd /opt/monitoring

if [ ! -f .env ]; then
  read -rsp "Mật khẩu admin Grafana (chữ và số): " GPASS; echo
  (umask 077; printf "DOMAIN=%s\nGRAFANA_ADMIN_PASSWORD='%s'\n" "$DOMAIN" "$GPASS" > .env)
fi
if [ ! -f alertmanager/token ]; then
  read -rsp "Telegram bot token (Enter để bỏ qua, cài cảnh báo sau): " TOKEN; echo
  [ -z "$TOKEN" ] || (umask 077; printf '%s' "$TOKEN" > alertmanager/token)
fi
if [ -f alertmanager/token ]; then
  chown 65534:65534 alertmanager/token   # alertmanager chạy bằng user nobody
  read -rp "Telegram chat id: " CHAT_ID
  [[ "$CHAT_ID" =~ ^-?[0-9]+$ ]] || { echo "chat id phải là số"; exit 1; }
  sed "s/__CHAT_ID__/$CHAT_ID/" alertmanager/alertmanager.yml.tmpl > alertmanager/alertmanager.yml
  docker compose up -d --force-recreate
else
  echo "Chưa có Telegram: chạy Grafana + Prometheus trước. Chạy lại script này để bật cảnh báo."
  docker compose up -d --force-recreate node-exporter prometheus grafana
fi
docker compose ps
