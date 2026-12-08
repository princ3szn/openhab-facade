import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';
import type { RawItem } from '@/lib/model';

export const dynamic = 'force-dynamic';

const ID = /^[A-Za-z0-9_]{1,160}$/;
type Module = { configuration?: { itemName?: string } };
type Rule = { uid: string; tags?: string[]; triggers?: Module[]; conditions?: Module[]; actions?: Module[] };
type Link = { itemName: string; channelUID: string };

/** Removes a device this app added: its items, its openHAB thing, and any automation of ours that used it. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'remove', 10);
  if (blocked) return blocked;
  const { id } = await ctx.params;
  if (!ID.test(id)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  try {
    const ir = await oh('/items');
    if (!ir.ok) throw new Error('upstream');
    const items = (await ir.json()) as RawItem[];
    // Only devices the app created carry the facade tag. Everything else in openHAB is left alone.
    const group = items.find((i) => i.name === id);
    if (!group || group.type !== 'Group' || !group.tags?.includes('facade')) return NextResponse.json({ error: 'not_removable' }, { status: 400 });
    const members = items.filter((i) => i.groupNames?.includes(id)).map((i) => i.name);
    const names = new Set([id, ...members]);

    const lr = await oh('/links');
    const things = new Set(lr.ok ? ((await lr.json()) as Link[]).filter((l) => names.has(l.itemName)).map((l) => l.channelUID.split(':').slice(0, -1).join(':')) : []);
    const rr = await oh('/rules?tags=facade');
    const rules = rr.ok
      ? ((await rr.json()) as Rule[]).filter((r) => r.uid.startsWith('facade_') && r.tags?.includes('facade') && [...(r.triggers ?? []), ...(r.conditions ?? []), ...(r.actions ?? [])].some((m) => names.has(m.configuration?.itemName ?? '')))
      : [];

    for (const r of rules) await oh(`/rules/${r.uid}`, { method: 'DELETE' });
    for (const n of members) await oh(`/items/${n}`, { method: 'DELETE' });
    await oh(`/items/${id}`, { method: 'DELETE' });
    for (const t of things) await oh(`/things/${encodeURIComponent(t)}`, { method: 'DELETE' });
    return NextResponse.json({ ok: true, automations: rules.length });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
