'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useHome } from '@/components/HomeProvider';
import { RoomPanel } from '@/components/RoomPanel';
import { useWide } from '@/components/useWide';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

function View() {
  const { home, status, lightsOff } = useHome();
  const wide = useWide();
  const router = useRouter();
  const params = useSearchParams();
  if (!home) return <p className="mute pad">{status === 'offline' ? 'We cannot reach your home yet. Check that openHAB is running and that your token is set.' : 'Opening your home...'}</p>;
  const n = home.lightsOn;
  const head = (
    <header className="head">
      <p className="mute">{greeting()}</p>
      <h1>Home</h1>
      <p className="lede">{n ? `${n} light${n > 1 ? 's' : ''} on.` : 'All lights are off.'}{home.temperature ? ` ${home.temperature} inside.` : ''}</p>
      <div className="row"><button className="btn" onClick={lightsOff} disabled={!n}>All lights off</button></div>
    </header>
  );
  if (!wide) {
    return (
      <>
        {head}
        <section className="grid">
          {home.rooms.map((r) => (
            <Link key={r.id} href={`/rooms/${r.id}`} className={'card' + (r.lightsOn ? ' on' : '')}>
              <span className="t">{r.label}</span>
              <span className="st">{r.summary}{r.detail ? <><br />{r.detail}</> : null}</span>
            </Link>
          ))}
        </section>
      </>
    );
  }
  const sel = home.rooms.find((r) => r.id === params.get('room')) ?? home.rooms[0];
  return (
    <div className="split">
      <aside className="pane">
        {head}
        <nav className="rlist" aria-label="Rooms">
          {home.rooms.map((r) => (
            <button key={r.id} className={'card slim' + (r.lightsOn ? ' on' : '')} aria-current={r.id === sel?.id ? 'true' : undefined}
              onClick={() => router.replace(`/home?room=${r.id}`, { scroll: false })}>
              <span className="t">{r.label}</span><span className="st">{r.summary}</span>
            </button>
          ))}
        </nav>
      </aside>
      <section className="detail">{sel && <RoomPanel room={sel} back={false} />}</section>
    </div>
  );
}

export default function Page() { return <Suspense><View /></Suspense>; }
