// seed.mjs
// Seeds a simulated home into a local openHAB instance through the REST API.
//
// Usage (Node 18 or newer):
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

// ---- point builders ----------------------------------------------------

const dimmer = (state) => ({
  suffix: "Brightness",
  label: "Brightness",
  type: "Dimmer",
  tags: ["Switch", "Light"],
  category: "light",
  state,
});

const onoff = (suffix, label, tags, state = "OFF") => ({
  suffix,
  label,
  type: "Switch",
  tags,
  state,
});

const temperature = (state) => ({
  suffix: "Temperature",
  label: "Temperature",
  type: "Number:Temperature",
  tags: ["Measurement", "Temperature"],
  state,
  pattern: "%.1f °C",
  readOnly: true,
  walk: { min: 18, max: 30, step: 0.2, unit: "°C", digits: 1 },
});

const humidity = (state) => ({
  suffix: "Humidity",
  label: "Humidity",
  type: "Number:Dimensionless",
  tags: ["Measurement", "Humidity"],
  state,
  pattern: "%.0f %%",
  readOnly: true,
  walk: { min: 30, max: 75, step: 1, unit: "%", digits: 0 },
});

const setpoint = (state) => ({
  suffix: "Setpoint",
  label: "Target temperature",
  type: "Number:Temperature",
  tags: ["Setpoint", "Temperature"],
  state,
  pattern: "%.1f °C",
  range: { min: 16, max: 28, step: 0.5 },
});

const motion = () => ({
  suffix: "Motion",
  label: "Motion",
  type: "Switch",
  tags: ["Status", "Presence"],
  state: "OFF",
  readOnly: true,
  pulse: true,
});

const contact = (suffix, label, state = "CLOSED") => ({
  suffix,
  label,
  type: "Contact",
  tags: ["Status", "OpenState"],
  state,
  readOnly: true,
});

const blinds = (state) => ({
  suffix: "Position",
  label: "Position",
  type: "Rollershutter",
  tags: ["Control", "OpenLevel"],
  category: "blinds",
  state,
});

// ---- the simulated home ------------------------------------------------
// Item names follow Room_Device_Point. Tags are openHAB semantic model tags.

const ROOMS = [
  {
    id: "LivingRoom",
    label: "Living Room",
    tag: "LivingRoom",
    devices: [
      { id: "CeilingLight", label: "Ceiling light", tag: "Lightbulb", points: [dimmer("60")] },
      {
        id: "FloorLamp",
        label: "Floor lamp",
        tag: "Lightbulb",
        points: [onoff("Power", "Power", ["Switch", "Light"], "ON")],
      },
      {
        id: "Thermostat",
        label: "Thermostat",
        tag: "HVAC",
        points: [temperature("22.4 °C"), setpoint("22 °C")],
      },
      { id: "Blinds", label: "Blinds", tag: "Blinds", points: [blinds("40")] },
      {
        id: "TV",
        label: "Television",
        tag: "Television",
        points: [onoff("Power", "Power", ["Switch", "Power"])],
      },
      { id: "Motion", label: "Motion sensor", tag: "MotionDetector", points: [motion()] },
    ],
  },
  {
    id: "Kitchen",
    label: "Kitchen",
    tag: "Kitchen",
    devices: [
      { id: "CeilingLight", label: "Ceiling light", tag: "Lightbulb", points: [dimmer("80")] },
      {
        id: "CabinetLights",
        label: "Cabinet lights",
        tag: "Lightbulb",
        points: [onoff("Power", "Power", ["Switch", "Light"], "ON")],
      },
      { id: "Window", label: "Window", tag: "Window", points: [contact("Contact", "Window")] },
    ],
  },
  {
    id: "Bedroom",
    label: "Bedroom",
    tag: "Bedroom",
    devices: [
      { id: "CeilingLight", label: "Ceiling light", tag: "Lightbulb", points: [dimmer("0")] },
      {
        id: "BedsideLamp",
        label: "Bedside lamp",
        tag: "Lightbulb",
        points: [onoff("Power", "Power", ["Switch", "Light"])],
      },
      { id: "Blinds", label: "Blinds", tag: "Blinds", points: [blinds("100")] },
      {
        id: "Climate",
        label: "Climate sensor",
        tag: "Sensor",
        points: [temperature("21.8 °C"), humidity("52 %")],
      },
    ],
  },
  {
    id: "Bathroom",
    label: "Bathroom",
    tag: "Bathroom",
    devices: [
      {
        id: "Light",
        label: "Light",
        tag: "Lightbulb",
        points: [onoff("Power", "Power", ["Switch", "Light"])],
      },
      {
        id: "ExtractorFan",
        label: "Extractor fan",
        tag: "Fan",
        points: [onoff("Power", "Power", ["Switch", "Power"])],
      },
      {
        id: "Climate",
        label: "Climate sensor",
        tag: "Sensor",
        points: [temperature("23.1 °C"), humidity("61 %")],
      },
    ],
  },
  {
    id: "Office",
    label: "Office",
    tag: "Office",
    devices: [
      {
        id: "DeskLamp",
        label: "Desk lamp",
        tag: "Lightbulb",
        points: [onoff("Power", "Power", ["Switch", "Light"], "ON")],
      },
      {
        id: "Plug",
        label: "Monitor plug",
        tag: "PowerOutlet",
        points: [onoff("Power", "Power", ["Switch", "Power"], "ON")],
      },
      { id: "Climate", label: "Climate sensor", tag: "Sensor", points: [temperature("24.0 °C")] },
    ],
  },
  {
    id: "Hallway",
    label: "Hallway",
    tag: "Corridor",
    devices: [
      { id: "FrontDoor", label: "Front door", tag: "FrontDoor", points: [contact("Contact", "Door")] },
      {
        id: "Lock",
        label: "Door lock",
        tag: "Lock",
        points: [onoff("Locked", "Locked", ["Switch", "Lock"], "ON")],
      },
      { id: "Motion", label: "Motion sensor", tag: "MotionDetector", points: [motion()] },
    ],
  },
];

function buildItems() {
  const items = [{ type: "Group", name: "Home", label: "Home", tags: ["House"] }];
  const points = [];
  for (const room of ROOMS) {
    items.push({
      type: "Group",
      name: room.id,
      label: room.label,
      tags: [room.tag],
      groupNames: ["Home"],
    });
    for (const dev of room.devices) {
      const devName = `${room.id}_${dev.id}`;
      items.push({
        type: "Group",
        name: devName,
        label: dev.label,
        tags: [dev.tag],
        groupNames: [room.id],
      });
      for (const p of dev.points) {
        const name = `${devName}_${p.suffix}`;
        const item = { type: p.type, name, label: p.label, tags: p.tags, groupNames: [devName] };
        if (p.category) item.category = p.category;
        items.push(item);
        points.push({ ...p, name });
      }
    }
  }
  return { items, points };
}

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
