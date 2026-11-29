import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHome, classifyTags, commandFor } from '../lib/model.ts';
import { rawItems, tagList } from '../../scripts/home-data.mjs';

const home = buildHome(rawItems(), classifyTags(tagList()));
const room = (id) => home.rooms.find((r) => r.id === id);
const device = (id) => home.rooms.flatMap((r) => r.devices).find((d) => d.id === id);

test('openHAB locations become six rooms and the house itself is not one', () => {
  assert.deepEqual(home.rooms.map((r) => r.label), ['Living Room', 'Kitchen', 'Bedroom', 'Bathroom', 'Office', 'Hallway']);
});
test('lights on are counted per room and for the whole home', () => {
  assert.equal(room('LivingRoom').lightsOn, 2);
  assert.equal(room('Bedroom').summary, 'Lights off');
  assert.equal(home.lightsOn, 5);
  assert.equal(room('Kitchen').summary, '2 lights on');
});
test('a thermostat becomes a setpoint control with its limits and a readable status', () => {
  const t = device('LivingRoom_Thermostat');
  assert.equal(t.kind, 'climate');
  assert.deepEqual({ min: t.control.min, max: t.control.max, step: t.control.step }, { min: 16, max: 28, step: 0.5 });
  assert.equal(t.status, '22.4 °C, target 22 °C');
});
test('blinds report how open they are, not openHAB\'s closed percentage', () => {
  assert.equal(device('LivingRoom_Blinds').status, '60% open');
  assert.equal(commandFor(device('LivingRoom_Blinds').control, 100).command, '0');
});
test('a lock is recognised even when its tag is also used on the point', () => {
  assert.equal(device('Hallway_Lock').kind, 'lock');
  assert.equal(device('Hallway_Lock').status, 'Locked');
});
test('sensors are readings, never controls', () => {
  const m = device('LivingRoom_Motion');
  assert.equal(m.control, undefined);
  assert.equal(m.status, 'No motion');
  assert.equal(device('Kitchen_Window').status, 'Closed');
});
test('commands carry the right openHAB text', () => {
  assert.equal(commandFor(device('LivingRoom_FloorLamp').control).command, 'OFF');
  assert.equal(commandFor(device('Bedroom_CeilingLight').control).command, '100');
  assert.equal(commandFor(device('LivingRoom_CeilingLight').control, 0).command, 'OFF');
  assert.equal(commandFor(device('LivingRoom_Thermostat').control, 99).command, '28 °C');
});

test('openHAB display patterns: %unit% is filled in, and a date template is never shown as text', () => {
  const tags = classifyTags(tagList());
  const items = [
    { name: 'R', label: 'R', type: 'Group', state: 'NULL', tags: ['LivingRoom'], groupNames: [] },
    { name: 'E', label: 'Moon', type: 'Group', state: 'NULL', tags: ['Sensor'], groupNames: ['R'] },
    { name: 'T', label: 'Temp', type: 'Number:Temperature', state: '22.4 °C', tags: ['Measurement', 'Temperature'], groupNames: ['E'], stateDescription: { pattern: '%.1f %unit%' } },
    { name: 'P', label: 'Illumination', type: 'Number:Dimensionless', state: '45.2 %', tags: ['Measurement'], groupNames: ['E'], stateDescription: { pattern: '%.0f %%' } },
    { name: 'D', label: 'Rise', type: 'DateTime', state: '2026-11-25T20:12:16.000+0100', tags: ['Measurement'], groupNames: ['E'], stateDescription: { pattern: '%1$tF %1$tR' } },
  ];
  const d = buildHome(items, tags).rooms[0].devices[0];
  assert.deepEqual(d.readings, ['22.4 °C', '45 %']);
  assert.ok(!d.status.includes('%1$'));
});
