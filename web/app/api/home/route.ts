import { NextResponse } from 'next/server';
import { oh, configured } from '@/lib/openhab';
import { classifyTags, type RawItem } from '@/lib/model';

export const dynamic = 'force-dynamic';

type Upstream = { name: string; label?: string; type: string; state?: unknown; tags?: string[]; groupNames?: string[]; category?: string; stateDescription?: RawItem['stateDescription'] };

export async function GET() {
  if (!configured()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  try {
    const [ir, tr] = await Promise.all([oh('/items'), oh('/tags')]);
    if (!ir.ok || !tr.ok) throw new Error('upstream');
    // Only forward the fields the interface needs. Links and metadata stay behind.
    const items: RawItem[] = ((await ir.json()) as Upstream[]).map((i) => ({
      name: i.name, label: i.label, type: i.type, state: String(i.state ?? 'NULL'), tags: i.tags, groupNames: i.groupNames, category: i.category,
      stateDescription: i.stateDescription && { pattern: i.stateDescription.pattern, minimum: i.stateDescription.minimum, maximum: i.stateDescription.maximum, step: i.stateDescription.step, readOnly: i.stateDescription.readOnly },
    }));
    return NextResponse.json({ items, tags: classifyTags(await tr.json()) });
  } catch {
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}
