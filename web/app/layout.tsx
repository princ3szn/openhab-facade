import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { HomeProvider } from '@/components/HomeProvider';
import { Shell } from '@/components/Shell';

export const metadata: Metadata = { title: 'Home', description: 'A calm interface for openHAB.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0B0705' };

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Fraunces:opsz,wght@9..144,300;9..144,400&display=swap" rel="stylesheet" />
      </head>
      <body><HomeProvider><Shell>{children}</Shell></HomeProvider></body>
    </html>
  );
}
