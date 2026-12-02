# Làm lại giao diện tab "Thiết bị ảo" — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay giao diện tab `#sim-device` trong `demo-dashboard.html` bằng thiết kế mockup phương án A (cảnh cây quất + thiết bị IoT mới, log nằm cạnh cây), giữ nguyên toàn bộ hành vi MQTT / API / profile.

**Architecture:**
- Thêm block hàm thuần `<script id="sim-view">` (`window.SimView`), test bằng `node --test`. Block này tính mọi giá trị hiển thị: màu cảnh, dòng TFT, nhãn, tóm tắt log, đồng hồ đếm.
- Viết lại markup + CSS của `#sim-device`, rồi sửa bộ điều khiển tab tại chỗ để vẽ bằng `SimView`.
- Lõi mô phỏng `sim-core` và `profile-core` không đổi.

**Tech Stack:** HTML/CSS/JS thuần trong một file, mqtt.js 5 (CDN có sẵn), Google Fonts (Be Vietnam Pro, JetBrains Mono), `node:test` (Node ≥ 18), Playwright MCP để kiểm tra trực quan.

**Spec:** `docs/superpowers/specs/2026-11-29-virtual-device-ui-redesign-design.md`
**Mockup nguồn (để port markup, màu, toạ độ SVG):** `docs/superpowers/specs/2026-11-29-virtual-device-ui-mockup/Main.dc.html` (cả trang) và `Scene.dc.html` (cảnh SVG + công thức màu trong `renderVals()`). Ảnh live: https://claude.ai/artifact/QMe1c2UcY8kGJjb5nuW2ux

## Global Constraints

- Một file `demo-dashboard.html`, không build step. Chỉ thêm 1 `<link>` Google Fonts: `family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap`.
- `<script id="sim-core">` và `<script id="profile-core">` không đổi một ký tự; `node --test "tests-js/*.test.mjs"` phải pass sau mỗi task.
- **Không dùng thẻ `<section>` bên trong `#sim-device`**: CSS toàn trang có `section { display: none }`, và điều hướng tab gỡ class `active` khỏi mọi `<section>`.
- Dữ liệu từ broker (log, thông báo, `st.message` trên TFT) chỉ đi qua `textContent` / `setAttribute`, không bao giờ `innerHTML`.
- Giữ các id: `sim-id sim-name sim-start sim-stop sim-badge sim-mode sim-mode2 sim-error sim-mqtt-host sim-mqtt-user sim-mqtt-pass sim-log sim-log-filter sim-scenarios sim-app sim-app-status sim-auto sim-thr sim-thr-save sim-thr-default sim-thr-status sim-cut-banner sim-notify-toggle sim-notify-state sim-notify-forward sim-notify-fwd-status sim-notify-list`.
- Bảng màu (CSS custom properties trên `#sim-device`):
  - nền khối `--card:#111b2d`, viền `--line:#1f2c44`, khối trong `--tile:#0d1626`, viền trong `--tile-line:#1c2940`, log `--term:#070d18`
  - chữ `--ink:#e5edf7`, `--ink-strong:#f1f5f9`, `--muted:#94a3b8`, `--subtle:#8b9ab0`
  - nhấn `--accent:#34d399`; nút chính nền `#10b981` chữ `#04241a`; nút phụ nền `#0f1828` viền `#263552` chữ `#dbe4f0`
- Font chỉ áp trong `#sim-device`: thân `'Be Vietnam Pro', Inter, system-ui, sans-serif`; mono `'JetBrains Mono', ui-monospace, monospace`.
- Icon là SVG nét (`stroke="currentColor"`, `stroke-width="1.75"`), không emoji trong tab. Nút menu "📟 Thiết bị ảo" giữ nguyên.
- Mọi chuyển động của cảnh là CSS keyframes, tắt trong `@media (prefers-reduced-motion: reduce)`.
- Chu kỳ mô phỏng giữ `TICK_MS = 10000`; log tối đa `LOG_MAX = 50`, gộp dòng trùng thành ×N như hiện tại.
- Làm trên nhánh `feat/sim-ui-redesign` (repo đang ở `main`).

## Review Focus

1. **Màn 1440px:** nội dung tab chỉ ~1100px (menu 240px + padding `main`). Log vẫn phải nằm cạnh cây, và chỉ xuống dưới khi nội dung hẹp hơn ~1000px. → Task 2, Step 6.
2. **Payload độc từ broker:** lệnh `{"message":"<img src=x onerror=alert(1)>"}` hoặc payload log/notify chứa HTML phải hiện nguyên văn, không tạo phần tử. → Task 2, Step 7 (TFT) và Task 3, Step 4 (log).
3. **Chọn Profile khi công tắc Thông báo đã đổi kiểu:** profile `notify:true` phải bật công tắc đang tắt, `notify:false` phải tắt công tắc đang bật, và không bấm khi đã đúng trạng thái. → Task 4, Step 4.
4. **Bấm kịch bản / điều khiển / băng trên cảnh trước khi Start:** phải hiện `sim-error` "Bấm Khởi động trước." ngay dưới thanh thiết bị, không ném lỗi console. → Task 2, Step 7.
5. **Giảm chuyển động:** với `prefers-reduced-motion: reduce`, tán cây, nước chảy, giọt rơi, mây, đèn nháy, sao đều đứng yên. → Task 2, Step 6.

