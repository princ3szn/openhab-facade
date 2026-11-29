import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { guard } from '@/lib/guard';
import { COMMAND } from '@/lib/automation';

export const dynamic = 'force-dynamic';

const NAME = /^[A-Za-z0-9_]{1,128}$/;
export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const blocked = guard(req, 'command', 60);
  if (blocked) return blocked;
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
