# Runbook

| Alert | Ngưỡng / for | Kiểm tra | Xử lý | Leo thang khi |
|---|---|---|---|---|
| AppDown | up=0 / 1m | `systemctl status linkapp`, `journalctl -u linkapp -n 50` | `systemctl restart linkapp`; lỗi sau deploy thì rollback | restart 2 lần vẫn down |
| HighCPU | >80% / 5m | `top -o %CPU` | dừng process lạ; xem rate request trên Grafana | kéo dài > 30 phút |
| HighMemory | >85% / 5m | `free -h`, `docker stats` | restart service ngốn RAM, thêm swap | OOM killer chạy (`dmesg`) |
| DiskAlmostFull | >85% / 10m | `df -h`, `du -xh /var /opt` | `journalctl --vacuum-size=200M`, `docker image prune` | > 95% |
| HighErrorRate | 5xx >5% / 3m | `journalctl -u linkapp -n 100`, `systemctl status postgresql` | restart PostgreSQL hoặc rollback | không rõ nguyên nhân sau 15 phút |
