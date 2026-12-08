// The translation layer: openHAB's world (Items, Groups, semantic tags) into a home's world (rooms and devices).
// Pure functions with no imports, so they run on the server, in the browser and in the tests.

export type RawItem = {
  name: string; label?: string; type: string; state: string; tags?: string[]; groupNames?: string[]; category?: string;
  stateDescription?: { pattern?: string; minimum?: number; maximum?: number; step?: number; readOnly?: boolean };
};
export type TagClass = 'location' | 'equipment' | 'point' | 'property';
export type TagClasses = Record<string, TagClass>;
export type Kind = 'light' | 'climate' | 'blinds' | 'media' | 'lock' | 'door' | 'window' | 'sensor' | 'outlet' | 'fan' | 'device';
export type Control =
  | { kind: 'toggle'; item: string; on: boolean }
  | { kind: 'dimmer'; item: string; level: number }
  | { kind: 'position'; item: string; open: number }
  | { kind: 'setpoint'; item: string; value: number; unit: string; min: number; max: number; step: number };
export type Sensor = { item: string; kind: 'motion' | 'contact' | 'temperature' | 'switch' | 'number'; unit: string };
export type Device = { id: string; label: string; kind: Kind; control?: Control; sensors: Sensor[]; readings: string[]; lit: boolean; status: string; added: boolean };
export type Room = { id: string; label: string; devices: Device[]; lightsOn: number; lightsTotal: number; summary: string; detail: string };
export type Home = { rooms: Room[]; lightsOn: number; lightsTotal: number; temperature?: string };

/** Sort openHAB's semantic tags into locations, equipment, points and properties using their uid prefix. */
export function classifyTags(list: { uid: string; name: string }[]): TagClasses {
  const out: TagClasses = {};
  for (const t of list) {
    const p = t.uid.split('_')[0].toLowerCase();
    if (p === 'location' || p === 'equipment' || p === 'point' || p === 'property') out[t.name] = p;
  }
  return out;
}

const nul = (s: string) => !s || s === 'NULL' || s === 'UNDEF';
const unitOf = (s: string) => s.replace(/^-?[\d.]+\s*/, '').trim();

/** A state as a person would read it: "22.4 °C", "On", "Closed". */
function show(i: RawItem): string {
  const s = i.state;
  if (nul(s)) return '--';
  if (i.type === 'Contact') return s === 'OPEN' ? 'Open' : 'Closed';
  if (i.type === 'Switch') return s === 'ON' ? 'On' : 'Off';
  const n = parseFloat(s), p = i.stateDescription?.pattern;
  if (i.type.startsWith('Number') && !Number.isNaN(n) && p && !p.includes('$t')) {
    return p.replace(/%unit%/g, unitOf(s)).replace(/%\.?(\d*)f/g, (_, d: string) => n.toFixed(d ? +d : 0)).replace(/%d/g, String(Math.round(n))).replace(/%%/g, '%').trim();
  }
  return s;
}

const KINDS: [Kind, RegExp][] = [
  ['lock', /Lock/], ['light', /Light|Lamp/], ['climate', /HVAC|Thermostat|Heating|Cooling|Setpoint/],
  ['blinds', /Blind|Shutter|Curtain|OpenLevel/], ['media', /Television|Screen|Speaker|Receiver/], ['fan', /Fan/],
  ['outlet', /Outlet|Plug/], ['door', /Door/], ['window', /Window/], ['sensor', /Sensor|Detector|Measurement|Presence/],
];

