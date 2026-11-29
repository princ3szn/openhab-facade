import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';
import { buildHome, classifyTags, type RawItem } from '@/lib/model';
import { toRule, validate } from '@/lib/automation';

export const dynamic = 'force-dynamic';

type Rule = { uid: string; name?: string; tags?: string[]; status?: { statusDetail?: string } };
const NAME = /^[\p{L}\p{N} .,:'\-%°()&/]{1,100}$/u;

/** Only automations made by this app. Anyone else's rules in openHAB are never listed or touched. */
export async function GET() {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  try {
    const r = await oh('/rules?tags=facade');
    if (!r.ok) throw new Error('upstream');
    const rules = ((await r.json()) as Rule[]).filter((x) => x.tags?.includes('facade'));
    return NextResponse.json({ rules: rules.map((x) => ({ id: x.uid, name: x.name ?? x.uid, enabled: x.status?.statusDetail !== 'DISABLED' })) });
  } catch {
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}

export async function POST(req: Request) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'automation', 10);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => null)) as { name?: unknown; spec?: unknown } | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!NAME.test(name)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  try {
    const [ir, tr] = await Promise.all([oh('/items'), oh('/tags')]);
    if (!ir.ok || !tr.ok) throw new Error('upstream');
    const home = buildHome((await ir.json()) as RawItem[], classifyTags(await tr.json()));
    const devices = home.rooms.flatMap((r) => r.devices);
    const ok = {
      controls: new Set(devices.flatMap((d) => (d.control ? [d.control.item] : []))),
      triggers: new Set(devices.flatMap((d) => [...d.sensors.map((s) => s.item), ...(d.control?.kind === 'toggle' ? [d.control.item] : [])])),
    };
    const spec = validate(body?.spec, ok);
    if (!spec) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const uid = `facade_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const r = await oh('/rules', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(toRule(uid, name, spec)) });
    if (!r.ok) throw new Error('create');
    return NextResponse.json({ ok: true, id: uid });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
