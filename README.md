# openHAB facade

A calm interface for openHAB: rooms and devices instead of Bindings, Things and Channels. The backend is untouched. This app only talks to openHAB's REST API and server-sent events.

## Run it

Needs Node 22 or newer.

```
cd web
npm install
```

**With the built-in mock (no openHAB, no Docker):**

```
npm run mock                      # terminal 1, fake openHAB on :8081
copy .env.example .env.local      # terminal 2, then set OPENHAB_URL=http://localhost:8081 and OPENHAB_TOKEN=mock
npm run dev
```

**With a real openHAB:** put its URL and an API token in `web/.env.local`, run `npm run seed` once to create the simulated home, then `npm run dev`. Open http://localhost:3000.

`npm test` runs the translation-layer tests, `npm run typecheck` checks the types.

## How it fits together

- `web/lib/model.ts` is the translation layer: openHAB items and semantic tags in, rooms and devices out. Pure and tested.
- `web/app/api/*` is a thin server-side proxy. The token lives only on the server; the browser never sees it.
  - `GET /api/home` returns trimmed items and tag classes. `GET /api/events` relays live changes. `POST /api/items/:name/command` sends a command.
  - Commands are validated (item name and command allow-lists), same-origin only, JSON only, and rate limited.
- `web/components/HomeProvider.tsx` holds the state: it loads once, applies live events, updates optimistically, and reloads after any reconnect.

## Add a device (slice 2)

Setup, then Add a device, walks through four plain steps: choose what was found, choose a room, name it, done.

- `GET /api/inbox` lists what openHAB has discovered (its Inbox).
- `POST /api/inbox/:uid/add` approves the device, then creates an equipment group and one item per useful channel with semantic tags in the chosen room, and links each item to its channel. If any step fails it removes what it made, so nothing is left half-built.
- The decisions about names, tags and which channels to keep live in `web/lib/provision.ts`, which is pure and tested.
- The mock offers three discoverable devices (an LED strip, a plug and a climate sensor). A real openHAB only has something in its Inbox once a binding that discovers devices is installed.

## Automations (slice 3)

Setup, then Automations, builds "when this happens, do that" in plain steps: pick what to watch (a motion sensor, a door, a temperature, a device, or a time), pick a device and what it should do, and name it. The app writes a real openHAB rule, so it keeps running when the app is closed.

- `web/lib/automation.ts` holds the choices, the sentence and the rule that is written, all pure and tested.
- Rules are tagged `facade`. The app only lists, switches and deletes rules it made itself, and only for items that are real sensors or controls in your home.
- A temperature rule is a change trigger plus a condition. A time rule uses openHAB's time-of-day trigger.
- The mock includes a small rule engine, so automations really run when you use it.
