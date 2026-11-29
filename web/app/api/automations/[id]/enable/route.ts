import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';

export const dynamic = 'force-dynamic';
const ID = /^facade_[a-f0-9]{16}$/;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'automation', 20);
  if (blocked) return blocked;
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { enabled?: unknown } | null;
  if (!ID.test(id) || typeof body?.enabled !== 'boolean') return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const r = await oh(`/rules/${id}/enable`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: String(body.enabled) }).catch(() => null);
  return NextResponse.json({ ok: !!r?.ok }, { status: r?.ok ? 200 : 502 });
}
