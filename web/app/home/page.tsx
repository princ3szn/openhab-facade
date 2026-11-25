'use client';
import Link from 'next/link';
import { useHome } from '@/components/HomeProvider';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export default function Page() {
  const { home, status, lightsOff } = useHome();
  if (!home) return <p className="mute pad">{status === 'offline' ? 'We cannot reach your home yet. Check that openHAB is running and that your token is set.' : 'Opening your home...'}</p>;
  const n = home.lightsOn;
  return (
    <>
      <header className="head">
        <p className="mute">{greeting()}</p>
        <h1>Home</h1>
        <p className="lede">{n ? `${n} light${n > 1 ? 's' : ''} on.` : 'All lights are off.'}{home.temperature ? ` ${home.temperature} inside.` : ''}</p>
        <div className="row"><button className="btn" onClick={lightsOff} disabled={!n}>All lights off</button></div>
      </header>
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
