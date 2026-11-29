# Thiết kế: Làm lại giao diện tab "Thiết bị ảo"

Ngày: 2026-11-29
Trạng thái: Đã duyệt qua mockup
Mockup: https://claude.ai/artifact/QMe1c2UcY8kGJjb5nuW2ux (board "Trang Thiết bị ảo — phương án A", "Cây + thiết bị IoT", "Các trạng thái của cây")

## 1. Mục tiêu

Tab `#sim-device` của `demo-dashboard.html` chạy được nhưng nhìn chưa ổn: cảnh SVG 300×200 quá đơn giản,
hướng dẫn là một bức tường chữ, nút bấm emoji xếp thành hàng dài, log nằm xa cảnh cây.
Mục tiêu là giao diện đủ đẹp để demo, cây và thiết bị IoT nhìn thật đẹp.

- **Mục tiêu:** làm lại bố cục, cảnh cây + thiết bị, log, thông báo, ngưỡng theo mockup phương án A.
- **Không làm:** không đổi lõi mô phỏng (`<script id="sim-core">`), không đổi server, không đổi hợp đồng MQTT,
  không đổi các tab khác.
- **Thất bại nếu:** khi demo phải cuộn lên xuống giữa cây và log; hoặc mất tính năng đang có
  (hướng dẫn, checklist, profile, Notify thật, cấu hình MQTT, kịch bản, điều khiển như App, ngưỡng).

## 2. Ràng buộc

- Vẫn là **một file** `demo-dashboard.html`, không build step. Thêm Google Fonts (Be Vietnam Pro,
  JetBrains Mono); ngoài ra chỉ có mqtt.js từ CDN như hiện tại.
- `<script id="sim-core">` và `<script id="profile-core">` giữ nguyên — `tests-js/*.test.mjs` phải vẫn pass.
- **Không dùng thẻ `<section>` bên trong tab:** CSS toàn trang có `section { display: none }` và
  điều hướng tab gỡ class `active` khỏi mọi `<section>`. Khối con dùng `<div>`.
- Dữ liệu từ broker (log, thông báo, TFT message) chỉ đi qua `textContent` / `setAttribute`, không bao giờ `innerHTML`.
- `prefers-reduced-motion: reduce` tắt mọi chuyển động của cảnh.
- Độ rộng thật: tab nằm cạnh menu 240px và `main` có padding 48px mỗi bên, nên ở màn 1440px nội dung
  chỉ ~1100px. Log phải nằm cạnh cây từ ~1000px trở lên; hẹp hơn thì xuống dưới.
- Id mà code khác đang dùng phải giữ nguyên:
  `sim-id`, `sim-name`, `sim-start`, `sim-stop`, `sim-badge`, `sim-mode`, `sim-mode2`, `sim-error`,
  `sim-mqtt-host`, `sim-mqtt-user`, `sim-mqtt-pass` (profile-core điền vào),
  `sim-log`, `sim-log-filter`, `sim-scenarios`, `sim-app`, `sim-app-status`, `sim-auto`, `sim-thr`,
  `sim-thr-save`, `sim-thr-default`, `sim-thr-status`, `sim-cut-banner`,
  `sim-notify-toggle`, `sim-notify-state`, `sim-notify-forward`, `sim-notify-fwd-status`, `sim-notify-list`.

## 3. Cách làm (Approaches)

- **A — đã chọn:** viết lại markup + CSS của `#sim-device`, sửa bộ điều khiển tab tại chỗ
  (`render`, `renderScene`, `renderLog`, `renderNotify`, vài handler), giữ lõi và luồng MQTT/API.
  Rủi ro thấp nhất, test hiện có vẫn bảo vệ phần logic.
- B — tách tab thành trang riêng hoặc dùng framework: loại, vì phá "một file mang đi được"
  và test đang đọc block script ngay trong file HTML.
- C — chỉ đổi CSS, giữ markup: loại, vì không đạt bố cục log cạnh cây và cảnh SVG cũ quá đơn giản.

## 4. Thiết kế

Bố cục từ trên xuống (theo mockup phương án A):

1. **Đầu tab:** nhãn "Demo Dashboard · Giả lập", tiêu đề "Thiết bị ảo", 1 đoạn mô tả topic;
   bên phải 2 nút bật/tắt panel: **Hướng dẫn**, **Cài đặt MQTT** (`aria-expanded`).
2. **Dải "Trước khi chạy":** đã đăng nhập tab Kết nối · credential HiveMQ riêng · giữ tab hiển thị.
3. **Panel Hướng dẫn** (ẩn mặc định), 3 cột: Bắt đầu nhanh (5 bước + lệnh chạy server có Copy),
   Checklist test (11 mục, ô tick chỉ trong phiên, không lưu), Sự cố thường gặp (10 mục `<details>`);
   dưới cùng: cảnh báo ESP32 thật + lệnh test tự động có Copy. Nội dung lấy nguyên từ hướng dẫn hiện tại.
