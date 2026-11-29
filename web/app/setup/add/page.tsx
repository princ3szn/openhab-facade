'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useHome } from '@/components/HomeProvider';
import { Icon } from '@/components/Icon';
import { api } from '@/lib/transport';

type Found = { id: string; label: string; type: string };
type Step = 'find' | 'room' | 'name' | 'adding' | 'done' | 'error';
const iconFor = (t: string) => (/bulb|light|lamp|strip/i.test(t) ? 'light' : /sensor|thermo/i.test(t) ? 'sensor' : /plug|outlet/i.test(t) ? 'outlet' : 'device');

export default function Page() {
  const { home, refresh } = useHome();
  const [step, setStep] = useState<Step>('find');
  const [found, setFound] = useState<Found[] | null>(null);
  const [pick, setPick] = useState<Found | null>(null);
  const [room, setRoom] = useState('');
  const [name, setName] = useState('');

  // Look for new devices every few seconds while the person is choosing one.
  useEffect(() => {
    if (step !== 'find') return;
    let live = true;
    const look = () => api('/api/inbox', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { found: Found[] }) => live && setFound(d.found)).catch(() => live && setFound([]));
    look();
    const t = setInterval(look, 4000);
    return () => { live = false; clearInterval(t); };
  }, [step]);

  async function add() {
    if (!pick) return;
    setStep('adding');
    const r = await api(`/api/inbox/${encodeURIComponent(pick.id)}/add`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, name }),
    }).catch(() => null);
    if (r?.ok) { await refresh(); setStep('done'); } else setStep('error');
  }

  const back = (to: Step | null) => to
    ? <button className="back" onClick={() => setStep(to)}><Icon k="back" /><span>Back</span></button>
    : <Link href="/setup" className="back"><Icon k="back" /><span>Setup</span></Link>;
  const roomLabel = home?.rooms.find((r) => r.id === room)?.label ?? '';

  return (
    <>
      <header className="head">
        {step === 'room' ? back('find') : step === 'name' ? back('room') : step === 'error' ? back('name') : step === 'find' ? back(null) : null}
        <h1>{step === 'find' ? 'Add a device' : step === 'room' ? 'Which room?' : step === 'name' ? 'Name it' : step === 'adding' ? 'Adding' : step === 'done' ? 'All set' : 'That did not work'}</h1>
        <p className="lede">
          {step === 'find' && (found?.length ? 'We found these. Choose one to add.' : 'Looking for devices. Turn the device on and keep it close.')}
          {step === 'room' && 'Where does it live?'}
          {step === 'name' && 'You can change the name later.'}
          {step === 'adding' && 'Setting it up, one moment...'}
          {step === 'done' && `${name} is now in ${roomLabel}.`}
          {step === 'error' && 'Nothing was changed. Check that your home is reachable and try again.'}
        </p>
      </header>
      {step === 'find' && (
        <section className="grid">
          {found?.map((f) => (
            <button key={f.id} className="card" onClick={() => { setPick(f); setName(f.label); setStep('room'); }}>
              <span className="ic"><Icon k={iconFor(f.type)} /></span><span className="t">{f.label}</span>
            </button>
          ))}
        </section>
      )}
      {step === 'room' && (
        <section className="grid">
          {home?.rooms.map((r) => (
            <button key={r.id} className="card" onClick={() => { setRoom(r.id); setStep('name'); }}><span className="t">{r.label}</span></button>
          ))}
        </section>
      )}
      {step === 'name' && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add(); }}>
          <input className="field" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label="Device name" autoFocus />
          <div className="row"><button className="btn" type="submit" disabled={!name.trim()}>Add to {roomLabel}</button></div>
        </form>
      )}
      {step === 'done' && (
        <div className="row">
          <Link className="btn" href={`/rooms/${room}`}>Open {roomLabel}</Link>{' '}
          <button className="btn ghost" onClick={() => { setFound(null); setStep('find'); }}>Add another</button>
        </div>
      )}
      {step === 'error' && <div className="row"><button className="btn" onClick={add}>Try again</button></div>}
    </>
  );
}
