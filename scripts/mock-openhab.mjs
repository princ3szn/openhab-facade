// A tiny stand-in for the openHAB REST API, so the app can be developed and demoed without openHAB or Docker.
// Usage: node scripts/mock-openhab.mjs   (listens on http://localhost:8081, token: mock)
import http from 'node:http';
import { buildItems, rawItems, tagList } from './home-data.mjs';

const PORT = Number(process.env.PORT ?? 8081), TOKEN = process.env.MOCK_TOKEN ?? 'mock';
const items = new Map(rawItems().map((i) => [i.name, i]));
const { points } = buildItems();
const clients = new Set();

function emit(name, oldState, state) {
  const payload = JSON.stringify({ type: 'String', value: state, oldType: 'String', oldValue: oldState });
  const msg = `event: message\ndata: ${JSON.stringify({ topic: `openhab/items/${name}/statechanged`, payload, type: 'ItemStateChangedEvent' })}\n\n`;
  for (const res of clients) res.write(msg);
}
function setState(name, state) {
  const it = items.get(name);
  if (!it || it.state === state) return;
  const old = it.state; it.state = state; emit(name, old, state);
}
function command(it, cmd) {
  const n = parseFloat(cmd);
  if (it.type === 'Switch') return /^(ON|OFF)$/.test(cmd) ? cmd : null;
  if (it.type === 'Dimmer') return cmd === 'ON' ? '100' : cmd === 'OFF' ? '0' : Number.isNaN(n) ? null : String(n);
  if (it.type === 'Rollershutter') return cmd === 'UP' ? '0' : cmd === 'DOWN' ? '100' : Number.isNaN(n) ? null : String(n);
  if (it.type.startsWith('Number')) return Number.isNaN(n) ? null : cmd;
  return null;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.headers['x-openhab-token'] !== TOKEN) { res.writeHead(401); return res.end(); }
  const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (url.pathname === '/rest/items' && req.method === 'GET') {
    return json(200, [...items.values()].map((i) => ({ ...i, link: `http://localhost:${PORT}/rest/items/${i.name}`, editable: true })));
  }
  if (url.pathname === '/rest/tags') return json(200, tagList());
  if (url.pathname === '/rest/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  const m = /^\/rest\/items\/([A-Za-z0-9_]+)$/.exec(url.pathname);
  if (m && req.method === 'POST') {
    let body = ''; req.on('data', (c) => (body += c));
    req.on('end', () => {
      const it = items.get(m[1]); if (!it) { res.writeHead(404); return res.end(); }
      const next = command(it, body.trim());
      if (next === null) { res.writeHead(400); return res.end(); }
      setState(it.name, next); res.writeHead(200); res.end();
    });
    return;
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log(`Mock openHAB on http://localhost:${PORT} (token: ${TOKEN})`));

// Keep the home alive: drift the sensors and pulse the motion detectors.
const walk = points.filter((p) => p.walk).map((p) => ({ ...p, value: parseFloat(p.state) }));
const pulse = points.filter((p) => p.pulse);
setInterval(() => {
  for (const w of walk) {
    const { min, max, step, unit, digits } = w.walk;
    w.value = Math.min(max, Math.max(min, w.value + (Math.random() - 0.5) * 2 * step));
    setState(w.name, `${w.value.toFixed(digits)} ${unit}`);
  }
  for (const p of pulse) if (Math.random() < 0.15) setState(p.name, items.get(p.name).state === 'ON' ? 'OFF' : 'ON');
}, 4000);