4. **Thanh thiết bị:** Device ID, Tên, Khởi động / Dừng, badge trạng thái (`sim-badge`),
   badge chế độ (`sim-mode`), đồng hồ "Telemetry kế tiếp sau N giây".
   Panel MQTT (host / user / password) ẩn mặc định; `start()` tự mở khi thiếu thông tin.
5. **`sim-error`** ngay dưới thanh thiết bị.
6. **Hàng chính** (hai cột, cao bằng nhau):
   - Trái: cảnh cây + thiết bị; băng đè lên cảnh khi pin cạn (`sim-cut-banner`, nút Sạc đầy),
     mất kết nối (nút Kết nối lại), chưa chạy (nút Khởi động); dưới cảnh là **Kịch bản** chia nhóm
     Đất / Nước / Pin / Thời gian / Kết nối + Reset; rồi **Điều khiển như App**: Tự động / Thủ công
     (`aria-pressed` theo `st.mode`), Bơm Tưới / Tắt, Đèn Bật / Tắt (chấm màu + chữ ngắn theo telemetry),
     dòng kết quả gọi API (`sim-app-status`).
   - Phải: **Nhật ký MQTT** — tiêu đề + `sim-log-filter`, chú giải màu, danh sách cuộn, cao bằng cột trái.
7. **Hàng 2:** Cảm biến (độ ẩm đất có thanh ngưỡng, ánh sáng, pin, nhiệt độ, độ ẩm không khí, áp suất,
   bồn nước) và Thông báo.
8. **Chế độ tự động & ngưỡng:** 3 nhóm Tưới / Đèn / Pin, ô số có đơn vị, ô sửa dở viền vàng,
   nút "Lưu ngưỡng (N)" đếm ô đang sửa; `sim-mode2` hiện chế độ.
9. **Gợi ý MCP:** lệnh share kèm Copy.

**Cảnh cây + thiết bị:** chuyển `Scene.dc.html` của mockup thành SVG inline (viewBox 640×440), id tiền tố `sc-`.
`renderScene(t)` chỉ `setAttribute` / `textContent`:

- Đêm khi `t.light_lux < st.config.lux_on`: trời, đồi, trăng sao, lớp phủ tối.
- Độ khoẻ `k = clamp((soil − 15) / 30, 0, 1)`: màu 3 lớp lá, quả mờ dần, tán rũ, lá rụng khi đất < 25.
- Bơm, ống chảy, giọt nước theo `pump_on && water_ok`; mực bồn theo `water_ok`; đèn LED + quầng sáng theo `light_on`, `light_pwm`.
- Màn TFT: dòng 1 = id + mode, dòng 2 = `st.message` nếu có, không thì đất/bơm, dòng 3 = pin/đèn hoặc `-- offline --`.
- Đèn báo MQTT, pin trên hộp ESP32, nhãn dưới mỗi thiết bị.
- Chuyển động dùng CSS keyframes (tán đung đưa, mây trôi, nước chảy, giọt rơi, đèn nháy, sao lấp lánh), tắt khi reduced-motion.
- Trước khi Start, cảnh hiện trạng thái mặc định và bị lớp "Thiết bị ảo chưa chạy" phủ lên.

**Nhật ký:** giữ `logEntries` (gộp ×N, tối đa 50). Mỗi dòng là `<details>`:
giờ · nhãn loại (màu theo kind) · tóm tắt (telemetry → "đất 62% · bơm off · đèn off · pin 86%",
còn lại → payload gọn). Mở ra thấy topic đầy đủ + JSON đẹp. Tên kịch bản lấy từ `data-label`
của nút, không cắt chữ đầu nữa.

**Thông báo:** `sim-notify-toggle` thành công tắc (`role="switch"`, `aria-checked`).
Script Profile đọc `aria-checked` thay vì chữ "Tắt". Thẻ thông báo có icon theo mức độ
(SVG clone từ `<template>`), tiêu đề + chi tiết từ `Sim.notifyView`, giờ, tên event;
mở ra thấy payload gốc.

**Nhìn chung:** nền tối slate + xanh ngọc như mockup; font Be Vietnam Pro + JetBrains Mono chỉ áp trong
`#sim-device`; icon SVG nét, không emoji trong tab (nút menu "📟 Thiết bị ảo" giữ nguyên).

## 5. Để người làm tự quyết

Tên class CSS, đường icon, mốc responsive chi tiết, cách chia nhỏ hàm render. Giữ đúng hành vi ở mục 4.

## 6. Kiểm thử

- `node --test "tests-js/*.test.mjs"` vẫn pass (không đổi lõi).
- Mở trang bằng trình duyệt ở 1440px và 1920px: log nằm cạnh cây; không lỗi console.
- Chạy checklist 11 mục với server local như hướng dẫn hiện tại.
