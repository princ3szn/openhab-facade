// A small openHAB that lives in the browser, so the interface can be explored with nothing behind it.
// It answers the same requests as the real API routes, so no component needs to know the difference.
import data from './demo-home.json';
import { buildHome, classifyTags, type RawItem } from './model';
import { plan, type Channel } from './provision';
import { COMMAND, validate, type Spec } from './automation';

type Rule = { id: string; name: string; enabled: boolean; spec: Spec; fired?: string };
type Walker = { name: string; value: number; min: number; max: number; step: number; unit: string; digits: number };

const items = new Map<string, RawItem>();
const rules: Rule[] = [];
const walkers: Walker[] = [];
const listeners = new Set<(d: string) => void>();
const tags = classifyTags(data.tags);
const CH: Record<string, [string, string, string][]> = {
  bulb: [['power', 'Switch', 'Power'], ['brightness', 'Dimmer', 'Brightness'], ['color', 'Color', 'Colour']],
  plug: [['power', 'Switch', 'Power']],
  sensor: [['temperature', 'Number:Temperature', 'Temperature'], ['humidity', 'Number:Dimensionless', 'Humidity']],
};
const INIT: Record<string, string> = { Switch: 'OFF', Dimmer: '0', 'Number:Temperature': '21.0 °C', 'Number:Dimensionless': '55 %' };
let inbox = [
  { id: 'demo:bulb:strip', label: 'Smart LED Strip', type: 'demo:bulb' },
  { id: 'demo:plug:fan', label: 'Smart Plug', type: 'demo:plug' },
  { id: 'demo:sensor:garden', label: 'Climate Sensor', type: 'demo:sensor' },
];
const origin = new Map<string, { id: string; label: string; type: string }>();
let booted = false, depth = 0;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function emit(name: string, value: string) {
  const msg = JSON.stringify({ topic: `openhab/items/${name}/statechanged`, payload: JSON.stringify({ value }) });
  listeners.forEach((l) => l(msg));
}
function setState(name: string, state: string) {
  const it = items.get(name);
  if (!it || it.state === state) return;
  items.set(name, { ...it, state });
  emit(name, state);
  runRules(name, state);
}
function applyCommand(it: RawItem, cmd: string): string | null {
  const n = parseFloat(cmd);
  if (it.type === 'Switch') return cmd === 'ON' || cmd === 'OFF' ? cmd : null;
  if (it.type === 'Dimmer') return cmd === 'ON' ? '100' : cmd === 'OFF' ? '0' : Number.isNaN(n) ? null : String(n);
  if (it.type === 'Rollershutter') return cmd === 'UP' ? '0' : cmd === 'DOWN' ? '100' : Number.isNaN(n) ? null : String(n);
  if (it.type.startsWith('Number')) return Number.isNaN(n) ? null : cmd;
  return null;
}
function fire(r: Rule) {
  if (depth > 3) return;
  depth++;
  const it = items.get(r.spec.action.item), next = it ? applyCommand(it, r.spec.action.command) : null;
  if (it && next !== null) setState(it.name, next);
  depth--;
}
function runRules(name: string, state: string) {
  for (const r of rules) {
    const t = r.spec.trigger;
    if (!r.enabled || t.kind === 'time' || t.item !== name) continue;
    const v = parseFloat(state);
    if (t.kind === 'state' ? t.state === state : t.kind === 'above' ? v > t.value : v < t.value) fire(r);
  }
}
function sensors() {
  for (const w of walkers) {
    w.value = Math.min(w.max, Math.max(w.min, w.value + (Math.random() - 0.5) * 2 * w.step));
    setState(w.name, `${w.value.toFixed(w.digits)} ${w.unit}`);
  }
  for (const n of data.pulse) if (Math.random() < 0.12) setState(n, items.get(n)?.state === 'ON' ? 'OFF' : 'ON');
}
function clock() {
  const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  for (const r of rules) if (r.enabled && r.fired !== hm && r.spec.trigger.kind === 'time' && r.spec.trigger.at === hm) { r.fired = hm; fire(r); }
}
function boot() {
  if (booted || typeof window === 'undefined') return;
  booted = true;
  for (const i of data.items as unknown as RawItem[]) items.set(i.name, { ...i });
  for (const w of data.walk) walkers.push({ ...w.walk, name: w.name, value: parseFloat(w.state) });
  setInterval(sensors, 4000);
  setInterval(clock, 15000);
}

const isLoc = (i: RawItem) => !!i.tags?.some((t) => tags[t] === 'location');
const isRoom = (r: string) => { const t = items.get(r); return !!t && isLoc(t) && ![...items.values()].some((i) => isLoc(i) && i.groupNames?.includes(r)); };

