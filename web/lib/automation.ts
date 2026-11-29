// "When this happens, do that": the choices a person sees, the sentence they read, and the openHAB rule that runs it.
import type { Device, Home } from './model';

export const COMMAND = /^(ON|OFF|UP|DOWN|STOP|OPEN|CLOSED|-?\d{1,4}(\.\d{1,2})?( ?[°%A-Za-z]{1,3})?)$/;

export type Trigger =
  | { kind: 'state'; item: string; state: 'ON' | 'OFF' | 'OPEN' | 'CLOSED' }
  | { kind: 'above' | 'below'; item: string; value: number; unit: string }
  | { kind: 'time'; at: string };
export type Action = { item: string; command: string };
export type Spec = { trigger: Trigger; action: Action };
export type TriggerOption = { room: string; text: string; trigger?: Trigger; ask?: 'above' | 'below'; item?: string; unit?: string };
export type ActionOption = { verb: string; after: string; command: string };

export function triggerOptions(home: Home): TriggerOption[] {
  const out: TriggerOption[] = [];
  for (const r of home.rooms) for (const d of r.devices) {
    const who = `${d.label} in ${r.label}`;
    const pair = (a: string, b: string, item: string, s1: 'ON' | 'OFF' | 'OPEN' | 'CLOSED', s2: 'ON' | 'OFF' | 'OPEN' | 'CLOSED') =>
      out.push({ room: r.label, text: `${who} ${a}`, trigger: { kind: 'state', item, state: s1 } }, { room: r.label, text: `${who} ${b}`, trigger: { kind: 'state', item, state: s2 } });
    for (const s of d.sensors) {
      if (s.kind === 'motion') pair('detects motion', 'stops detecting motion', s.item, 'ON', 'OFF');
      else if (s.kind === 'contact') pair('opens', 'closes', s.item, 'OPEN', 'CLOSED');
      else if (s.kind === 'switch') pair('turns on', 'turns off', s.item, 'ON', 'OFF');
      else if (s.kind === 'temperature') out.push({ room: r.label, text: `the temperature in ${r.label} rises above`, ask: 'above', item: s.item, unit: s.unit }, { room: r.label, text: `the temperature in ${r.label} drops below`, ask: 'below', item: s.item, unit: s.unit });
    }
    if (d.control?.kind === 'toggle') d.kind === 'lock' ? pair('is locked', 'is unlocked', d.control.item, 'ON', 'OFF') : pair('turns on', 'turns off', d.control.item, 'ON', 'OFF');
  }
  return out;
}

export function actionOptions(d: Device): ActionOption[] {
  const c = d.control;
  if (!c) return [];
  switch (c.kind) {
    case 'toggle': return d.kind === 'lock' ? [{ verb: 'lock', after: '', command: 'ON' }, { verb: 'unlock', after: '', command: 'OFF' }] : [{ verb: 'turn on', after: '', command: 'ON' }, { verb: 'turn off', after: '', command: 'OFF' }];
    case 'dimmer': return [{ verb: 'turn on', after: '', command: 'ON' }, { verb: 'turn off', after: '', command: 'OFF' }, { verb: 'dim', after: 'to 30%', command: '30' }, { verb: 'set', after: 'to 70%', command: '70' }];
    case 'position': return [{ verb: 'open', after: '', command: '0' }, { verb: 'close', after: '', command: '100' }, { verb: 'open', after: 'halfway', command: '50' }];
    case 'setpoint': return [18, 20, 22, 24].filter((v) => v >= c.min && v <= c.max).map((v) => ({ verb: 'set', after: `to ${v} ${c.unit}`, command: `${v} ${c.unit}` }));
  }
}

export const sentence = (when: string, a: ActionOption, device: string, room: string) => `When ${when}, ${a.verb} ${device} in ${room}${a.after ? ' ' + a.after : ''}.`;

/** Accepts only what the builder can produce, and only for items that really are sensors or controls in this home. */
export function validate(x: unknown, ok: { triggers: Set<string>; controls: Set<string> }): Spec | null {
  const s = x as Spec | null, t = s?.trigger, a = s?.action;
  if (!t || !a || typeof a.item !== 'string' || typeof a.command !== 'string' || !ok.controls.has(a.item) || !COMMAND.test(a.command)) return null;
  const action = { item: a.item, command: a.command };
  if (t.kind === 'time') return /^([01]\d|2[0-3]):[0-5]\d$/.test(t.at) ? { trigger: { kind: 'time', at: t.at }, action } : null;
  if (typeof t.item !== 'string' || !ok.triggers.has(t.item)) return null;
  if (t.kind === 'state') return ['ON', 'OFF', 'OPEN', 'CLOSED'].includes(t.state) ? { trigger: { kind: 'state', item: t.item, state: t.state }, action } : null;
  if ((t.kind === 'above' || t.kind === 'below') && Number.isFinite(t.value) && Math.abs(t.value) < 1000 && /^[°%A-Za-z]{0,4}$/.test(t.unit ?? '')) {
    return { trigger: { kind: t.kind, item: t.item, value: t.value, unit: t.unit ?? '' }, action };
  }
  return null;
}

/** The openHAB rule behind a spec. A threshold is a change trigger plus a condition, a time is a time-of-day trigger. */
export function toRule(uid: string, name: string, s: Spec) {
  const t = s.trigger;
  const triggers = t.kind === 'time'
    ? [{ id: '1', type: 'timer.TimeOfDayTrigger', configuration: { time: t.at } }]
    : [{ id: '1', type: 'core.ItemStateChangeTrigger', configuration: t.kind === 'state' ? { itemName: t.item, state: t.state } : { itemName: t.item } }];
  const conditions = t.kind === 'above' || t.kind === 'below'
    ? [{ id: '2', type: 'core.ItemStateCondition', configuration: { itemName: t.item, operator: t.kind === 'above' ? '>' : '<', state: `${t.value} ${t.unit}`.trim() } }]
    : [];
  const actions = [{ id: '3', type: 'core.ItemCommandAction', configuration: { itemName: s.action.item, command: s.action.command } }];
  return { uid, name, description: 'Created by the openHAB facade', tags: ['facade'], triggers, conditions, actions, configuration: {}, configDescriptions: [] };
}
