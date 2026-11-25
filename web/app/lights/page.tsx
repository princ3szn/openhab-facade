'use client';
import { useRouter } from 'next/navigation';
import { useHome } from '@/components/HomeProvider';
import { Tile } from '@/components/Tile';

export default function Page() {
  const { home } = useHome();
  const router = useRouter();
  if (!home) return <p className="mute pad">Opening your home...</p>;
  return (
    <>
      <header className="head"><h1>Lights</h1><p className="lede">{home.lightsOn} of {home.lightsTotal} on.</p></header>
      {home.rooms.filter((r) => r.lightsTotal).map((r) => (
        <section key={r.id}>
          <h2 className="sec">{r.label}</h2>
          <div className="grid">
            {r.devices.filter((d) => d.kind === 'light' && d.control).map((d) => <Tile key={d.id} d={d} open={(x) => router.push(`/rooms/${r.id}?d=${x}`)} />)}
          </div>
        </section>
      ))}
    </>
  );
}
