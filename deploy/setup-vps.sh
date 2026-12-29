#!/usr/bin/env bash
# Chạy 1 lần bằng root trên VPS Ubuntu, từ thư mục repo:
#   DOMAIN=app.example.com [EMAIL=you@example.com] DEPLOY_PUBKEY="ssh-ed25519 AAAA..." bash deploy/setup-vps.sh
set -euo pipefail
: "${DOMAIN:?thiếu DOMAIN}" "${DEPLOY_PUBKEY:?thiếu DEPLOY_PUBKEY (public key cho GitHub Actions)}"
[ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root"; exit 1; }
REPO="$(cd "$(dirname "$0")/.." && pwd)"

# Không đè lên app của lab cũ
if ! systemctl is-active --quiet linkapp && ss -ltn | grep -qE ':8080\b'; then
  echo "Cổng 8080 đang bị chiếm (lab cũ?). Kiểm tra: ss -ltnp | grep 8080"; exit 1
fi

apt-get update
apt-get install -y nginx postgresql certbot python3-certbot-nginx ufw fail2ban curl openssl
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

# VPS ít RAM: thêm swap để monitoring không bị OOM
if [ -z "$(swapon --show)" ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

id linkapp >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin linkapp
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
grep -qxF "$DEPLOY_PUBKEY" /home/deploy/.ssh/authorized_keys || echo "$DEPLOY_PUBKEY" >> /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

install -d -o deploy -g deploy -m 755 /opt/linkapp /opt/linkapp/releases
install -m 755 "$REPO/deploy/deploy.sh" "$REPO/deploy/rollback.sh" /opt/linkapp/
echo "deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart linkapp" > /etc/sudoers.d/linkapp
chmod 440 /etc/sudoers.d/linkapp
visudo -cf /etc/sudoers.d/linkapp

systemctl enable --now postgresql
if [ ! -f /etc/linkapp.env ]; then
  DBPASS="$(openssl rand -hex 24)"
  sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='linkapp'" | grep -q 1 \
    || sudo -u postgres psql -c "CREATE ROLE linkapp LOGIN"
  echo "ALTER ROLE linkapp PASSWORD '$DBPASS'" | sudo -u postgres psql -q
  sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='linkapp'" | grep -q 1 \
    || sudo -u postgres createdb -O linkapp linkapp
  (umask 027; printf 'PORT=8080\nDATABASE_URL=postgres://linkapp:%s@127.0.0.1:5432/linkapp\n' "$DBPASS" > /etc/linkapp.env)
  chgrp linkapp /etc/linkapp.env
fi

install -m 644 "$REPO/deploy/linkapp.service" /etc/systemd/system/linkapp.service
systemctl daemon-reload
systemctl enable linkapp   # start ở lần deploy đầu tiên

sed "s/__DOMAIN__/$DOMAIN/g" "$REPO/deploy/nginx.conf" > /etc/nginx/sites-available/linkapp
ln -sfn /etc/nginx/sites-available/linkapp /etc/nginx/sites-enabled/linkapp
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable --now nginx
systemctl reload nginx

# Mở SSH trước khi bật ufw để không tự khóa mình
# Lấy cổng SSH đang nghe thật (Ubuntu 24.04 dùng socket activation)
SSH_PORT="$(ss -ltnpH | awk '/"sshd"/{n=split($4,a,":"); print a[n]; exit}')"
[ -n "$SSH_PORT" ] || SSH_PORT="$(sshd -T | awk '/^port /{print $2; exit}')"
ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
systemctl enable --now ufw   # một số image VPS tắt sẵn service, reboot sẽ mất tường lửa
systemctl enable --now fail2ban

if [ -n "${EMAIL:-}" ]; then ACCOUNT=(-m "$EMAIL"); else ACCOUNT=(--register-unsafely-without-email); fi
certbot --nginx -n --agree-tos "${ACCOUNT[@]}" -d "$DOMAIN" --redirect --keep-until-expiring
systemctl enable --now certbot.timer

install -d -o postgres -g postgres -m 700 /var/backups/linkapp
install -m 755 "$REPO/deploy/backup.sh" /usr/local/bin/linkapp-backup
echo "0 2 * * * postgres /usr/local/bin/linkapp-backup >> /var/backups/linkapp/backup.log 2>&1" > /etc/cron.d/linkapp-backup

echo
echo "XONG. ufw đang mở:"; ufw status
echo "Giá trị cho GitHub secret VPS_KNOWN_HOSTS (thay HOST bằng IP VPS):"
echo "HOST $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
[ "$SSH_PORT" = 22 ] || echo "SSH port là $SSH_PORT: đặt secret VPS_PORT=$SSH_PORT, known_hosts dùng [HOST]:$SSH_PORT"
