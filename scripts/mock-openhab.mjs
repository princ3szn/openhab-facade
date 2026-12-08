// A tiny stand-in for the openHAB REST API, so the app can be developed and demoed without openHAB or Docker.
// Usage: node scripts/mock-openhab.mjs   (listens on http://localhost:8081, token: mock)
import http from 'node:http';
import { buildItems, rawItems, tagList } from './home-data.mjs';

const PORT = Number(process.env.PORT ?? 8081), TOKEN = process.env.MOCK_TOKEN ?? 'mock';
const items = new Map(rawItems().map((i) => [i.name, i]));
const { points } = buildItems();
const clients = new Set();

// Pretend discovery: devices waiting in the inbox, and the channels each would offer once approved.
const inbox = [
  { thingUID: 'mock:bulb:strip', label: 'Smart LED Strip', thingTypeUID: 'mock:bulb', flag: 'NEW' },
  { thingUID: 'mock:plug:fan', label: 'Smart Plug', thingTypeUID: 'mock:plug', flag: 'NEW' },
  { thingUID: 'mock:sensor:garden', label: 'Climate Sensor', thingTypeUID: 'mock:sensor', flag: 'NEW' },
];
const CH = { bulb: [['power', 'Switch', 'Power'], ['brightness', 'Dimmer', 'Brightness'], ['color', 'Color', 'Colour']], plug: [['power', 'Switch', 'Power']], sensor: [['temperature', 'Number:Temperature', 'Temperature'], ['humidity', 'Number:Dimensionless', 'Humidity']] };
const things = new Map();
const links = new Map();
const INIT = { Switch: 'OFF', Dimmer: '0', 'Number:Temperature': '21.0 °C', 'Number:Dimensionless': '55 %' };
function linked(it) {
  it.state = INIT[it.type] ?? 'NULL';
  if (it.type === 'Number:Temperature') it.stateDescription = { pattern: '%.1f °C', readOnly: true };
  if (it.type === 'Number:Dimensionless') it.stateDescription = { pattern: '%.0f %%', readOnly: true };
  emit(it.name, 'NULL', it.state);
}

function emit(name, oldState, state) {
  const payload = JSON.stringify({ type: 'String', value: state, oldType: 'String', oldValue: oldState });
  const msg = `event: message\ndata: ${JSON.stringify({ topic: `openhab/items/${name}/statechanged`, payload, type: 'ItemStateChangedEvent' })}\n\n`;
  for (const res of clients) res.write(msg);
}
function setState(name, state) {
  const it = items.get(name);
  if (!it || it.state === state) return;
  const old = it.state; it.state = state; emit(name, old, state);
  runRules(name, state);
}

// Rules: only the pieces the app writes (state-change trigger, item-state condition, time trigger, command action).
const rules = new Map();
let depth = 0;
const holds = (c) => {
  const cur = items.get(c.configuration.itemName)?.state ?? '', a = parseFloat(cur), b = parseFloat(c.configuration.state), op = c.configuration.operator;
  return op === '>' ? a > b : op === '<' ? a < b : cur === c.configuration.state;
};
function fire(r) {
  if (depth > 3) return;
  depth++;
  for (const a of r.actions) { const it = items.get(a.configuration.itemName), next = it && command(it, a.configuration.command); if (next !== null && next !== undefined) setState(it.name, next); }
  depth--;
}
function runRules(name, state) {
  for (const r of rules.values()) {
    if (!r.enabled) continue;
    const hit = r.triggers.some((t) => t.type === 'core.ItemStateChangeTrigger' && t.configuration.itemName === name && (!t.configuration.state || t.configuration.state === state));
    if (hit && r.conditions.every(holds)) fire(r);
  }
}
setInterval(() => {
  const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  for (const r of rules.values()) if (r.enabled && r.lastFired !== hm && r.triggers.some((t) => t.type === 'timer.TimeOfDayTrigger' && t.configuration.time === hm)) { r.lastFired = hm; fire(r); }
}, 15000);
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
  const body = (cb) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => cb(b)); };
  if (url.pathname === '/rest/inbox' && req.method === 'GET') return json(200, inbox);
  if (url.pathname === '/rest/links' && req.method === 'GET') return json(200, [...links].map(([itemName, channelUID]) => ({ itemName, channelUID, configuration: {} })));
  let mm = /^\/rest\/inbox\/([^/]+)\/approve$/.exec(url.pathname);
  if (mm && req.method === 'POST') return body((label) => {
    const uid = decodeURIComponent(mm[1]), i = inbox.findIndex((f) => f.thingUID === uid);
    if (i < 0) { res.writeHead(404); return res.end(); }
    const type = inbox[i].thingTypeUID.split(':')[1];
    things.set(uid, { orig: inbox[i], UID: uid, label: label || inbox[i].label, thingTypeUID: inbox[i].thingTypeUID, channels: CH[type].map(([id, itemType, lbl]) => ({ uid: `${uid}:${id}`, id, itemType, kind: 'STATE', label: lbl, defaultTags: [] })) });
    inbox.splice(i, 1); res.writeHead(200); res.end();
  });
  mm = /^\/rest\/things\/([^/]+)$/.exec(url.pathname);
  if (mm) {
    const uid = decodeURIComponent(mm[1]);
    if (req.method === 'DELETE') { const t = things.get(uid); if (t && !inbox.some((f) => f.thingUID === uid)) inbox.push(t.orig); things.delete(uid); res.writeHead(200); return res.end(); }
    return things.has(uid) ? json(200, things.get(uid)) : (res.writeHead(404), res.end());
  }
  if (url.pathname === '/rest/rules' && req.method === 'GET') return json(200, [...rules.values()].map(({ lastFired, enabled, ...r }) => ({ ...r, status: { status: enabled ? 'IDLE' : 'UNINITIALIZED', statusDetail: enabled ? 'NONE' : 'DISABLED' } })));
  if (url.pathname === '/rest/rules' && req.method === 'POST') return body((b) => { const r = JSON.parse(b); if (!r.uid || rules.has(r.uid)) { res.writeHead(409); return res.end(); } rules.set(r.uid, { ...r, enabled: true }); res.writeHead(201); res.end(); });
  mm = /^\/rest\/rules\/([A-Za-z0-9_]+)(\/enable)?$/.exec(url.pathname);
  if (mm && rules.has(mm[1])) {
    if (req.method === 'DELETE') { rules.delete(mm[1]); res.writeHead(200); return res.end(); }
    if (mm[2] && req.method === 'POST') return body((b) => { rules.get(mm[1]).enabled = b.trim() === 'true'; res.writeHead(200); res.end(); });
  }
  mm = /^\/rest\/items\/([A-Za-z0-9_]+)$/.exec(url.pathname);
  if (mm && req.method === 'PUT') return body((b) => { const d = JSON.parse(b); items.set(d.name, { name: d.name, label: d.label, type: d.type, state: 'NULL', tags: d.tags ?? [], groupNames: d.groupNames ?? [] }); res.writeHead(200); res.end(); });
  if (mm && req.method === 'DELETE') { items.delete(mm[1]); links.delete(mm[1]); res.writeHead(200); return res.end(); }
  mm = /^\/rest\/links\/([A-Za-z0-9_]+)\/([^/]+)$/.exec(url.pathname);
  if (mm && req.method === 'PUT') { const it = items.get(mm[1]); if (!it) { res.writeHead(404); return res.end(); } linked(it); links.set(mm[1], decodeURIComponent(mm[2])); res.writeHead(200); return res.end(); }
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
