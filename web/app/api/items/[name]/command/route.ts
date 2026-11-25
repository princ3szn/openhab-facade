import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';

export const dynamic = 'force-dynamic';

const NAME = /^[A-Za-z0-9_]{1,128}$/;
const COMMAND = /^(ON|OFF|UP|DOWN|STOP|OPEN|CLOSED|-?\d{1,4}(\.\d{1,2})?( ?[°%A-Za-z]{1,3})?)$/;
const hits = new Map<string, { n: number; reset: number }>();

function limited(ip: string) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || h.reset < now) { hits.set(ip, { n: 1, reset: now + 10_000 }); return false; }
  return ++h.n > 60;
}

export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  // A JSON body cannot be sent by a plain cross-site form, and a foreign Origin is refused outright.
  const origin = req.headers.get('origin');
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json') || (origin && origin !== new URL(req.url).origin)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  if (limited(req.headers.get('x-forwarded-for') ?? 'local')) return NextResponse.json({ error: 'slow_down' }, { status: 429 });
  const { name } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { command?: unknown } | null;
  const command = typeof body?.command === 'string' ? body.command : '';
  if (!NAME.test(name) || !COMMAND.test(command)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  try {
    const r = await oh(`/items/${name}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: command });
    return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
  } catch {
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}
