// Turns "add this device to this room" into the openHAB objects that make it show up: an equipment group,
// one item per useful channel, semantic tags, and the links between them. Pure, so it is easy to test.

export type Channel = { uid: string; id: string; itemType?: string; kind?: string; label?: string; defaultTags?: string[] };
export type NewItem = { name: string; type: string; label: string; tags: string[]; groupNames: string[] };
export type Plan = { items: NewItem[]; links: { item: string; channel: string }[] };

const slug = (s: string) => s.replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Device';

function pointTags(c: Channel): string[] {
  if (c.defaultTags?.length) return c.defaultTags;
  const t = c.itemType ?? '', w = `${c.id} ${c.label ?? ''}`;
  if (t === 'Dimmer' || t === 'Color') return ['Switch', 'Light'];
  if (t === 'Rollershutter') return ['Control', 'OpenLevel'];
  if (t === 'Switch') return /light|lamp/i.test(w) ? ['Switch', 'Light'] : ['Switch', 'Power'];
  if (t.startsWith('Number:Temperature')) return /target|set/i.test(w) ? ['Setpoint', 'Temperature'] : ['Measurement', 'Temperature'];
  if (/humid/i.test(w)) return ['Measurement', 'Humidity'];
  if (t === 'Contact') return ['Status', 'OpenState'];
  return ['Measurement'];
}

function equipment(cs: Channel[]): string {
  const ts = cs.map((c) => c.itemType ?? '');
  if (ts.some((t) => t === 'Dimmer' || t === 'Color')) return 'Lightbulb';
  if (ts.includes('Rollershutter')) return 'Blinds';
  if (cs.some((c) => pointTags(c).includes('Setpoint'))) return 'HVAC';
  if (!ts.includes('Switch')) return 'Sensor';
  return cs.some((c) => pointTags(c).includes('Light')) ? 'Lightbulb' : 'PowerOutlet';
}

/** `taken` holds every item name that already exists, so new names never collide. */
export function plan(channels: Channel[], room: string, name: string, taken: Set<string>): Plan {
  const free = (n: string) => { let x = n, i = 2; while (taken.has(x)) x = `${n}${i++}`; taken.add(x); return x; };
  const cs = channels.filter((c) => c.kind !== 'TRIGGER' && /^(Switch|Dimmer|Color|Rollershutter|Contact|Number)/.test(c.itemType ?? ''));
  const eq = equipment(cs);
  // A dimmer already turns a light on and off, so a separate switch would only get in the way.
  const use = (eq === 'Lightbulb' && cs.some((c) => c.itemType === 'Dimmer' || c.itemType === 'Color') ? cs.filter((c) => c.itemType !== 'Switch') : cs).slice(0, 6);
  const group = free(`${room}_${slug(name)}`);
  const items: NewItem[] = [{ name: group, type: 'Group', label: name, tags: [eq, 'facade'], groupNames: [room] }];
  const links: Plan['links'] = [];
  for (const c of use) {
    const n = free(`${group}_${slug(c.label ?? c.id)}`);
    // openHAB colour channels also accept dimmer items, and a dimmer is what the interface can control.
    items.push({ name: n, type: c.itemType === 'Color' ? 'Dimmer' : (c.itemType as string), label: c.label ?? c.id, tags: pointTags(c), groupNames: [group] });
    links.push({ item: n, channel: c.uid });
  }
  return { items, links };
}
