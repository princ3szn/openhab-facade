'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useHome } from '@/components/HomeProvider';
import { Icon } from '@/components/Icon';
import { api } from '@/lib/transport';
import type { Device } from '@/lib/model';
import { actionOptions, sentence, triggerOptions, type ActionOption, type Spec, type Trigger, type TriggerOption } from '@/lib/automation';

type Step = 'when' | 'value' | 'then' | 'do' | 'name' | 'saving' | 'done' | 'error';
const TITLES: Record<Step, string> = { when: 'When this happens', value: 'Set the detail', then: 'Do this to', do: 'What should it do?', name: 'Name it', saving: 'Saving', done: 'All set', error: 'That did not work' };

export default function Page() {
  const { home } = useHome();
  const [step, setStep] = useState<Step>('when');
  const [opt, setOpt] = useState<TriggerOption | null>(null);
  const [num, setNum] = useState('26');
  const [time, setTime] = useState('22:00');
  const [target, setTarget] = useState<{ room: string; d: Device } | null>(null);
  const [act, setAct] = useState<ActionOption | null>(null);
  const [name, setName] = useState('');
  const options = useMemo(() => (home ? triggerOptions(home) : []), [home]);

  const when = opt === null ? '' : opt.ask ? `${opt.text} ${num} ${opt.unit ?? ''}`.trim() : opt.trigger ? opt.text : `it is ${time}`;
  const trigger = (): Trigger | null => (opt === null ? null : opt.ask ? { kind: opt.ask, item: opt.item as string, value: Number(num), unit: opt.unit ?? '' } : opt.trigger ?? { kind: 'time', at: time });

  async function save() {
    const t = trigger();
    if (!t || !act || !target?.d.control) return;
    setStep('saving');
    const spec: Spec = { trigger: t, action: { item: target.d.control.item, command: act.command } };
    const r = await api('/api/automations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, spec }) }).catch(() => null);
    setStep(r?.ok ? 'done' : 'error');
  }
  const back = (to: Step | null) => to
    ? <button className="back" onClick={() => setStep(to)}><Icon k="back" /><span>Back</span></button>
    : <Link href="/automations" className="back"><Icon k="back" /><span>Automations</span></Link>;
  const grouped = <T extends { room: string }>(list: T[]) => [...new Set(list.map((x) => x.room))].map((room) => ({ room, items: list.filter((x) => x.room === room) }));
  if (!home) return <p className="mute pad">Opening your home...</p>;
  const devices = home.rooms.flatMap((r) => r.devices.filter((d) => d.control).map((d) => ({ room: r.label, d })));

  return (
    <>
      <header className="head">
        {step === 'when' ? back(null) : step === 'value' ? back('when') : step === 'then' ? back(opt?.ask || !opt?.trigger ? 'value' : 'when') : step === 'do' ? back('then') : step === 'name' ? back('do') : step === 'error' ? back('name') : null}
        <h1>{TITLES[step]}</h1>
        {step === 'name' && <p className="lede">You can keep this sentence or change it.</p>}
        {step === 'done' && <p className="lede">It is switched on and will run by itself.</p>}
        {step === 'error' && <p className="lede">Nothing was saved. Check that your home is reachable and try again.</p>}
      </header>
      {step === 'when' && (
        <>
          {grouped(options).map((g) => (
            <section key={g.room}><h2 className="sec">{g.room}</h2>
              <div className="grid">{g.items.map((o) => <button key={o.text + (o.trigger && 'state' in o.trigger ? o.trigger.state : '')} className="card" onClick={() => { setOpt(o); setStep(o.ask ? 'value' : 'then'); }}><span className="t">{o.text}</span></button>)}</div>
            </section>
          ))}
          <section><h2 className="sec">Time</h2>
            <div className="grid"><button className="card" onClick={() => { setOpt({ room: 'Time', text: 'at a set time' }); setStep('value'); }}><span className="t">At a set time</span></button></div>
          </section>
        </>
      )}
      {step === 'value' && opt && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); setStep('then'); }}>
          {opt.ask
            ? <label>{opt.text} <input className="field" type="number" value={num} onChange={(e) => setNum(e.target.value)} aria-label="Value" step="0.5" /> {opt.unit}</label>
            : <label>At <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" required /></label>}
          <div className="row"><button className="btn" type="submit" disabled={opt.ask ? !Number.isFinite(Number(num)) || num === '' : !time}>Continue</button></div>
        </form>
      )}
      {step === 'then' && grouped(devices).map((g) => (
        <section key={g.room}><h2 className="sec">{g.room}</h2>
          <div className="grid">{g.items.map((x) => <button key={x.d.id} className="card" onClick={() => { setTarget(x); setStep('do'); }}><span className="ic"><Icon k={x.d.kind} /></span><span className="t">{x.d.label}</span></button>)}</div>
        </section>
      ))}
      {step === 'do' && target && (
        <div className="grid">
          {actionOptions(target.d).map((a) => (
            <button key={a.verb + a.after} className="card" onClick={() => { setAct(a); setName(sentence(when, a, target.d.label, target.room)); setStep('name'); }}><span className="t">{a.verb} {a.after}</span></button>
          ))}
        </div>
      )}
      {step === 'name' && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(); }}>
          <input className="field" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-label="Automation name" />
          <div className="row"><button className="btn" type="submit" disabled={!name.trim()}>Save automation</button></div>
        </form>
      )}
      {step === 'saving' && <p className="mute pad">Saving...</p>}
      {step === 'done' && <div className="row"><Link className="btn" href="/automations">See my automations</Link></div>}
      {step === 'error' && <div className="row"><button className="btn" onClick={save}>Try again</button></div>}
    </>
  );
}
