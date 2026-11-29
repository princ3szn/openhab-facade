'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, openEvents } from '@/lib/transport';
import { allLights, buildHome, commandFor, type Control, type Home, type RawItem, type TagClasses } from '@/lib/model';

type Status = 'loading' | 'live' | 'offline';
type Ctx = { home: Home | null; status: Status; notice: string; send: (c: Control, v?: number) => void; lightsOff: () => void; refresh: () => Promise<void> };
const C = createContext<Ctx | null>(null);

export function useHome() {
  const c = useContext(C);
  if (!c) throw new Error('HomeProvider is missing');
  return c;
}

export function HomeProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Record<string, RawItem>>({});
  const [tags, setTags] = useState<TagClasses>({});
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<Status>('loading');
  const [notice, setNotice] = useState('');
  const latest = useRef(items);
  const isLoaded = useRef(false);
  useEffect(() => { latest.current = items; isLoaded.current = loaded; });

  const load = useCallback(async () => {
    try {
      const r = await api('/api/home', { cache: 'no-store' });
      if (!r.ok) throw new Error('home');
      const d = (await r.json()) as { items: RawItem[]; tags: TagClasses };
      setItems(Object.fromEntries(d.items.map((i) => [i.name, i])));
      setTags(d.tags);
      setLoaded(true);
      setStatus('live');
    } catch {
      setStatus('offline');
    }
  }, []);

  useEffect(() => {
    load();
    let seen = false;
    const close = openEvents(
      (data) => {
        try {
          const ev = JSON.parse(data) as { topic: string; payload: string };
          const m = /^openhab\/items\/([^/]+)\/statechanged$/.exec(ev.topic);
          if (!m) return;
          const value = String((JSON.parse(ev.payload) as { value: unknown }).value);
          setItems((s) => (s[m[1]] ? { ...s, [m[1]]: { ...s[m[1]], state: value } } : s));
        } catch { /* ignore malformed events */ }
      },
      // After any reconnect, fetch everything again so nothing missed while offline stays stale.
      () => { if (seen || !isLoaded.current) load(); seen = true; },
      () => setStatus('offline'),
    );
    return close;
  }, [load]);

  const home = useMemo(() => (loaded ? buildHome(Object.values(items), tags) : null), [items, tags, loaded]);

  // Optimistic: show the result at once, then undo it quietly if openHAB did not accept the command.
  const send = useCallback((c: Control, v?: number) => {
    const { item, command, state } = commandFor(c, v);
    const prev = latest.current[item]?.state;
    setItems((s) => (s[item] ? { ...s, [item]: { ...s[item], state } } : s));
    api(`/api/items/${encodeURIComponent(item)}/command`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command }),
    })
      .then((r) => { if (!r.ok) throw new Error('command'); })
      .catch(() => {
        setItems((s) => (s[item] && prev !== undefined ? { ...s, [item]: { ...s[item], state: prev } } : s));
        setNotice('That did not go through. Please try again.');
        setTimeout(() => setNotice(''), 4000);
      });
  }, []);

  const lightsOff = useCallback(() => {
    if (!home) return;
    for (const { device } of allLights(home)) if (device.lit && device.control) send(device.control, 0);
  }, [home, send]);

  return <C.Provider value={{ home, status, notice, send, lightsOff, refresh: load }}>{children}</C.Provider>;
}
