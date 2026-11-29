import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';
import { classifyTags, type RawItem } from '@/lib/model';
import { plan, type Channel } from '@/lib/provision';

export const dynamic = 'force-dynamic';

const UID = /^[A-Za-z0-9_:.-]{3,200}$/;
const ROOM = /^[A-Za-z0-9_]{1,128}$/;
const LABEL = /^[\p{L}\p{N} '\-]{1,40}$/u;

export async function POST(req: Request, ctx: { params: Promise<{ uid: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'add', 10);
  if (blocked) return blocked;
  const { uid } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { room?: unknown; name?: unknown } | null;
  const room = typeof body?.room === 'string' ? body.room : '', name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!UID.test(uid) || !ROOM.test(room) || !LABEL.test(name)) return NextResponse.json({ error: 'invalid' }, { status: 400 });

  const made: string[] = [];
  let approved = false;
  try {
    const [ir, tr] = await Promise.all([oh('/items'), oh('/tags')]);
    if (!ir.ok || !tr.ok) throw new Error('upstream');
    const items = (await ir.json()) as RawItem[], tags = classifyTags(await tr.json());
    // The room must be a real location in the home, not just any item name.
    const isLoc = (i: RawItem) => !!i.tags?.some((t) => tags[t] === 'location');
    const target = items.find((i) => i.name === room);
    if (!target || !isLoc(target) || items.some((i) => isLoc(i) && i.groupNames?.includes(room))) return NextResponse.json({ error: 'invalid' }, { status: 400 });

    const a = await oh(`/inbox/${encodeURIComponent(uid)}/approve`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: name });
    if (!a.ok) throw new Error('approve');
    approved = true;
    const t = await oh(`/things/${encodeURIComponent(uid)}`);
    if (!t.ok) throw new Error('thing');
    const { items: newItems, links } = plan(((await t.json()) as { channels?: Channel[] }).channels ?? [], room, name, new Set(items.map((i) => i.name)));
    for (const it of newItems) {
      const r = await oh(`/items/${it.name}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(it) });
      if (!r.ok) throw new Error('item');
      made.push(it.name);
    }
    for (const l of links) {
      const r = await oh(`/links/${l.item}/${encodeURIComponent(l.channel)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itemName: l.item, channelUID: l.channel, configuration: {} }) });
      if (!r.ok) throw new Error('link');
    }
    return NextResponse.json({ ok: true, device: newItems[0].name });
  } catch {
    // Leave nothing half-made: remove what we created, newest first, and the new thing itself.
    for (const n of made.reverse()) await oh(`/items/${n}`, { method: 'DELETE' }).catch(() => null);
    if (approved) await oh(`/things/${encodeURIComponent(uid)}`, { method: 'DELETE' }).catch(() => null);
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
