// Shared description of the simulated home. Used by seed.mjs, mock-openhab.mjs and the tests.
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

export const ROOMS = [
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

export function buildItems() {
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


export const UID = { House:'Location_Indoor_Building_House', LivingRoom:'Location_Indoor_Room_LivingRoom', Kitchen:'Location_Indoor_Room_Kitchen', Bedroom:'Location_Indoor_Room_Bedroom', Bathroom:'Location_Indoor_Room_Bathroom', Office:'Location_Indoor_Room_Office', Corridor:'Location_Indoor_Room_Corridor', Lightbulb:'Equipment_LightSource_Lightbulb', HVAC:'Equipment_HVAC', Blinds:'Equipment_Blinds', Television:'Equipment_Screen_Television', MotionDetector:'Equipment_Sensor_MotionDetector', Window:'Equipment_Window', Sensor:'Equipment_Sensor', Fan:'Equipment_Fan', PowerOutlet:'Equipment_PowerOutlet', FrontDoor:'Equipment_Door_FrontDoor', Lock:'Equipment_Lock', Switch:'Point_Control_Switch', Control:'Point_Control', Measurement:'Point_Measurement', Setpoint:'Point_Setpoint', Status:'Point_Status', Light:'Property_Light', Temperature:'Property_Temperature', Humidity:'Property_Humidity', Presence:'Property_Presence', OpenState:'Property_OpenState', OpenLevel:'Property_OpenLevel', Power:'Property_Power' };
export const tagList = () => Object.entries(UID).map(([name, uid]) => ({ uid, name }));

// Items in the shape the real openHAB REST API returns them.
export function rawItems() {
  const { items, points } = buildItems();
  const P = new Map(points.map((p) => [p.name, p]));
  return items.map((i) => {
    const p = P.get(i.name);
    const sd = p && { readOnly: !!p.readOnly, ...(p.pattern && { pattern: p.pattern }), ...(p.range && { minimum: p.range.min, maximum: p.range.max, step: p.range.step }) };
    return { name: i.name, label: i.label, type: i.type, state: p ? p.state : 'NULL', tags: i.tags, groupNames: i.groupNames ?? [], category: i.category, ...(sd && { stateDescription: sd }) };
  });
}