## Harness kiểm tra (dùng ở mọi task có bước Playwright)

`tests-js/sim-ui-stub.js` (tạo ở Task 2) là init script cho Playwright. Nó cho phép bấm **Khởi động** mà không cần server hay HiveMQ:
- Ghi localStorage `planttree-tester-cfg` = `{"host":"localhost","port":"8000","device":"SIM_Zone1","token":"stub"}` và `planttree-sim-mqtt` = `{"host":"stub.local","user":"u","pass":"p"}`.
- Bọc `window.fetch`:
  - `POST …/api/devices/register` → 201 `{}`.
  - `GET …/api/devices/SIM_*` → 200 `{"deviceId":"SIM_Zone1","controlMode":"auto","simNotifyForward":false}`.
  - `…/api/control/…` và `PUT …/sim-notify` → 200 `{"notifyConfigured":true}`.
  - Còn lại → fetch thật.
- Định nghĩa `window.mqtt` bằng `Object.defineProperty(window, 'mqtt', { value: stub, writable: false })`, để script CDN không ghi đè được.
  - `stub.connect()` trả client giả có `on`, `subscribe(t,o,cb)`, `publish(t,p,o,cb)`, `end`, `connected`, `options`.
  - Mỗi client được đẩy vào `window.__mqttClients`, kèm `emit(event, ...args)`; client tự `emit('connect')` sau 50ms.
- Giả lệnh server: `__mqttClients[0].emit('message', 'xmini-sim/SIM_Zone1/control', new TextEncoder().encode('{"pump":true}'))`.

Cách mở trang:
1. `browser_run_code_unsafe` với `await page.addInitScript({ path: '<abs>/tests-js/sim-ui-stub.js' })`.
2. `browser_navigate` tới `file:///<abs>/demo-dashboard.html`.
3. Bấm nút menu `[data-target=sim-device]`.

---

### Task 1: Hàm hiển thị thuần `SimView` + test

**Files:**
- Modify: `demo-dashboard.html` — thêm `<script id="sim-view">` ngay sau `</script>` của `sim-core` (dòng ~3916), cùng kiểu IIFE gán `window.SimView`.
- Create: `tests-js/sim-view.test.mjs` — nạp block giống `sim-core.test.mjs`: regex `/<script id="sim-view">([\s\S]*?)<\/script>/`, `new Function('window', block)(win)`. Nạp thêm `sim-core` để có `SimCore.createState` / `toTelemetry`.

**Interfaces:**
- Produces (`window.SimView`):
  - `mix(a: '#rrggbb', b: '#rrggbb', k: number) → 'rgb(r,g,b)'` — nội suy tuyến tính từng kênh, `Math.round`, `k` kẹp 0..1.
  - `telemetrySummary(t) → string` — `'đất {soil}% · bơm {ON|off} · đèn {pwm|off} · pin {pct}%'`, thêm `' · hết nước'` khi `!water_ok`.
  - `sceneModel(t, opts: { luxOn: number, message: string, offline: boolean }) → SceneModel`, với các khoá:
    - trời & khung cảnh: `night, health, skyFill, hillFar, hillNear, dayOpacity, nightOpacity, tint`
    - bồn & bơm: `waterY, waterH, pumpBand, pumpLed, flowOpacity`
    - đất & cây: `soilFill, leafDark, leafMid, leafLight, fruitOpacity, droop, fallenOpacity`
    - đèn: `ledStrip, glowOpacity, coneOpacity`
    - hộp ESP32: `screenBg, screenFg, tft: [string, string, string], ledColor, ledBlink: boolean, battW, battColor`
    - nhãn: `labels: { tank, pump, soil, ctrl, lamp }` (mỗi cái `{ text, ink }`), và `ariaLabel`
  - `soilTag(t, cfg) → { text: 'Đang tưới'|'Khô'|'Ẩm'|'Vừa đủ', tone: 'info'|'warn'|'wet'|'ok' }`
  - `logBadge(kind) → string`:

    | kind | badge |
    |------|-------|
    | tick | `↑ tự gửi 10s` |
    | scn | `↑ kịch bản` |
    | up | `↑ sau lệnh` |
    | down | `↓ lệnh` |
    | cfg | `↑ config` |
    | warn | `bỏ qua` |
    | err | `lỗi` |
    | khác | `kind` |

  - `logSummary(entry: { payload: string, label: string }) → string`
    - payload là JSON có `soil_percent` → `telemetrySummary`.
    - payload là JSON khác → `JSON.stringify` gọn.
    - payload không parse được → nguyên văn.
    - Có `label` thì thêm tiền tố `label + ' · '`.
  - `countdownText(msLeft: number|null) → string` — `null` → `'Không gửi telemetry'`; còn lại → `'Telemetry kế tiếp sau ' + Math.max(1, Math.ceil(msLeft/1000)) + ' giây'`.

