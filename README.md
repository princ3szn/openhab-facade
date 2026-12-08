# openHAB facade

A calm interface for [openHAB](https://www.openhab.org/), the open source smart home platform. openHAB is powerful but makes people think in Bindings, Things, Channels and Items. This app lets them think in rooms and devices instead, without touching openHAB's backend.

**Live demo:** https://openhab-facade.vercel.app/ (runs a simulated home entirely in your browser, nothing is stored)

> An independent project, not affiliated with the openHAB project.


![Home](docs/home.png)
![Room on desktop](docs/desktop.png)
![Add a device](docs/add-device.png)


## What it does

| | |
|---|---|
| **Home** | Rooms and devices with live state. One tap switches a light, and a detail panel handles dimmers, blinds and thermostats. |
| **Add a device** | Four plain steps over openHAB's Inbox of discovered devices: choose it, choose a room, name it. The app creates the items, tags and links for you, and undoes everything if any step fails. A device it added can be removed again from its panel, which also removes any automation that used it. |
| **Automations** | "When this happens, do that" in plain steps. The app writes a real openHAB rule, so it keeps running when the app is closed. |
| **Welcome page** | A scroll-driven Three.js tour: a dark house that lights up room by room, then opens into a 3D floor plan of everything openHAB can reach. |

Responsive from phones to wide screens: a bottom bar on phones, a side rail on tablets, and from 1024px a room list beside the open room.

## How it fits together

```mermaid
flowchart LR
  B["Browser<br/>Next.js app"] -- "/api/home, /api/items/:name/command,<br/>/api/inbox, /api/automations" --> S["Next.js route handlers<br/>(holds the token)"]
  S -- "REST + API token" --> O[("openHAB")]
  O -- "server-sent events" --> S
  S -- "server-sent events" --> B
  M["lib/model.ts<br/>items + semantic tags -> rooms and devices"] -.-> B
```

The core idea is a translation layer. openHAB's semantic model already describes the home as locations, equipment and points, using tags. `web/lib/model.ts` turns that into rooms and devices a person understands. It is pure and tested, and runs on the server, in the browser and in the tests.

## Decisions worth a look

- **The token never reaches the browser.** The app talks to a thin server-side proxy. Responses are trimmed to the fields the interface needs, so openHAB links and metadata stay behind.
- **Every request that changes something is checked.** JSON only, same origin only, rate limited per route, with allow-lists for item names, commands, room names and times. A device can only be added to a real room, and a rule can only use real sensors and controls.
- **Automations stay in their lane.** Rules the app creates are tagged `facade`, and it only lists, switches or deletes those. Anyone else's rules are never touched.
- **Live updates that survive reality.** Changes arrive by server-sent events. After any reconnect the app reloads everything, so nothing missed while offline stays stale. Taps update instantly and quietly undo if openHAB refuses them.
- **Removal is scoped too.** Only devices the app itself added carry a `facade` tag, and only those can be removed. Removing one deletes its items, its openHAB thing and the automations that used it, and it can be discovered again afterwards.
- **Provisioning is all or nothing.** Adding a device approves it, creates the items, then links them. A failure removes what was made, newest first.
- **A demo that is safe to host.** With `NEXT_PUBLIC_DEMO=1` the whole backend is simulated in the visitor's browser (`web/lib/demo.ts`), so each visitor gets a private home and the host holds no state.

## Run it

Needs Node 22 or newer.

```
cd web
npm install
```

**Against a built-in mock (no openHAB, no Docker):**

```
npm run mock            # terminal 1: a fake openHAB on :8081
# terminal 2: put OPENHAB_URL="http://127.0.0.1:8081" and OPENHAB_TOKEN="mock" in web/.env.local
npm run dev
```

**Against your own openHAB:** put its URL and an API token in `web/.env.local` (see `web/.env.example`), run `npm run seed` once to create a simulated home with rooms, lights, a thermostat, blinds and sensors, then `npm run dev` and open http://localhost:3000.

**Browser-only demo:** put `NEXT_PUBLIC_DEMO=1` in `web/.env.local`. To host it, import the repository on Vercel and set the Root Directory to `web`. `web/vercel.json` already builds in demo mode.

Handy commands: `npm test`, `npm run typecheck`, `npm run seed -- simulate` (keeps sensors drifting), `npm run oh -- GET /rules?tags=facade` (call your openHAB without curl), `npm run demo-data` (regenerates the demo's starting home).

## Project layout

```
web/lib/model.ts         the translation layer (tested)
web/lib/provision.ts     what adding a device creates in openHAB (tested)
web/lib/automation.ts    automation choices, sentences and the rules written (tested)
web/lib/demo.ts          the in-browser openHAB used by the live demo
web/lib/guard.ts         shared checks for every request that changes something
web/app/api/*            the server-side proxy routes
web/components/*         tiles, panels, the live state provider
web/public/welcome.html  the 3D welcome page
scripts/                 seed, mock openHAB, demo data, and a small API helper
```

## Roadmap

Editing an existing automation, and more automation shapes such as several actions and delays.

## Testing

`npm test` runs 19 tests over the translation layer, provisioning, automation rules and the demo data. The mock includes a small rule engine, so automations genuinely run when developing without openHAB. The interface has been exercised against openHAB 5.2.3.
