'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useHome } from './HomeProvider';
import { DEMO } from '@/lib/transport';

const NAV = [{ href: '/home', label: 'Home', icon: 'home' }, { href: '/lights', label: 'Lights', icon: 'light' }, { href: '/setup', label: 'Setup', icon: 'setup' }];

export function Shell({ children }: { children: ReactNode }) {
  const { status, notice, home } = useHome();
  const path = usePathname();
  // The room's warmth follows how much of the house is lit.
  useEffect(() => {
    document.documentElement.style.setProperty('--glow', String(home && home.lightsTotal ? home.lightsOn / home.lightsTotal : 0));
  }, [home]);
  const current = (h: string) => (h === '/home' ? path.startsWith('/home') || path.startsWith('/rooms') : path.startsWith(h));
  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={current(n.href) ? 'page' : undefined}><Icon k={n.icon} /><span>{n.label}</span></Link>
        ))}
      </nav>
      <main>
        {DEMO && <p className="bar">You are exploring a demo home. Everything here is simulated and resets when you reload.</p>}
        {status === 'offline' && home && <p className="bar" role="status">Reconnecting to your home...</p>}
        {notice && <p className="bar" role="status">{notice}</p>}
        {children}
      </main>
    </div>
  );
}