Công thức `sceneModel` lấy đúng từ `renderVals()` của `Scene.dc.html`, với các thay đổi sau:
- Đầu vào là telemetry thật: `night = t.light_lux < opts.luxOn`; độ khoẻ `health = clamp((soil_percent − 15)/30, 0, 1)`.
- `pumping = t.pump_on && !t.batt_cut`; `flowOpacity = pumping && t.water_ok ? 1 : 0`.
- `light = t.light_on && !t.batt_cut`; dùng `t.light_pwm`.
- Pin thấp lấy từ `t.low_batt`, không tính lại.
- id gradient đổi tiền tố `pt` → `sc`: `skyFill` là `'url(#scSkyDay)'` hoặc `'url(#scSkyNight)'`.
- Dòng TFT:
  - `tft[0]` = id 9 ký tự đầu viết hoa, đệm tới 10 ký tự, + `AUTO`|`MAN`.
  - `tft[1]` = `'!! PIN CAN !!'` khi cạn pin; ngược lại `opts.message` cắt 16 ký tự nếu có; ngược lại `'DAT {soil}% BOM {ON|OFF}'`.
  - `tft[2]` = `'DA NGAT TAI'` khi cạn pin; `'-- offline --'` khi offline; ngược lại `'PIN {pct}% {DEN pwm|DEN OFF}'`.
- `ledBlink = !opts.offline && !t.batt_cut`; `ledColor`: cạn pin `#ef4444`, offline `#64748b`, còn lại `#22c55e`.

- [ ] **Step 1: Tạo nhánh**

Run: `git checkout -b feat/sim-ui-redesign`
Expected: `Switched to a new branch 'feat/sim-ui-redesign'`

- [ ] **Step 2: Viết test `tests-js/sim-view.test.mjs` (fail)**

Fixture: `base = SimCore.toTelemetry(SimCore.createState('SIM_Test','auto'))` (đất 45, lux 600, pin 80), `opts = { luxOn: 120, message: '', offline: false }`.

