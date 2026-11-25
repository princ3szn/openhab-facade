import { oh, configured } from '@/lib/openhab';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Live item changes from openHAB (server-sent events), relayed with the token added on the server. */
export async function GET(req: Request) {
  if (!configured()) return new Response('not configured', { status: 503 });
  const up = await oh('/events?topics=openhab/items/*/statechanged', { headers: { Accept: 'text/event-stream' }, signal: req.signal }).catch(() => null);
  if (!up || !up.ok || !up.body) return new Response('unavailable', { status: 502 });
  return new Response(up.body, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' },
  });
}
