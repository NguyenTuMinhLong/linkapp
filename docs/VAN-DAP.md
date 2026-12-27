# Ôn vấn đáp

**Vì sao Nginx đứng trước app?** Một điểm vào duy nhất: lo TLS, serve file tĩnh, rate limit; app chỉ nghe 127.0.0.1 nên không truy cập thẳng được.

**Vì sao `/metrics` không lộ ra ngoài?** App bind localhost, Nginx chỉ proxy `/api` và `/r`, `/metrics` trả 404.

**Vì sao monitoring dùng `network_mode: host`?** Để Prometheus scrape được app ở 127.0.0.1 của VPS. Mỗi service tự đặt listen 127.0.0.1. Port Docker publish bằng `ports:` có thể đi vòng qua ufw, cách này tránh được.

**`needs: test` để làm gì?** Job deploy chỉ chạy khi test xanh.

**`if: always()` ở notify?** Vẫn gửi tin khi test/deploy fail hoặc bị skip.

**`deploy.sh` làm gì?** Giải nén vào `releases/<sha>`, đổi symlink `current`, restart, gọi health và so version với sha; fail thì trỏ symlink về bản cũ.

**User `deploy` có quyền gì?** Chỉ sudo đúng một lệnh `systemctl restart linkapp`.

**Vì sao cần `VPS_KNOWN_HOSTS`?** Để runner xác nhận đúng server, chống giả mạo giữa đường.

**CPU 80% / `for: 5m`, sao không báo ngay?** CPU tăng vọt ngắn (build, restart) là bình thường; chỉ báo khi kéo dài.

**Sao AppDown chỉ 1m?** App chết ảnh hưởng người dùng ngay; 1 phút đủ bỏ qua restart lúc deploy.

**App tự sống lại nhờ đâu?** systemd `Restart=always` + `enable`; container dùng `restart: unless-stopped`.

**Sao dùng Histogram cho latency?** Tính được percentile (p95), trung bình che mất request chậm.

**Deploy có zero-downtime không?** Không. Restart làm gián đoạn khoảng 1-2 giây.
