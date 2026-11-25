// seed.mjs
// Seeds a simulated home into a local openHAB instance through the REST API.
//
// Usage (Node 18 or newer, run from the web folder with: npm run seed):
//   node seed.mjs            create the semantic model and set initial states
//   node seed.mjs simulate   keep sensor values drifting so live updates are visible
//   node seed.mjs clean      delete every item this script created
//
// Environment:
//   OPENHAB_TOKEN   API token (required)
//   OPENHAB_URL     defaults to http://localhost:8080

const BASE = process.env.OPENHAB_URL ?? "http://localhost:8080";
const TOKEN = process.env.OPENHAB_TOKEN;

if (!TOKEN) {
  console.error("Set OPENHAB_TOKEN before running this script.");
  process.exit(1);
}

async function api(method, path, body, type = "application/json") {
  const res = await fetch(`${BASE}/rest${path}`, {
    method,
    headers: {
      "X-OPENHAB-TOKEN": TOKEN,
      "Content-Type": type,
      Accept: "application/json",
    },
    body:
      body === undefined
        ? undefined
        : type === "application/json"
          ? JSON.stringify(body)
          : String(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${text}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

import { buildItems } from './home-data.mjs';

// ---- modes -------------------------------------------------------------

async function seed() {
  const { items, points } = buildItems();

  const known = new Set((await api("GET", "/tags")).map((t) => t.name));
  const unknown = [...new Set(items.flatMap((i) => i.tags))].filter((t) => !known.has(t));
  if (unknown.length) {
    console.warn(`Warning: tags not found on this server: ${unknown.join(", ")}`);
    console.warn("Compare with GET /rest/tags and adjust the names in this file.");
  }

  for (const item of items) await api("PUT", `/items/${item.name}`, item);
  console.log(`Created ${items.length} items.`);

  for (const p of points) {
    const config = {};
    if (p.pattern) config.pattern = p.pattern;
    if (p.range) {
      config.minimum = p.range.min;
      config.maximum = p.range.max;
      config.step = p.range.step;
    }
    if (p.readOnly) config.readOnly = true;
    if (Object.keys(config).length) {
      await api("PUT", `/items/${p.name}/metadata/stateDescription`, { value: " ", config });
    }
    if (p.state !== undefined) {
      await api("PUT", `/items/${p.name}/state`, p.state, "text/plain");
    }
  }
  console.log("Metadata and initial states set.");
}

async function simulate() {
  const { points } = buildItems();
  const walkers = points.filter((p) => p.walk).map((p) => ({ ...p, value: parseFloat(p.state) }));
  const pulsers = points.filter((p) => p.pulse).map((p) => ({ ...p, on: false }));
  console.log(
    `Simulating ${walkers.length} sensors and ${pulsers.length} motion detectors. Press Ctrl+C to stop.`,
  );

  const send = (name, state) =>
    api("PUT", `/items/${name}/state`, state, "text/plain").catch((e) => console.error(e.message));

  setInterval(() => {
    for (const w of walkers) {
      const { min, max, step, unit, digits } = w.walk;
      w.value = Math.min(max, Math.max(min, w.value + (Math.random() - 0.5) * 2 * step));
      send(w.name, `${w.value.toFixed(digits)} ${unit}`);
    }
    for (const m of pulsers) {
      if (Math.random() < (m.on ? 0.4 : 0.1)) {
        m.on = !m.on;
        send(m.name, m.on ? "ON" : "OFF");
      }
    }
  }, 4000);
}

async function clean() {
  const { items } = buildItems();
  for (const item of [...items].reverse()) {
    await api("DELETE", `/items/${item.name}`).catch((e) => console.error(e.message));
  }
  console.log("Removed seeded items.");
}

const mode = process.argv[2];
try {
  if (mode === "simulate") await simulate();
  else if (mode === "clean") await clean();
  else await seed();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
