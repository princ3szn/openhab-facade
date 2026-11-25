const P: Record<string, string> = {
  light: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
  climate: 'M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z',
  blinds: 'M4 5h16M4 9h16M4 13h16M4 17h10M16 17v3',
  media: 'M3 6h18v11H3zM8 21h8',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  door: 'M6 3h12v18H6zM14 12h.01',
  window: 'M4 4h16v16H4zM12 4v16M4 12h16',
  sensor: 'M5 12a7 7 0 0 1 14 0M2 12a10 10 0 0 1 20 0M12 13v.01',
  outlet: 'M12 3v8M7.5 6.5a7 7 0 1 0 9 0',
  fan: 'M12 12v.01M12 11c0-5 4-7 5-4s-2 4-5 4zM13 12c5 0 7 4 4 5s-4-2-4-5zM12 13c0 5-4 7-5 4s2-4 5-4zM11 12c-5 0-7-4-4-5s4 2 4 5z',
  device: 'M12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9H4z',
  setup: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

export function Icon({ k, size = 24 }: { k: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[k] ?? P.device} />
    </svg>
  );
}