```js
test('mix interpolates and clamps', () => {
  assert.equal(V.mix('#000000', '#ffffff', 0.5), 'rgb(128,128,128)');
  assert.equal(V.mix('#6e6a2c', '#1f7a4d', 2), 'rgb(31,122,77)');
});
test('healthy day scene', () => {
  const m = V.sceneModel(base, opts);
  assert.equal(m.night, false); assert.equal(m.skyFill, 'url(#scSkyDay)'); assert.equal(m.tint, 0);
  assert.equal(m.health, 1); assert.equal(m.leafDark, 'rgb(31,122,77)');
  assert.equal(m.fruitOpacity, '1.00'); assert.equal(m.droop, 'translate(0 0.0)'); assert.equal(m.fallenOpacity, 0);
  assert.equal(m.waterH, 98); assert.equal(m.waterY, 264); assert.equal(m.flowOpacity, 0);
  assert.deepEqual(m.tft, ['SIM_TEST  AUTO', 'DAT 45% BOM OFF', 'PIN 80% DEN OFF']);
  assert.deepEqual(m.labels.tank, { text: 'Bồn · đủ nước', ink: '#e2e8f0' });
  assert.equal(m.labels.soil.text, 'Đất 45%'); assert.equal(m.labels.ctrl.text, 'ESP32 · Pin 80%');
  assert.equal(m.labels.lamp.text, 'Đèn · tắt'); assert.equal(m.labels.pump.text, 'Bơm · tắt');
  assert.equal(m.ledColor, '#22c55e'); assert.equal(m.ledBlink, true);
});
test('night, dry, watering, empty tank, light, battery cut, offline, message', () => {
  assert.equal(V.sceneModel({ ...base, light_lux: 5 }, opts).skyFill, 'url(#scSkyNight)');
  assert.equal(V.sceneModel({ ...base, light_lux: 5 }, opts).tint, 0.32);
  const dry = V.sceneModel({ ...base, soil_percent: 15 }, opts);
  assert.equal(dry.leafDark, 'rgb(110,106,44)'); assert.equal(dry.fruitOpacity, '0.00');
  assert.equal(dry.droop, 'translate(0 7.0)'); assert.equal(dry.fallenOpacity, 1);
  assert.equal(V.sceneModel({ ...base, pump_on: true }, opts).flowOpacity, 1);
  const empty = V.sceneModel({ ...base, pump_on: true, water_ok: false }, opts);
  assert.equal(empty.flowOpacity, 0); assert.equal(empty.waterH, 5);
  assert.deepEqual(empty.labels.tank, { text: 'Bồn · HẾT NƯỚC', ink: '#fca5a5' });
  const lit = V.sceneModel({ ...base, light_on: true, light_pwm: 255 }, opts);
  assert.equal(lit.coneOpacity, '0.85'); assert.equal(lit.glowOpacity, '0.85'); assert.equal(lit.labels.lamp.text, 'Đèn · PWM 255');
  const cut = V.sceneModel({ ...base, batt_cut: true, light_on: true, pump_on: true }, opts);
  assert.deepEqual(cut.tft.slice(1), ['!! PIN CAN !!', 'DA NGAT TAI']);
  assert.equal(cut.ledColor, '#ef4444'); assert.equal(cut.coneOpacity, 0); assert.equal(cut.flowOpacity, 0);
  const off = V.sceneModel(base, { ...opts, offline: true });
  assert.equal(off.tft[2], '-- offline --'); assert.equal(off.ledColor, '#64748b'); assert.equal(off.ledBlink, false);
  assert.equal(V.sceneModel(base, { ...opts, message: '<img src=x onerror=1>' }).tft[1], '<img src=x onerr');
});
test('soilTag uses thresholds and pump', () => {
  const cfg = { soil_on_pct: 30, soil_off_pct: 60 };
  assert.deepEqual(V.soilTag({ ...base, soil_percent: 20 }, cfg), { text: 'Khô', tone: 'warn' });
  assert.deepEqual(V.soilTag({ ...base, soil_percent: 45 }, cfg), { text: 'Vừa đủ', tone: 'ok' });
  assert.deepEqual(V.soilTag({ ...base, soil_percent: 70 }, cfg), { text: 'Ẩm', tone: 'wet' });
  assert.deepEqual(V.soilTag({ ...base, soil_percent: 20, pump_on: true }, cfg), { text: 'Đang tưới', tone: 'info' });
});
test('log badge, summary and countdown', () => {
  assert.equal(V.logBadge('tick'), '↑ tự gửi 10s'); assert.equal(V.logBadge('down'), '↓ lệnh'); assert.equal(V.logBadge('warn'), 'bỏ qua');
  assert.equal(V.logSummary({ payload: JSON.stringify(base), label: '' }), 'đất 45% · bơm off · đèn off · pin 80%');
  assert.equal(V.logSummary({ payload: JSON.stringify({ ...base, water_ok: false }), label: 'Hết nước' }),
    'Hết nước · đất 45% · bơm off · đèn off · pin 80% · hết nước');
  assert.equal(V.logSummary({ payload: '{ "pump": true }', label: '' }), '{"pump":true}');
  assert.equal(V.logSummary({ payload: 'MQTT: boom', label: '' }), 'MQTT: boom');
  assert.equal(V.countdownText(null), 'Không gửi telemetry');
  assert.equal(V.countdownText(6200), 'Telemetry kế tiếp sau 7 giây');
  assert.equal(V.countdownText(0), 'Telemetry kế tiếp sau 1 giây');
});
```

- [ ] **Step 3: Chạy test, xác nhận fail**

Run: `node --test tests-js/sim-view.test.mjs`
Expected: FAIL — `Không tìm thấy <script id="sim-view">`.

- [ ] **Step 4: Viết `<script id="sim-view">` với các hàm trong Interfaces**

- [ ] **Step 5: Chạy toàn bộ test JS**

Run: `node --test "tests-js/*.test.mjs"`
Expected: tất cả pass (sim-core, profile-core, sim-view).

- [ ] **Step 6: Commit**

```bash
git add demo-dashboard.html tests-js/sim-view.test.mjs docs/superpowers/specs/2026-11-29-virtual-device-ui-redesign-design.md docs/superpowers/specs/2026-11-29-virtual-device-ui-mockup docs/superpowers/plans/2026-11-29-virtual-device-ui-redesign.md
git commit -m "feat(sim-ui): them SimView - ham hien thi thuan cho canh cay, TFT, log"
```

---

### Task 2: Bố cục mới, cảnh cây + thiết bị, ô cảm biến

