import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';

export const dynamic = 'force-dynamic';

type Found = { thingUID: string; label?: string; thingTypeUID?: string; flag?: string };

/** Devices openHAB has discovered and is waiting for someone to approve. */
export async function GET() {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  try {
    const r = await oh('/inbox');
    if (!r.ok) throw new Error('upstream');
    const list = ((await r.json()) as Found[]).filter((f) => f.flag === 'NEW' || !f.flag);
    return NextResponse.json({ found: list.map((f) => ({ id: f.thingUID, label: f.label ?? f.thingUID, type: f.thingTypeUID ?? '' })) });
  } catch {
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}
