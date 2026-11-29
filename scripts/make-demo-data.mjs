// Writes web/lib/demo-home.json: the simulated home the browser demo starts from.
// Run `npm run demo-data` after changing scripts/home-data.mjs.
import { writeFileSync } from 'node:fs';
import { buildItems, rawItems, tagList } from './home-data.mjs';

const { points } = buildItems();
const out = {
  items: rawItems(),
  tags: tagList(),
  walk: points.filter((p) => p.walk).map((p) => ({ name: p.name, state: p.state, walk: p.walk })),
  pulse: points.filter((p) => p.pulse).map((p) => p.name),
};
writeFileSync(new URL('../web/lib/demo-home.json', import.meta.url), JSON.stringify(out, null, 1));
console.log('demo-home.json written:', out.items.length, 'items');