**Files:**
- Modify: `demo-dashboard.html`
  - `<head>`: thêm `<link>` Google Fonts.
  - CSS `/* ===== Thiết bị ảo ===== */` (dòng ~368–448): thay toàn bộ bằng CSS mới, mọi selector đặt dưới `#sim-device`; giữ dòng `main:has(#sim-device.active) { max-width: none; }`.
  - `<section id="sim-device">` (dòng ~2876–3094): thay nội dung bên trong.
  - Bộ điều khiển tab (IIFE ở dòng ~3968):
    - Sửa `render()` và `renderScene()`.
    - Gắn listener `[data-scenario]` trên `#sim-device` thay vì `#sim-scenarios`, để nút trong băng trên cảnh cũng chạy.
    - Sửa nhãn kịch bản: lấy `b.dataset.label`, bỏ `replace(/^\S+\s+/, '')`.
    - `start()`: thay `closest('details').open = true` bằng `setPanel('mqtt', true)`.
- Create: `tests-js/sim-ui-stub.js` — init script như mục Harness.

**Interfaces:**
- Consumes: `SimView.sceneModel`, `SimView.soilTag` (Task 1).
- Produces cho Task 3–5:
  - id mới: `sim-guide-btn`, `sim-guide`, `sim-mqtt-btn`, `sim-mqtt-panel`, `sim-link-banner`, `sim-idle-overlay`, `sim-idle-start`, `sim-tel-txt`, `sim-tel-bar`, `sim-pump-dot`, `sim-pump-txt`, `sim-light-dot`, `sim-light-txt`.
  - Hàm trong IIFE: `setPanel(name: 'guide'|'mqtt', open: boolean)` (đặt `hidden` cho panel, `aria-expanded` cho nút).

Port bố cục từ `Main.dc.html`:
- `{{ hole }}` → id phần tử, giá trị mặc định khi chưa Start = `—`.
- `<sc-if>` → thuộc tính `hidden`.
- `<sc-for>` → danh sách tĩnh, hoặc do JS dựng ở Task 3–4.
- `style` inline → class CSS.
- Mọi `<section>` → `<div>`.
- Hàng chính là flex-wrap:
  - khối cảnh `flex: 3 1 560px`, log `flex: 2 1 380px`, `align-items: stretch`;
  - danh sách log `flex: 1 1 0; min-height: 380px; overflow-y: auto`.
- Khối nội dung:
  - Hướng dẫn: nội dung 3 cột lấy nguyên chữ từ `<details class="sim-guide">` hiện tại; khối lệnh dùng `.code-block` + `.copy-btn` để handler Copy sẵn có hoạt động.
  - Kịch bản: nút giữ `data-scenario`, thêm `data-label` = chữ trên nút.
  - Điều khiển như App: giữ `data-app` `auto-on`, `auto-off`, `water-on`, `water-off`, `light-on`, `light-off` và `sim-app-status`, đặt trong `#sim-app`.
  - Ngưỡng: giữ 9 ô `input[data-key]` trong `#sim-thr`, `#sim-auto` bao cả khối ngưỡng.
  - Cuối trang: khối gợi ý MCP share.

Cảnh SVG:
- Port từ `Scene.dc.html` (thẻ `<svg>` dòng 17–286), đổi id gradient/filter/mask `pt*` → `sc*`.
- Mỗi chỗ `{{ x }}` thành một id `sc-*`. `renderScene(t)` gán `SceneModel` vào các id đó, chỉ bằng `setAttribute` / `textContent`.
- Chuyển động:
  - Bỏ `<animate>` / `<animateTransform>`.
  - Thêm class `sc-sway` (nhóm tán, `transform-box: view-box; transform-origin: 320px 288px`), `sc-drift` (mây), `sc-flow` (nét đứt ống, `stroke-dashoffset` 40→0 trong 0.8s), `sc-drop` (3 giọt, lệch 0.3s), `sc-blink` (đèn MQTT, bật/tắt theo `ledBlink`), `sc-twinkle` (3 sao).
  - Tất cả `animation: none` dưới reduced-motion.
- Lớp phủ:
  - `sim-cut-banner` hiện khi `t.batt_cut`, có nút `data-scenario="battery-full" data-label="Sạc đầy"`.
  - `sim-link-banner` hiện khi `linkDown`, có nút `data-scenario="link-up" data-label="Kết nối lại"`.
  - `sim-idle-overlay` hiện khi `!st`; nút `sim-idle-start` gọi `start()`.
- Ô cảm biến (đặt tên id `sim-*-val` / `sim-*-cap` tuỳ ý, ghi vào Produces nếu task sau cần):
  - đất: số + `soilTag` + thanh ngưỡng `soil_on_pct` / `soil_off_pct` có chấm vị trí
  - ánh sáng: lux + "Ban ngày/Ban đêm · đèn …"
  - pin: % + thanh + `battery_voltage_v`
  - nhiệt độ, độ ẩm không khí, áp suất
  - bồn nước: "Đủ nước" / "Hết nước"

- [ ] **Step 1: Tạo `tests-js/sim-ui-stub.js` theo mục Harness**

- [ ] **Step 2: Thay CSS + markup tab, thêm font**

