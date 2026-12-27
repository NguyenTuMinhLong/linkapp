# LinkApp — Rút gọn link (Final Assignment DevOps)

React (Vite) · Express · PostgreSQL · Nginx · systemd · GitHub Actions · Prometheus · Alertmanager · Grafana

## Kiến trúc
```mermaid
flowchart LR
  U[Người dùng] -->|443| N[Nginx]
  N -->|file tĩnh| C[React build]
  N -->|/api, /r| A[Express 127.0.0.1:8080]
  A --> D[(PostgreSQL 127.0.0.1)]
  N -->|/grafana| G[Grafana :3001]
  P[Prometheus :9090] -->|/metrics| A
  P --> E[node-exporter :9100]
  G --> P
  P --> M[Alertmanager :9093] --> T[Telegram]
  GH[GitHub Actions] -->|SSH| N
  GH --> T
```

## Chạy local
```bash
cd server && npm ci && DATABASE_URL=postgres://user:pass@127.0.0.1:5432/linkapp npm start
cd client && npm ci && npm run dev
```

## Dựng từ đầu

### 1. DNS và SSH key
- Trỏ record A của domain về IP VPS.
- Trên máy cá nhân, tạo key riêng cho CD: `ssh-keygen -t ed25519 -f linkapp_deploy -N ""`
  (để file key NGOÀI thư mục repo).

### 2. Cài VPS (root)
```bash
git clone <repo-url> /root/linkapp && cd /root/linkapp
DOMAIN=<domain> EMAIL=<email> DEPLOY_PUBKEY="<nội dung linkapp_deploy.pub>" bash deploy/setup-vps.sh
```

### 3. GitHub → Settings → Secrets and variables → Actions
| Loại | Tên | Giá trị |
|---|---|---|
| Secret | `VPS_HOST` | IP VPS |
| Secret | `VPS_USER` | `deploy` |
| Secret | `VPS_SSH_KEY` | nội dung private key `linkapp_deploy` |
| Secret | `VPS_KNOWN_HOSTS` | dòng setup script in ra |
| Secret | `VPS_PORT` | chỉ cần nếu SSH không phải 22 |
| Secret | `TELEGRAM_BOT_TOKEN` | token từ BotFather |
| Secret | `TELEGRAM_CHAT_ID` | chat/group id |
| Variable | `DOMAIN` | domain (không có https://) |

Push lên `main` là deploy.

### 4. Monitoring (root, trên VPS)
```bash
DOMAIN=<domain> bash deploy/setup-monitoring.sh
```
Grafana: `https://<domain>/grafana/`. Tạo account Viewer: Administration → Users → New user, role Viewer.

## Kiểm tra
```bash
curl -I http://<domain>                  # 301 sang https
curl https://<domain>/api/health
curl -I https://<domain>/metrics         # 404
ss -ltnp                                 # 8080, 5432, 9090, 9093, 9100, 3001 chỉ ở 127.0.0.1
ufw status                               # SSH, 80, 443
certbot renew --dry-run
```

## Vận hành
- Rollback: `su - deploy -c /opt/linkapp/rollback.sh`
- Backup (tự chạy 02:00): `sudo -u postgres linkapp-backup`
- Khôi phục: `gunzip -c /var/backups/linkapp/<file>.sql.gz | sudo -u postgres psql -v ON_ERROR_STOP=1 linkapp`
- Xem thêm: [Runbook](docs/RUNBOOK.md)

## Gỡ toàn bộ khỏi VPS
```bash
cd /opt/monitoring && docker compose down -v
systemctl disable --now linkapp
rm -f /etc/systemd/system/linkapp.service /etc/nginx/sites-enabled/linkapp /etc/nginx/sites-available/linkapp \
      /etc/sudoers.d/linkapp /etc/cron.d/linkapp-backup /etc/linkapp.env /usr/local/bin/linkapp-backup
sudo -u postgres dropdb linkapp && sudo -u postgres dropuser linkapp
rm -rf /opt/linkapp /opt/monitoring /var/backups/linkapp && userdel -r deploy && userdel linkapp
systemctl reload nginx
```
