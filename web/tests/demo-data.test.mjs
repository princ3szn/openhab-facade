import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rawItems, tagList } from '../../scripts/home-data.mjs';

const demo = JSON.parse(readFileSync(new URL('../lib/demo-home.json', import.meta.url), 'utf8'));

test('the browser demo starts from the same home as the seed script (run npm run demo-data if this fails)', () => {
  assert.deepEqual(demo.items, JSON.parse(JSON.stringify(rawItems())));
  assert.deepEqual(demo.tags, tagList());
});