- [ ] **Step 3: Sửa bộ điều khiển — `render()`, `renderScene()`, listener `[data-scenario]` trên `#sim-device`, `data-label`, `setPanel`, `start()` mở panel MQTT, hiện/ẩn 3 lớp phủ**

Thêm các chỉnh sửa nhỏ:
- `stop()` phải hiện lại `sim-idle-overlay`.
- Đổi mọi `showError('Bấm Start trước.')` → `showError('Bấm Khởi động trước.')` (vì nút đã đổi tên).
- Bỏ emoji trong chuỗi badge `setBadge('📴 mất kết nối (giả lập) …')` → `'mất kết nối (giả lập) — server báo offline sau ~240s'`.

- [ ] **Step 4: Test JS không vỡ**

Run: `node --test "tests-js/*.test.mjs"`
Expected: tất cả pass.

- [ ] **Step 5: Kiểm tra trực quan ở 1920 × 1080 (Playwright + harness)**

1. Mở tab, `browser_console_messages` → không có lỗi.
2. Chụp màn hình trước Start → thấy lớp "Thiết bị ảo chưa chạy".
3. Bấm Khởi động → badge online, lớp phủ biến mất.
4. Bấm lần lượt Đất khô, Ban đêm, Hết nước, Pin cạn, Sạc đầy, Mất kết nối, Kết nối lại, Reset.
5. Sau mỗi nút chụp màn hình cảnh. Lá phải úa, trời phải tối, bồn phải cạn, và băng phải hiện / ẩn đúng.
6. Giả lệnh `{"pump":true}` qua `__mqttClients[0].emit('message', …)` → ống có nước chảy, giọt rơi, nhãn "Bơm · BẬT".

- [ ] **Step 6: Review Focus #1 và #5 — bề ngang và giảm chuyển động**

1. `browser_resize` 1440×900. Kiểm tra bằng `browser_evaluate`: `#sim-log` có `getBoundingClientRect().top` < đáy khối cảnh, và `.left` > mép phải khối cảnh (log nằm cạnh).
2. Resize 1100×900. Kiểm tra: log nằm dưới khối cảnh (top ≥ đáy khối cảnh).
3. `browser_emulate_media` với `reducedMotion: 'reduce'`. Kiểm tra bằng `browser_evaluate`: `getComputedStyle(el).animationName === 'none'` cho từng phần tử có class `sc-sway`, `sc-flow`, `sc-drop`, `sc-drift`, `sc-blink`, `sc-twinkle`.

- [ ] **Step 7: Review Focus #2 (TFT) và #4 (chưa Start)**

1. Tải lại trang, chưa Start. Bấm Đất khô, rồi Tưới.
   Expected: `#sim-error` hiện "Bấm Khởi động trước.", không lỗi console.
2. Start. Giả lệnh `{"message":"<img src=x onerror=alert(1)>","message_secs":30}`.
   Expected: `document.querySelector('#sim-device img') === null`, và `#sc-tft2` có textContent `<img src=x onerr`.

- [ ] **Step 8: Commit**

```bash
git add demo-dashboard.html tests-js/sim-ui-stub.js
git commit -m "feat(sim-ui): bo cuc moi cho tab Thiet bi ao - canh cay quat + thiet bi IoT, log canh cay"
```

---

### Task 3: Nhật ký MQTT dạng mới

**Files:**
- Modify: `demo-dashboard.html` — trong IIFE tab:
  - `renderLog()`.
  - Nhãn log trong `publish()`: `scn` dùng `label`; `tick` và `cmd` không có nhãn.
  - Chữ `warn` trong `onControl`: đổi `Bấm 🔋 Sạc đầy` → `Bấm Sạc đầy`.
  - Nhãn `skipLogged`.
  - Chú giải màu tĩnh trong markup.

**Interfaces:**
- Consumes: `SimView.logBadge`, `SimView.logSummary` (Task 1); `logEntries` hiện có (`{ kind, topic, payload, label, at, count, open }`).

Mỗi dòng là `<details class="sim-log-row k-{kind}">`:
- `<summary>` gồm 3 `<span>`: giờ `at.toLocaleTimeString()`, badge `logBadge(kind)`, tóm tắt `logSummary(entry)` (+ `' ×' + count` khi count > 1).
- Thân gồm `<div>` topic đầy đủ + `<pre>` JSON đẹp (`JSON.stringify(JSON.parse(payload), null, 2)`; không parse được thì nguyên văn).
- Giữ `d.open = e.open` và listener `toggle` như cũ.
- Mọi chữ qua `textContent`.
- Màu badge theo kind: tick `#7fb894`, scn `#c4a5fd`, up `#4ade80`, down `#93c5fd`, cfg `#fcd34d`, warn `#fb923c`, err `#fca5a5`; nền là cùng màu ở alpha 0.12.

- [ ] **Step 1: Viết lại `renderLog()` + sửa nhãn trong `publish()` / `onControl()`**

