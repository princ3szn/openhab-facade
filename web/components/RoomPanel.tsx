'use client';
import Link from 'next/link';
import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Room } from '@/lib/model';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { Tile } from './Tile';

/** One room: its title, its devices and the detail panel. Used on its own page on small screens and beside the room list on wide ones. */
export function RoomPanel({ room, back }: { room: Room; back: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const open = params.get('d');
  const go = useCallback((d: string | null) => {
    const q = new URLSearchParams(params.toString());
    if (d) q.set('d', d); else q.delete('d');
    const s = q.toString();
    const url = s ? `${path}?${s}` : path;
    if (d) router.push(url, { scroll: false }); else router.replace(url, { scroll: false });
  }, [params, path, router]);
  const sel = room.devices.find((d) => d.id === open);
  return (
    <>
      <header className="head">
        {back && <Link href="/home" className="back"><Icon k="back" /><span>Home</span></Link>}
        <h1>{room.label}</h1>
        <p className="lede">{room.summary}{room.detail ? `. ${room.detail}` : ''}</p>
      </header>
      <section className="grid">{room.devices.map((d) => <Tile key={d.id} d={d} open={go} />)}</section>
      {sel && <Sheet d={sel} onClose={() => go(null)} />}
    </>
  );
}
