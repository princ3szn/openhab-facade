'use client';
import { useEffect, useState } from 'react';
import type { Device } from '@/lib/model';
import { useHome } from './HomeProvider';
import { Icon } from './Icon';

function Slider({ value, label, format, onCommit }: { value: number; label: string; format: (v: number) => string; onCommit: (v: number) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <>
      <div className="big">{format(v)}</div>
      <input type="range" min={0} max={100} step={1} value={v} aria-label={label}
        onChange={(e) => setV(+e.target.value)} onPointerUp={() => onCommit(v)} onKeyUp={() => onCommit(v)} />
    </>
  );
}

export function Sheet({ d, onClose }: { d: Device; onClose: () => void }) {
  const { send } = useHome();
  const c = d.control;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="veil" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={d.label} onClick={(e) => e.stopPropagation()}>
        <header>
          <button className="x" onClick={onClose} aria-label="Close"><Icon k="close" /></button>
          <div><h2>{d.label}</h2><p>{d.status}</p></div>
        </header>
        {c?.kind === 'dimmer' && (
          <>
            <Slider value={c.level} label="Brightness" format={(v) => `${Math.round(v)}%`} onCommit={(v) => send(c, v)} />
            <div className="presets">{[25, 50, 75, 100].map((n) => <button key={n} className={c.level === n ? 'on' : ''} onClick={() => send(c, n)}>{n}%</button>)}</div>
          </>
        )}
        {c?.kind === 'position' && (
          <>
            <Slider value={c.open} label="How open" format={(v) => `${Math.round(v)}% open`} onCommit={(v) => send(c, v)} />
            <div className="presets">{[['Closed', 0], ['Half', 50], ['Open', 100]].map(([t, n]) => <button key={t} className={c.open === n ? 'on' : ''} onClick={() => send(c, n as number)}>{t}</button>)}</div>
          </>
        )}
        {c?.kind === 'toggle' && (
          <div className="presets">
            {(d.kind === 'lock' ? [['Locked', 1], ['Unlocked', 0]] : [['On', 1], ['Off', 0]]).map(([t, n]) => (
              <button key={t} className={(c.on ? 1 : 0) === n ? 'on' : ''} onClick={() => send(c, n as number)}>{t}</button>
            ))}
          </div>
        )}
        {c?.kind === 'setpoint' && (
          <div className="step">
            <button className="rb" aria-label="Lower the target" onClick={() => send(c, c.value - c.step)}>-</button>
            <div className="big">{c.value} {c.unit}</div>
            <button className="rb" aria-label="Raise the target" onClick={() => send(c, c.value + c.step)}>+</button>
          </div>
        )}
      </div>
    </div>
  );
}
