'use client';
import { Suspense, useCallback } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useHome } from '@/components/HomeProvider';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { Tile } from '@/components/Tile';

function View() {
  const { id } = useParams<{ id: string }>();
  const { home } = useHome();
  const router = useRouter();
  const path = usePathname();
  const open = useSearchParams().get('d');
  const close = useCallback(() => router.replace(path), [router, path]);
  if (!home) return <p className="mute pad">Opening your home...</p>;
  const room = home.rooms.find((r) => r.id === id);
  if (!room) return <p className="pad">That room is not here. <Link href="/home">Back to Home</Link></p>;
  const sel = room.devices.find((d) => d.id === open);
  return (
    <>
      <header className="head">
        <Link href="/home" className="back"><Icon k="back" /><span>Home</span></Link>
        <h1>{room.label}</h1>
        <p className="lede">{room.summary}{room.detail ? `. ${room.detail}` : ''}</p>
      </header>
      <section className="grid">{room.devices.map((d) => <Tile key={d.id} d={d} open={(x) => router.push(`${path}?d=${x}`)} />)}</section>
      {sel && <Sheet d={sel} onClose={close} />}
    </>
  );
}

export default function Page() { return <Suspense><View /></Suspense>; }
