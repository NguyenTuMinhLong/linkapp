# LinkApp

[![Deploy](https://github.com/NguyenTuMinhLong/linkapp/actions/workflows/deploy.yml/badge.svg)](https://github.com/NguyenTuMinhLong/linkapp/actions/workflows/deploy.yml)

Web rút gọn link có thống kê lượt bấm, chạy trên một VPS với CI/CD, giám sát và cảnh báo qua Telegram.

**Demo:** https://43-240-116-133.sslip.io

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/web-dark.png">
  <img alt="Giao diện LinkApp với dữ liệu mẫu" src="docs/images/web-light.png">
</picture>

## Tính năng

- Tạo, sửa, xoá link rút gọn; mã tự sinh hoặc tự đặt
- Đếm lượt bấm, xem theo ngày (múi giờ Việt Nam)
- Giao diện tối giản, tự đổi sáng/tối, dùng được trên điện thoại

## Kiến trúc

```mermaid
flowchart LR
  U[Người dùng] -->|HTTPS 443| N[Nginx]
  N -->|file tĩnh| C[React build]
  N -->|/api, /r| A[Express :8080]
  A --> D[(PostgreSQL)]
  N -->|/grafana| G[Grafana]
  G --> P[Prometheus]
  P -->|/metrics| A
  P --> E[node-exporter]
  P --> M[Alertmanager]
  M --> T[Telegram]
```

Chỉ Nginx nhận kết nối từ ngoài. Các dịch vụ còn lại nghe trên `127.0.0.1`.

| Lớp | Công nghệ |
| --- | --- |
| Frontend | React 19, Vite |
| Backend | Node.js 24, Express 5, PostgreSQL |
| Hạ tầng | Ubuntu 24.04, Nginx, Let's Encrypt, systemd, ufw, fail2ban |
| CI/CD | GitHub Actions |
| Giám sát | Prometheus, Alertmanager, node-exporter, Grafana (Docker Compose) |

## CI/CD

Push lên `main` chạy `test → deploy → notify`.

- Test đỏ thì không deploy, bản đang chạy giữ nguyên.
- Deploy theo thư mục release và symlink; health check hỏng thì tự quay về bản trước.
- Mỗi lần chạy gửi một tin Telegram kèm người push, commit và link log.

![Lịch sử chạy workflow Deploy, gồm cả lần bị chặn do test hỏng](docs/images/pipeline.png)

## Giám sát

![Dashboard Grafana: CPU, RAM, đĩa, trạng thái app, request và độ trễ](docs/images/grafana.png)

| Cảnh báo | Điều kiện | Kéo dài |
| --- | --- | --- |
| `AppDown` | không scrape được app | 1 phút |
| `HighCPU` | CPU > 80% | 5 phút |
| `HighMemory` | RAM > 85% | 5 phút |
| `DiskAlmostFull` | đĩa > 85% | 10 phút |
| `HighErrorRate` | lỗi 5xx > 5% | 3 phút |

Cách xử lý từng cảnh báo nằm trong [Runbook](docs/RUNBOOK.md).

## API

| Method | Đường dẫn | Mô tả |
| --- | --- | --- |
| `GET` | `/api/health` | trạng thái app, database, commit đang chạy |
| `GET` | `/api/links` | danh sách link |
| `GET` | `/api/links/:id` | chi tiết và lượt bấm theo ngày |
| `POST` | `/api/links` | tạo link: `url`, `title`, `code` |
| `PUT` | `/api/links/:id` | sửa link |
| `DELETE` | `/api/links/:id` | xoá link |
| `GET` | `/r/:code` | chuyển hướng và ghi lượt bấm |

API chưa có đăng nhập: ai mở trang cũng tạo, sửa và xoá được link.

## Chạy local

```bash
cd server && npm ci && DATABASE_URL=postgres://user:pass@127.0.0.1:5432/linkapp npm start
cd client && npm ci && npm run dev
```

Chạy test: `cd server && npm test`. Dựng trên VPS mới: [docs/SETUP.md](docs/SETUP.md).

## Vận hành

```bash
su - deploy -c /opt/linkapp/rollback.sh   # quay về bản trước
sudo -u postgres linkapp-backup           # backup ngay (tự chạy 02:00)
```

## Cấu trúc

```
client/       giao diện React
server/       API Express và unit test
deploy/       script cài VPS, deploy, rollback, backup, cấu hình Nginx/systemd
monitoring/   Prometheus, Alertmanager, Grafana
docs/         hướng dẫn cài đặt và runbook
```
