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
