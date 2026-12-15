import type { Metadata } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'ASM Studio — Video Preview, Karaoke Subtitle Editor & MP4 Renderer',
  description: 'Next.js + Remotion + Three.js Studio untuk paket proyek §7A',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme="dark">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Bebas+Neue&family=Cinzel:wght@700;800&family=Inter:wght@600;700;800&family=JetBrains+Mono:wght@600;700&family=Montserrat:wght@700;800;900&family=Oswald:wght@600;700&family=Playfair+Display:wght@700;800&family=Poppins:wght@700;800&family=Space+Grotesk:wght@700&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
