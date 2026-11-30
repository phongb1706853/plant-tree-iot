// Init script cho Playwright: chạy tab "Thiết bị ảo" của demo-dashboard.html KHÔNG cần server .NET hay HiveMQ.
// Dùng: await page.addInitScript({ path: '<abs>/tests-js/sim-ui-stub.js' }) rồi mở file:///<abs>/demo-dashboard.html.
// Giả lệnh từ server:   __mqttClients[0].emit('message', 'xmini-sim/SIM_Zone1/control', new TextEncoder().encode('{"pump":true}'))
// Giả thông báo:        __mqttClients[1].emit('message', 'xmini-sim/SIM_Zone1/notify', new TextEncoder().encode('{"event":"battery.low",...}'))
// Không phải test tự động (node --test chỉ chạy *.test.mjs) — chỉ là công cụ kiểm tra giao diện.
(() => {
  try {
    localStorage.setItem('planttree-tester-cfg', JSON.stringify({ host: 'localhost', port: '8000', device: 'SIM_Zone1', token: 'stub' }));
    localStorage.setItem('planttree-sim-mqtt', JSON.stringify({ host: 'stub.local', user: 'u', pass: 'p' }));
  } catch {}

  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const realFetch = window.fetch.bind(window);
  // window.__stubDelayMs: giả server chậm (vd qua tunnel) — đặt trước khi bấm Khởi động.
  window.__stubDelayMs = 0;
  window.fetch = async (url, opts = {}) => {
    const u = String(url);
    const method = (opts.method || 'GET').toUpperCase();
    if (u.includes('/api/') && window.__stubDelayMs > 0) await new Promise(r => setTimeout(r, window.__stubDelayMs));
    if (u.includes('/api/devices/register')) return json(201, {});
    if (u.includes('/sim-notify')) return json(200, { notifyConfigured: true });
    if (/\/api\/devices\/SIM_[^/]+$/.test(u) && method === 'GET') {
      return json(200, { deviceId: 'SIM_Zone1', controlMode: 'auto', simNotifyForward: false });
    }
    if (u.includes('/api/control/')) return json(200, { ok: true });
    return realFetch(url, opts);
  };

  window.__mqttClients = [];
  const stub = {
    connect(url, options) {
      const handlers = {};
      const client = {
        url, options: { ...options }, connected: false, published: [],
        on(event, fn) { (handlers[event] = handlers[event] || []).push(fn); return client; },
        emit(event, ...args) { (handlers[event] || []).forEach(fn => fn(...args)); },
        subscribe(topic, opts, cb) { if (cb) cb(null); },
        publish(topic, payload, opts, cb) { client.published.push({ topic, payload }); if (cb) cb(null); },
        end() { client.connected = false; },
      };
      window.__mqttClients.push(client);
      setTimeout(() => { client.connected = true; client.emit('connect'); }, 50);
      return client;
    },
  };
  // Không cho mqtt.min.js (CDN) ghi đè bản giả.
  Object.defineProperty(window, 'mqtt', { value: stub, writable: false, configurable: false });
})();
