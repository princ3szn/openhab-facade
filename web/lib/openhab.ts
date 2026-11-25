import 'server-only';

const BASE = (process.env.OPENHAB_URL ?? 'http://localhost:8080').replace(/\/$/, '');
export const configured = () => !!process.env.OPENHAB_TOKEN;

/** Server-side call to the openHAB REST API. The token never leaves the server. */
export function oh(path: string, init: RequestInit = {}) {
  return fetch(`${BASE}/rest${path}`, {
    ...init,
    cache: 'no-store',
    headers: { 'X-OPENHAB-TOKEN': process.env.OPENHAB_TOKEN ?? '', ...(init.headers as Record<string, string>) },
  });
}