- [ ] **Step 2: Test JS**

Run: `node --test "tests-js/*.test.mjs"`
Expected: pass.

- [ ] **Step 3: Kiểm tra trực quan**

1. Harness, Start, bấm Đất khô.
2. Dòng mới nhất có badge `↑ kịch bản` và tóm tắt bắt đầu bằng `Đất khô · đất 15%`.
3. Bấm mở dòng → thấy `xmini-sim/SIM_Zone1/sensor_data` và JSON nhiều dòng.

- [ ] **Step 4: Review Focus #2 (log)**

1. Giả lệnh với payload chữ `<b>x</b>` (không phải JSON).
2. Expected:
   - có dòng `↓ lệnh` hiện nguyên văn `<b>x</b>`;
   - có dòng `lỗi` "JSON lỗi — bỏ qua lệnh";
   - `document.querySelector('#sim-log b') === null`.
3. Gửi cùng payload 3 lần → một dòng có `×3`.

- [ ] **Step 5: Commit**

```bash
git add demo-dashboard.html
git commit -m "feat(sim-ui): nhat ky MQTT dang dong gon, badge theo loai, mo ra xem topic + JSON"
```

---

### Task 4: Khung Thông báo — công tắc + thẻ mới

**Files:**
- Modify: `demo-dashboard.html`:
  - Markup khung Thông báo: `#sim-notify-toggle` thành `<button role="switch" aria-checked="false" aria-label="Nghe thông báo">`.
  - 3 `<template id="sim-tpl-critical|sim-tpl-warning|sim-tpl-info">` chứa icon SVG.
  - Trong IIFE tab: `renderNotify()` và 2 chỗ đặt `textContent = notifyOn ? 'Tắt' : 'Bật'` → `setAttribute('aria-checked', String(notifyOn))`.
  - Script Profile (dòng ~4516–4517): đọc `aria-checked` thay cho `textContent === 'Tắt'`.

**Interfaces:**
- Consumes: `Sim.notifyView(payload) → { title, detail, level, at }` (lõi, không đổi; bỏ qua trường `icon` emoji).

Thẻ là `<details class="sim-note lv-{level}">`:
- `<summary>`: icon (clone từ template theo `level`), tiêu đề, giờ (`at` hoặc `receivedAt`), chi tiết, tên event (`payload.event`).
- Thân: `<pre>` payload gốc.
- Giữ `fresh` và `open` như cũ.
- Trạng thái rỗng giữ 2 câu hiện tại, bỏ emoji trong câu.

- [ ] **Step 1: Sửa markup + `renderNotify()` + cách bật/tắt công tắc**

- [ ] **Step 2: Sửa script Profile**

```js
const toggle = $('sim-notify-toggle');
if (toggle && typeof p.notify === 'boolean' && (toggle.getAttribute('aria-checked') === 'true') !== p.notify) toggle.click();
```

- [ ] **Step 3: Test JS + kiểm tra trực quan**

1. Run: `node --test "tests-js/*.test.mjs"` → pass.
2. Harness: bật công tắc → `__mqttClients` có client thứ 2.
3. `emit('message', 'xmini-sim/SIM_Zone1/notify', …)` payload `{"event":"battery.low","severity":"warning","data":{"batteryPercent":15}}`.
4. Expected: thẻ "Pin yếu", chi tiết "Pin 15%", icon cảnh báo màu vàng, event `battery.low`.

- [ ] **Step 4: Review Focus #3 (Profile)**

1. Trong init script, đặt thêm `window.PLANTTREE_PROFILES = [{name:'A',server:{host:'localhost',port:'8000'},notify:true},{name:'B',server:{host:'localhost',port:'8000'},notify:false}]`.
   - `demo-profiles.local.js` không tồn tại thì script 404, không ghi đè.
   - Nếu file có tồn tại: Object.defineProperty `writable:false` như `mqtt`.
2. Chọn A khi công tắc tắt → `aria-checked="true"`.
3. Chọn A lần nữa → vẫn `"true"`, không bị bật/tắt lại.
4. Chọn B → `"false"`.

- [ ] **Step 5: Commit**

```bash
git add demo-dashboard.html
git commit -m "feat(sim-ui): khung Thong bao dung cong tac + the co icon theo muc do; Profile doc aria-checked"
```

---

### Task 5: Trạng thái sống — chế độ, bơm/đèn, đồng hồ telemetry, đếm ngưỡng đang sửa

**Files:**
- Modify: `demo-dashboard.html` — trong IIFE tab: `render()`, `tick()`, `start()`, `stop()`, listener ô ngưỡng.

**Interfaces:**
- Consumes: id từ Task 2 (`sim-pump-dot`, `sim-pump-txt`, `sim-light-dot`, `sim-light-txt`, `sim-tel-txt`, `sim-tel-bar`); `SimView.countdownText` (Task 1).

