# Kịch bản video (5-10 phút)
1. **CRUD qua HTTPS**: mở domain, chỉ ổ khóa; tạo, sửa, click link, bấm số lượt bấm xem biểu đồ, xóa.
2. **Push thành công**: đổi chữ `<h1>` trong `client/src/App.jsx` → commit → push → Actions xanh → F5 web → Telegram ✅.
3. **Test hỏng**: trong `server/test/validate.test.js` đổi `false` của dòng `javascript:alert(1)` thành `true` → push → Actions đỏ, job deploy bị skip, web không đổi → Telegram ❌. Sau đó `git revert HEAD`.
4. **Sự cố**: `systemctl stop linkapp` → Grafana "App up" = 0 → chờ khoảng 1-2 phút → Telegram FIRING → `systemctl start linkapp` → RESOLVED.
