// Call your openHAB from the terminal without curl.
//   npm run oh -- GET /rules?tags=facade
//   npm run oh -- POST /items/Hallway_Motion_Motion ON
// Reads OPENHAB_URL and OPENHAB_TOKEN from the environment or from web/.env.local. The token is never printed.
import { readFileSync } from 'node:fs';

const env = { ...process.env };
try {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z_]+)="?([^"]*)"?$/.exec(line.trim());
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }
} catch { /* no .env.local, fine */ }

const [method = 'GET', path = '/', body] = process.argv.slice(2);
if (!env.OPENHAB_TOKEN) { console.error('No OPENHAB_TOKEN found. Set it, or fill in web/.env.local.'); process.exit(1); }
const base = (env.OPENHAB_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');

try {
  const res = await fetch(`${base}/rest${path.startsWith('/') ? path : '/' + path}`, {
    method, headers: { 'X-OPENHAB-TOKEN': env.OPENHAB_TOKEN, 'Content-Type': 'text/plain' }, body,
  });
  const text = await res.text();
  console.log(res.status, res.statusText);
  try { console.log(JSON.stringify(JSON.parse(text), null, 2)); } catch { if (text) console.log(text); }
} catch (e) {
  console.error('Could not reach openHAB at', base, '-', e.cause?.code ?? e.message);
  process.exit(1);
}
