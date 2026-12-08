import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../lib/provision.ts';
import { buildHome, classifyTags } from '../lib/model.ts';
import { rawItems, tagList } from '../../scripts/home-data.mjs';

const bulb = [{ uid: 'x:b:1:power', id: 'power', itemType: 'Switch', label: 'Power' }, { uid: 'x:b:1:brightness', id: 'brightness', itemType: 'Dimmer', label: 'Brightness' }, { uid: 'x:b:1:color', id: 'color', itemType: 'Color', label: 'Colour' }];
const sensor = [{ uid: 'x:s:1:t', id: 't', itemType: 'Number:Temperature', label: 'Temperature' }, { uid: 'x:s:1:h', id: 'h', itemType: 'Number:Dimensionless', label: 'Humidity' }];

test('a bulb becomes a lightbulb group with dimmer points and no redundant switch', () => {
  const p = plan(bulb, 'Kitchen', 'Strip light', new Set());
  assert.deepEqual(p.items.map((i) => i.type), ['Group', 'Dimmer', 'Dimmer']);
  assert.deepEqual(p.items[0].tags, ['Lightbulb', 'facade']);
  assert.equal(p.items[0].name, 'Kitchen_StripLight');
  assert.equal(p.items[0].groupNames[0], 'Kitchen');
  assert.equal(p.links.length, 2);
});
test('names never collide with items that already exist', () => {
  const p = plan(sensor, 'Office', 'Climate', new Set(['Office_Climate', 'Office_Climate2']));
  assert.equal(p.items[0].name, 'Office_Climate3');
});
test('a sensor gets measurement tags and no controls', () => {
  const p = plan(sensor, 'Office', 'Climate', new Set());
  assert.deepEqual(p.items[0].tags, ['Sensor', 'facade']);
  assert.deepEqual(p.items[1].tags, ['Measurement', 'Temperature']);
  assert.deepEqual(p.items[2].tags, ['Measurement', 'Humidity']);
});
test('the new device appears in the right room, as the right thing, through the same translation layer', () => {
  const items = rawItems(), tags = classifyTags(tagList());
  const p = plan(bulb, 'Kitchen', 'Strip light', new Set(items.map((i) => i.name)));
  for (const i of p.items) items.push({ ...i, state: i.type === 'Group' ? 'NULL' : '0' });
  const kitchen = buildHome(items, tags).rooms.find((r) => r.id === 'Kitchen');
  const d = kitchen.devices.find((x) => x.label === 'Strip light');
  assert.equal(d.kind, 'light');
  assert.equal(d.control.kind, 'dimmer');
  assert.equal(d.status, 'Off');
  assert.equal(d.added, true);
  assert.equal(kitchen.devices.filter((x) => x.added).length, 1, 'only the device the app added can be removed');
});

test('channels the interface cannot use (dates, text) do not become items', () => {
  const moon = [{ uid: 'a:1:phase', id: 'phase', itemType: 'String', label: 'Phase' }, { uid: 'a:1:rise', id: 'rise', itemType: 'DateTime', label: 'Rise' }, { uid: 'a:1:illum', id: 'illum', itemType: 'Number:Dimensionless', label: 'Illumination' }];
  const p = plan(moon, 'Hallway', 'Local Moon', new Set());
  assert.deepEqual(p.items.map((i) => i.type), ['Group', 'Number:Dimensionless']);
});