export function subscribe(cb: (d: string) => void) {
  boot();
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Answers the app's own API requests, in the browser. */
export async function handle(path: string, init: RequestInit = {}): Promise<Response> {
  boot();
  const p = new URL(path, 'http://demo').pathname, method = (init.method ?? 'GET').toUpperCase();
  let body: Record<string, unknown> | null = null;
  try { body = typeof init.body === 'string' ? JSON.parse(init.body) : null; } catch { body = null; }

  if (p === '/api/home') return json(200, { items: [...items.values()], tags });
  if (p === '/api/inbox') return json(200, { found: inbox });

  let m = /^\/api\/items\/([A-Za-z0-9_]+)\/command$/.exec(p);
  if (m && method === 'POST') {
    const it = items.get(m[1]), cmd = typeof body?.command === 'string' ? body.command : '';
    const next = it && COMMAND.test(cmd) ? applyCommand(it, cmd) : null;
    if (!it || next === null) return json(400, { error: 'invalid' });
    setState(it.name, next);
    return json(200, { ok: true });
  }

  m = /^\/api\/inbox\/([^/]+)\/add$/.exec(p);
  if (m && method === 'POST') {
    const uid = decodeURIComponent(m[1]), room = typeof body?.room === 'string' ? body.room : '', name = typeof body?.name === 'string' ? body.name.trim() : '';
    const found = inbox.find((f) => f.id === uid);
    if (!found || !isRoom(room) || !/^[\p{L}\p{N} '\-]{1,40}$/u.test(name)) return json(400, { error: 'invalid' });
    const channels: Channel[] = (CH[found.type.split(':')[1]] ?? []).map(([id, itemType, label]) => ({ uid: `${uid}:${id}`, id, itemType, kind: 'STATE', label }));
    const made = plan(channels, room, name, new Set(items.keys()));
    for (const n of made.items) items.set(n.name, { name: n.name, label: n.label, type: n.type, state: 'NULL', tags: n.tags, groupNames: n.groupNames });
    for (const l of made.links) {
      const it = items.get(l.item) as RawItem;
      const pattern = it.type === 'Number:Temperature' ? '%.1f %unit%' : it.type === 'Number:Dimensionless' ? '%.0f %%' : undefined;
      items.set(l.item, { ...it, state: INIT[it.type] ?? 'NULL', ...(pattern && { stateDescription: { pattern, readOnly: true } }) });
    }
    inbox = inbox.filter((f) => f.id !== uid);
    origin.set(made.items[0].name, found);
    return json(200, { ok: true, device: made.items[0].name });
  }

  m = /^\/api\/devices\/([A-Za-z0-9_]{1,160})$/.exec(p);
  if (m && method === 'DELETE') {
    const g = items.get(m[1]);
    if (!g || g.type !== 'Group' || !g.tags?.includes('facade')) return json(400, { error: 'not_removable' });
    const names = new Set([g.name, ...[...items.values()].filter((i) => i.groupNames?.includes(g.name)).map((i) => i.name)]);
    const used = (r: Rule) => (r.spec.trigger.kind !== 'time' && names.has(r.spec.trigger.item)) || names.has(r.spec.action.item);
    const gone = rules.filter(used);
    for (const r of gone) rules.splice(rules.indexOf(r), 1);
    names.forEach((n) => items.delete(n));
    const back = origin.get(g.name);
    if (back) { inbox = [...inbox, back]; origin.delete(g.name); }
    return json(200, { ok: true, automations: gone.length });
  }

  if (p === '/api/automations' && method === 'GET') return json(200, { rules: rules.map(({ id, name, enabled }) => ({ id, name, enabled })) });
  if (p === '/api/automations' && method === 'POST') {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!/^[\p{L}\p{N} .,:'\-%°()&/]{1,100}$/u.test(name)) return json(400, { error: 'invalid' });
    const devices = buildHome([...items.values()], tags).rooms.flatMap((r) => r.devices);
    const spec = validate(body?.spec, {
      controls: new Set(devices.flatMap((d) => (d.control ? [d.control.item] : []))),
      triggers: new Set(devices.flatMap((d) => [...d.sensors.map((s) => s.item), ...(d.control?.kind === 'toggle' ? [d.control.item] : [])])),
    });
    if (!spec) return json(400, { error: 'invalid' });
    const id = `facade_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    rules.push({ id, name, enabled: true, spec });
    return json(200, { ok: true, id });
  }
  m = /^\/api\/automations\/(facade_[a-f0-9]{16})(\/enable)?$/.exec(p);
  if (m) {
    const i = rules.findIndex((r) => r.id === m![1]);
    if (i < 0) return json(404, { error: 'missing' });
    if (!m[2] && method === 'DELETE') { rules.splice(i, 1); return json(200, { ok: true }); }
    if (m[2] && method === 'POST' && typeof body?.enabled === 'boolean') { rules[i].enabled = body.enabled; return json(200, { ok: true }); }
  }
  return json(404, { error: 'not_found' });
}
