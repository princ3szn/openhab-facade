'use client';
import type { Device } from '@/lib/model';
import { useHome } from './HomeProvider';
import { Icon } from './Icon';

export function Tile({ d, open }: { d: Device; open: (id: string) => void }) {
  const { send } = useHome();
  const c = d.control;
  const quick = c?.kind === 'toggle' || c?.kind === 'dimmer';
  const pressed = c?.kind === 'toggle' ? c.on : c?.kind === 'dimmer' ? c.level > 0 : undefined;
  const body = (<><span className="ic"><Icon k={d.kind} /></span><span className="nm">{d.label}</span><span className="st">{d.status}</span></>);
  return (
    <div className={'tile' + (d.lit ? ' on' : '')}>
      {c ? (
        <button className="tap" aria-pressed={pressed} onClick={() => (quick ? send(c) : open(d.id))}>{body}</button>
      ) : (
        <div className="tap">{body}</div>
      )}
      {((c && c.kind !== 'toggle') || d.added) && (
        <button className="more" onClick={() => open(d.id)} aria-label={`More for ${d.label}`}><Icon k="more" size={22} /></button>
      )}
    </div>
  );
}
