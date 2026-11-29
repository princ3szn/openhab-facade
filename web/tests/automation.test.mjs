import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHome, classifyTags } from '../lib/model.ts';
import { actionOptions, sentence, toRule, triggerOptions, validate } from '../lib/automation.ts';
import { rawItems, tagList } from '../../scripts/home-data.mjs';

const home = buildHome(rawItems(), classifyTags(tagList()));
const devices = home.rooms.flatMap((r) => r.devices);
const ok = {
  controls: new Set(devices.flatMap((d) => (d.control ? [d.control.item] : []))),
  triggers: new Set(devices.flatMap((d) => [...d.sensors.map((s) => s.item), ...(d.control?.kind === 'toggle' ? [d.control.item] : [])])),
};
const motion = { kind: 'state', item: 'Hallway_Motion_Motion', state: 'ON' };
const lamp = { item: 'LivingRoom_FloorLamp_Power', command: 'ON' };

test('sensors become choices a person can read', () => {
  const t = triggerOptions(home).map((o) => o.text);
  assert.ok(t.includes('Motion sensor in Hallway detects motion'));
  assert.ok(t.includes('Window in Kitchen opens'));
  assert.ok(t.includes('Door lock in Hallway is locked'));
  assert.ok(t.includes('the temperature in Living Room rises above'));
});
test('each kind of device offers sensible things to do', () => {
  const d = (id) => devices.find((x) => x.id === id);
  assert.deepEqual(actionOptions(d('Hallway_Lock')).map((a) => a.verb), ['lock', 'unlock']);
  assert.deepEqual(actionOptions(d('LivingRoom_Blinds')).map((a) => a.command), ['0', '100', '50']);
  assert.deepEqual(actionOptions(d('LivingRoom_CeilingLight')).map((a) => a.command), ['ON', 'OFF', '30', '70']);
  assert.deepEqual(actionOptions(d('LivingRoom_Motion')), []);
  assert.ok(actionOptions(d('LivingRoom_Thermostat')).every((a) => /^\d+ °C$/.test(a.command)));
});
test('the sentence reads like a person wrote it', () => {
  assert.equal(sentence('Motion sensor in Hallway detects motion', { verb: 'turn on', after: '', command: 'ON' }, 'Floor lamp', 'Living Room'), 'When Motion sensor in Hallway detects motion, turn on Floor lamp in Living Room.');
});
test('a threshold becomes a change trigger plus a condition, a time becomes a time trigger', () => {
  const r = toRule('facade_1', 'x', { trigger: { kind: 'above', item: 'T', value: 26, unit: '°C' }, action: lamp });
  assert.equal(r.triggers[0].type, 'core.ItemStateChangeTrigger');
  assert.deepEqual(r.conditions[0].configuration, { itemName: 'T', operator: '>', state: '26 °C' });
  assert.equal(r.actions[0].configuration.command, 'ON');
  assert.deepEqual(r.tags, ['facade']);
  assert.equal(toRule('facade_2', 'x', { trigger: { kind: 'time', at: '22:30' }, action: lamp }).triggers[0].configuration.time, '22:30');
});
test('only real sensors, real controls and safe values are accepted', () => {
  assert.ok(validate({ trigger: motion, action: lamp }, ok));
  assert.equal(validate({ trigger: { ...motion, item: 'Nope' }, action: lamp }, ok), null);
  assert.equal(validate({ trigger: motion, action: { item: 'Hallway_Motion_Motion', command: 'ON' } }, ok), null, 'a sensor is not a control');
  assert.equal(validate({ trigger: motion, action: { item: lamp.item, command: 'ON; DROP' } }, ok), null);
  assert.equal(validate({ trigger: { kind: 'time', at: '25:00' }, action: lamp }, ok), null);
  assert.equal(validate({ trigger: { kind: 'above', item: 'LivingRoom_Thermostat_Temperature', value: Infinity, unit: '°C' }, action: lamp }, ok), null);
  assert.equal(validate(null, ok), null);
});