function device(id: string, label: string, equipTags: string[], pts: RawItem[]): Device {
  const names = [...equipTags, ...pts.flatMap((p) => p.tags ?? [])].join(' ');
  let control: Control | undefined;
  const readings: string[] = [];
  const sensors: Sensor[] = [];
  for (const p of pts) {
    if (p.type === 'DateTime') continue;
    const t = p.tags ?? [], sd = p.stateDescription, v = parseFloat(p.state);
    const readOnly = sd?.readOnly === true || t.includes('Status') || t.includes('Measurement');
    if (!readOnly && !control) {
      if (p.type === 'Dimmer') { control = { kind: 'dimmer', item: p.name, level: p.state === 'ON' ? 100 : Number.isNaN(v) ? 0 : v }; continue; }
      if (p.type === 'Rollershutter') { control = { kind: 'position', item: p.name, open: Number.isNaN(v) ? 0 : 100 - v }; continue; }
      if (p.type.startsWith('Number') && t.includes('Setpoint')) {
        control = { kind: 'setpoint', item: p.name, value: Number.isNaN(v) ? 20 : v, unit: unitOf(p.state) || '°C', min: sd?.minimum ?? 16, max: sd?.maximum ?? 30, step: sd?.step ?? 0.5 };
        continue;
      }
      if (p.type === 'Switch') { control = { kind: 'toggle', item: p.name, on: p.state === 'ON' }; continue; }
    }
    sensors.push({ item: p.name, unit: unitOf(p.state), kind: t.includes('Presence') ? 'motion' : p.type === 'Contact' ? 'contact' : p.type.startsWith('Number') && t.includes('Temperature') ? 'temperature' : p.type === 'Switch' ? 'switch' : 'number' });
    readings.push(t.includes('Presence') ? (p.state === 'ON' ? 'Motion' : 'No motion') : show(p));
  }
  const kind: Kind = KINDS.find(([, r]) => r.test(names))?.[0] ?? (control?.kind === 'dimmer' ? 'light' : 'device');
  const rs = readings.join(', ');
  let status = rs || '--';
  const c = control;
  if (c?.kind === 'dimmer') status = c.level > 0 ? `On, ${Math.round(c.level)}%` : 'Off';
  else if (c?.kind === 'toggle') status = kind === 'lock' ? (c.on ? 'Locked' : 'Unlocked') : c.on ? 'On' : 'Off';
  else if (c?.kind === 'position') status = c.open <= 0 ? 'Closed' : c.open >= 100 ? 'Open' : `${Math.round(c.open)}% open`;
  else if (c?.kind === 'setpoint') status = `${rs ? rs + ', ' : ''}target ${c.value} ${c.unit}`.trim();
  const lit = kind === 'light' && !!c && ((c.kind === 'dimmer' && c.level > 0) || (c.kind === 'toggle' && c.on));
  return { id, label, kind, control, sensors, readings, lit, status, added: equipTags.includes('facade') };
}

export function buildHome(items: RawItem[], tags: TagClasses): Home {
  const has = (i: RawItem, c: TagClass) => (i.tags ?? []).some((t) => tags[t] === c);
  const kids = (n: string) => items.filter((i) => i.groupNames?.includes(n));
  const isLoc = (i: RawItem) => has(i, 'location');
  const rooms: Room[] = items.filter((l) => isLoc(l) && !kids(l.name).some(isLoc)).map((r) => {
    const devices: Device[] = [];
    for (const m of kids(r.name).filter((i) => !isLoc(i))) {
      if (m.type === 'Group') {
        const pts = kids(m.name).filter((p) => p.type !== 'Group');
        if (pts.length) devices.push(device(m.name, m.label ?? m.name, m.tags ?? [], pts));
      } else devices.push(device(m.name, m.label ?? m.name, has(m, 'equipment') ? m.tags ?? [] : [], [m]));
    }
    const lights = devices.filter((d) => d.kind === 'light' && d.control);
    const lightsOn = lights.filter((d) => d.lit).length;
    const all = devices.flatMap((d) => d.readings);
    const detail = [all.find((x) => /°[CF]/.test(x)), devices.find((d) => d.kind === 'lock')?.status, all.includes('Motion') ? 'Motion' : ''].filter(Boolean).join('. ');
    const summary = lights.length ? (lightsOn ? `${lightsOn} light${lightsOn > 1 ? 's' : ''} on` : 'Lights off') : 'Quiet';
    return { id: r.name, label: r.label ?? r.name, devices, lightsOn, lightsTotal: lights.length, summary, detail };
  });
  const temp = rooms.flatMap((r) => r.devices.flatMap((d) => d.readings)).find((x) => /°[CF]/.test(x));
  return { rooms, lightsOn: rooms.reduce((a, r) => a + r.lightsOn, 0), lightsTotal: rooms.reduce((a, r) => a + r.lightsTotal, 0), temperature: temp };
}

export const allLights = (h: Home) => h.rooms.flatMap((r) => r.devices.filter((d) => d.kind === 'light' && d.control).map((d) => ({ room: r.label, device: d })));

/** The openHAB command for a control, and the state we expect afterwards (for instant, optimistic updates). */
export function commandFor(c: Control, v?: number): { item: string; command: string; state: string } {
  switch (c.kind) {
    case 'toggle': { const on = v === undefined ? !c.on : v > 0; return { item: c.item, command: on ? 'ON' : 'OFF', state: on ? 'ON' : 'OFF' }; }
    case 'dimmer': { const l = Math.round(v === undefined ? (c.level > 0 ? 0 : 100) : v); return { item: c.item, command: l <= 0 ? 'OFF' : String(l), state: String(Math.max(0, l)) }; }
    case 'position': { const o = Math.round(v ?? c.open); return { item: c.item, command: String(100 - o), state: String(100 - o) }; }
    case 'setpoint': { const x = Math.min(c.max, Math.max(c.min, v ?? c.value)); const s = `${x} ${c.unit}`.trim(); return { item: c.item, command: s, state: s }; }
  }
}