Nội dung:
- **Chế độ:**
  - Nút `data-app="auto-on"` có `aria-pressed = st.mode === 'auto'`; nút `auto-off` ngược lại.
  - Nút đang chọn: nền `#10b981` (auto) hoặc `#fbbf24` (manual).
  - `sim-mode` / `sim-mode2` là pill màu theo mode.
- **Bơm / đèn:**
  - Bơm: chấm + chữ `pump_on ? (water_ok ? 'đang bơm' : 'bồn cạn') : 'tắt'`.
  - Đèn: chấm + chữ `light_on ? 'PWM ' + light_pwm : 'tắt'`.
- **Đồng hồ telemetry:**
  - Biến `lastTickAt`: gán khi tạo `tickTimer` và mỗi lần `tick()`.
  - `uiTimer = setInterval(updateCountdown, 500)` chạy từ `start()` tới `stop()`.
  - Khi `st && !linkDown && client && client.connected`: `msLeft = TICK_MS − (Date.now() − lastTickAt)`, thanh `sim-tel-bar` rộng `(1 − msLeft/TICK_MS)·100%`.
  - Ngược lại: `countdownText(null)` và thanh 0%.
- **Ngưỡng:**
  - Nút `sim-thr-save` hiện `Lưu ngưỡng` + ` (N)` với N = số ô `.dirty`.
  - Cập nhật khi gõ, khi `fillThresholds(true)`, khi bấm Mặc định.
  - Ô sửa dở viền `#f59e0b` (CSS `input.dirty` hoặc khung chứa nó).

- [ ] **Step 1: Cài đặt các mục trên**

- [ ] **Step 2: Test JS**

Run: `node --test "tests-js/*.test.mjs"`
Expected: pass.

- [ ] **Step 3: Kiểm tra trực quan**

1. Harness, Start.
2. Đồng hồ đếm lùi từ ~10 giây và thanh chạy. Bấm Mất kết nối → "Không gửi telemetry".
3. Giả lệnh `{"mode":"manual"}` → nút Thủ công `aria-pressed="true"`.
4. Giả lệnh `{"light":true,"light_pwm":200}` → "PWM 200".
5. Sửa 2 ô ngưỡng → nút "Lưu ngưỡng (2)". Bấm Lưu (harness trả 200) → về "Lưu ngưỡng".

- [ ] **Step 4: Commit**

```bash
git add demo-dashboard.html
git commit -m "feat(sim-ui): trang thai song - che do, bom/den, dong ho telemetry, dem nguong dang sua"
```

---

### Task 6: Dọn dẹp, cập nhật tài liệu, kiểm tra cuối

**Files:**
- Modify: `demo-dashboard.html` — xoá CSS không còn dùng (`.sim-chip*`, `.sv-drop`, `.sim-log-legend .lg*`, `.sim-mqtt-cfg`, `.sim-guide summary`…). Giữ selector nào grep thấy còn được dùng.
- Modify: `DEMO-NOTES.md` dòng 384–399 — đổi tên nút cho khớp giao diện mới:
  - `📋 Hướng dẫn` → **Hướng dẫn**
  - `⚙️ MQTT` → **Cài đặt MQTT**
  - `Start` → **Khởi động**
  - `🔔 Thông báo … bấm Bật` → khung **Thông báo**, bật công tắc
  - nhãn log `⏱ / 🧪 / ⚠` → `↑ tự gửi 10s / ↑ kịch bản / bỏ qua`
  - khung `🤖 Chế độ auto & ngưỡng` → **Chế độ tự động & ngưỡng**
- Modify: `API-GUIDE.md:89` — đổi `"🔔 Thông báo"` → `"Thông báo"`.

- [ ] **Step 1: Dọn CSS thừa**

Với mỗi selector bị xoá: `grep -n` tên class trong file, xác nhận không còn phần tử nào dùng.

- [ ] **Step 2: Cập nhật `DEMO-NOTES.md` và `API-GUIDE.md`**

- [ ] **Step 3: Test JS**

Run: `node --test "tests-js/*.test.mjs"`
Expected: pass.

- [ ] **Step 4: Chạy lại nhanh Task 2 Step 5–6 ở 1440 và 1920**

Expected: không lỗi console; log cạnh cây ở cả hai bề ngang.

- [ ] **Step 5: Commit**

```bash
git add demo-dashboard.html DEMO-NOTES.md API-GUIDE.md
git commit -m "chore(sim-ui): don CSS cu, cap nhat DEMO-NOTES/API-GUIDE theo giao dien moi"
```

- [ ] **Step 6: Bàn giao để test thật**

Người dùng chạy checklist 11 mục trong panel Hướng dẫn với server local + HiveMQ thật. Cần `demo-profiles.local.js` và credential `planttree-sim`, máy agent không có.
