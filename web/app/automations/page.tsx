'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { api } from '@/lib/transport';

type Rule = { id: string; name: string; enabled: boolean };
const JSON_HEADERS = { 'Content-Type': 'application/json' };

export default function Page() {
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => api('/api/automations', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { rules: Rule[] }) => setRules(d.rules)).catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (r: Rule) => {
    setRules((l) => l && l.map((x) => (x.id === r.id ? { ...x, enabled: !r.enabled } : x)));
    const res = await api(`/api/automations/${r.id}/enable`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ enabled: !r.enabled }) }).catch(() => null);
    if (!res?.ok) load();
  };
  const remove = async (r: Rule) => {
    setRules((l) => l && l.filter((x) => x.id !== r.id));
    const res = await api(`/api/automations/${r.id}`, { method: 'DELETE', headers: JSON_HEADERS, body: '{}' }).catch(() => null);
    if (!res?.ok) load();
  };

  return (
    <>
      <header className="head">
        <Link href="/setup" className="back"><Icon k="back" /><span>Setup</span></Link>
        <h1>Automations</h1>
        <p className="lede">Things your home does by itself.</p>
        <div className="row"><Link className="btn" href="/automations/new">New automation</Link></div>
      </header>
      {failed && <p className="mute pad">We cannot reach your home right now.</p>}
      {rules?.length === 0 && <p className="mute pad">Nothing yet. Make your first one, like turning on a light when someone walks in.</p>}
      {rules?.map((r) => (
        <div className="rule" key={r.id}>
          <p>{r.name}</p>
          <button className="sw" role="switch" aria-checked={r.enabled} aria-label={`${r.enabled ? 'Turn off' : 'Turn on'}: ${r.name}`} onClick={() => toggle(r)} />
          <button className="rb" aria-label={`Delete: ${r.name}`} onClick={() => remove(r)}><Icon k="close" size={20} /></button>
        </div>
      ))}
    </>
  );
}
