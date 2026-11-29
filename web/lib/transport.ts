// The one place that decides where the app's requests go: the real server routes, or the in-browser demo.
export const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';

export async function api(path: string, init?: RequestInit): Promise<Response> {
  if (!DEMO) return fetch(path, init);
  return (await import('./demo')).handle(path, init);
}

export function openEvents(onMessage: (data: string) => void, onOpen: () => void, onError: () => void): () => void {
  if (!DEMO) {
    const es = new EventSource('/api/events');
    es.onopen = onOpen;
    es.onerror = onError;
    es.onmessage = (e) => onMessage(e.data);
    return () => es.close();
  }
  let off = () => {}, closed = false;
  import('./demo').then((d) => { if (!closed) { off = d.subscribe(onMessage); onOpen(); } });
  return () => { closed = true; off(); };
}
