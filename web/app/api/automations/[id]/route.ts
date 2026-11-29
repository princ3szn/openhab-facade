import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';

export const dynamic = 'force-dynamic';
const ID = /^facade_[a-f0-9]{16}$/;

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'automation', 20);
  if (blocked) return blocked;
  const { id } = await ctx.params;
  if (!ID.test(id)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const r = await oh(`/rules/${id}`, { method: 'DELETE' }).catch(() => null);
  return NextResponse.json({ ok: !!r?.ok }, { status: r?.ok ? 200 : 502 });
}
