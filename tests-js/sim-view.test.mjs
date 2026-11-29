// Test hàm hiển thị thuần của tab Thiết bị ảo — chạy: node --test tests-js/sim-view.test.mjs
// Khối nằm TRONG demo-dashboard.html (<script id="sim-view">), nạp cùng realm như sim-core.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../demo-dashboard.html', import.meta.url), 'utf8');
const load = id => {
  const block = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`));
  if (!block) throw new Error(`Không tìm thấy <script id="${id}"> trong demo-dashboard.html`);
  return block[1];
};
const win = {};
new Function('window', load('sim-core'))(win);
new Function('window', load('sim-view'))(win);
const Sim = win.SimCore;
const V = win.SimView;

const base = Sim.toTelemetry(Sim.createState('SIM_Test', 'auto')); // đất 45, lux 600, pin 80
const opts = { luxOn: 120, message: '', offline: false };

test('mix interpolates and clamps', () => {
  assert.equal(V.mix('#000000', '#ffffff', 0.5), 'rgb(128,128,128)');
  assert.equal(V.mix('#6e6a2c', '#1f7a4d', 2), 'rgb(31,122,77)');
});

test('healthy day scene', () => {
  const m = V.sceneModel(base, opts);
  assert.equal(m.night, false);
  assert.equal(m.skyFill, 'url(#scSkyDay)');
  assert.equal(m.tint, 0);
  assert.equal(m.health, 1);
  assert.equal(m.leafDark, 'rgb(31,122,77)');
  assert.equal(m.fruitOpacity, '1.00');
  assert.equal(m.droop, 'translate(0 0.0)');
  assert.equal(m.fallenOpacity, 0);
  assert.equal(m.waterH, 98);
  assert.equal(m.waterY, 264);
  assert.equal(m.flowOpacity, 0);
  assert.deepEqual(m.tft, ['SIM_TEST  AUTO', 'DAT 45% BOM OFF', 'PIN 80% DEN OFF']);
  assert.deepEqual(m.labels.tank, { text: 'Bồn · đủ nước', ink: '#e2e8f0' });
  assert.equal(m.labels.soil.text, 'Đất 45%');
  assert.equal(m.labels.ctrl.text, 'ESP32 · Pin 80%');
  assert.equal(m.labels.lamp.text, 'Đèn · tắt');
  assert.equal(m.labels.pump.text, 'Bơm · tắt');
  assert.equal(m.ledColor, '#22c55e');
  assert.equal(m.ledBlink, true);
});

test('night, dry, watering, empty tank, light, battery cut, offline, message', () => {
  assert.equal(V.sceneModel({ ...base, light_lux: 5 }, opts).skyFill, 'url(#scSkyNight)');
  assert.equal(V.sceneModel({ ...base, light_lux: 5 }, opts).tint, 0.32);
  const dry = V.sceneModel({ ...base, soil_percent: 15 }, opts);
  assert.equal(dry.leafDark, 'rgb(110,106,44)');
  assert.equal(dry.fruitOpacity, '0.00');
  assert.equal(dry.droop, 'translate(0 7.0)');
  assert.equal(dry.fallenOpacity, 1);
  assert.equal(V.sceneModel({ ...base, pump_on: true }, opts).flowOpacity, 1);
  const empty = V.sceneModel({ ...base, pump_on: true, water_ok: false }, opts);
  assert.equal(empty.flowOpacity, 0);
  assert.equal(empty.waterH, 5);
  assert.deepEqual(empty.labels.tank, { text: 'Bồn · HẾT NƯỚC', ink: '#fca5a5' });
  const lit = V.sceneModel({ ...base, light_on: true, light_pwm: 255 }, opts);
  assert.equal(lit.coneOpacity, '0.85');
  assert.equal(lit.glowOpacity, '0.85');
  assert.equal(lit.labels.lamp.text, 'Đèn · PWM 255');
  const cut = V.sceneModel({ ...base, batt_cut: true, light_on: true, pump_on: true }, opts);
  assert.deepEqual(cut.tft.slice(1), ['!! PIN CAN !!', 'DA NGAT TAI']);
  assert.equal(cut.ledColor, '#ef4444');
  assert.equal(cut.coneOpacity, 0);
  assert.equal(cut.flowOpacity, 0);
  const off = V.sceneModel(base, { ...opts, offline: true });
  assert.equal(off.tft[2], '-- offline --');
  assert.equal(off.ledColor, '#64748b');
  assert.equal(off.ledBlink, false);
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
  assert.equal(V.logBadge('tick'), '↑ tự gửi 10s');
  assert.equal(V.logBadge('down'), '↓ lệnh');
  assert.equal(V.logBadge('warn'), 'bỏ qua');
  assert.equal(V.logSummary({ payload: JSON.stringify(base), label: '' }), 'đất 45% · bơm off · đèn off · pin 80%');
  assert.equal(V.logSummary({ payload: JSON.stringify({ ...base, water_ok: false }), label: 'Hết nước' }),
    'Hết nước · đất 45% · bơm off · đèn off · pin 80% · hết nước');
  assert.equal(V.logSummary({ payload: '{ "pump": true }', label: '' }), '{"pump":true}');
  assert.equal(V.logSummary({ payload: 'MQTT: boom', label: '' }), 'MQTT: boom');
  assert.equal(V.countdownText(null), 'Không gửi telemetry');
  assert.equal(V.countdownText(6200), 'Telemetry kế tiếp sau 7 giây');
  assert.equal(V.countdownText(0), 'Telemetry kế tiếp sau 1 giây');
});
