import { NextResponse } from 'next/server';

const hits = new Map<string, { n: number; reset: number }>();

/** Shared checks for every request that changes something: JSON only, same origin, and rate limited per route. */
export function guard(req: Request, bucket: string, max: number): NextResponse | null {
  const origin = req.headers.get('origin');
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json') || (origin && origin !== new URL(req.url).origin)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const key = `${bucket}:${req.headers.get('x-forwarded-for') ?? 'local'}`, now = Date.now(), h = hits.get(key);
  if (!h || h.reset < now) hits.set(key, { n: 1, reset: now + 10_000 });
  else if (++h.n > max) return NextResponse.json({ error: 'slow_down' }, { status: 429 });
  return null;
}
