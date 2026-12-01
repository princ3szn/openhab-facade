'use client';
import { useSyncExternalStore } from 'react';

/** True on screens wide enough for the room list and the room side by side. */
export function useWide(min = 1024) {
  const q = `(min-width:${min}px)`;
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(q).matches,
    () => false,
  );
}
