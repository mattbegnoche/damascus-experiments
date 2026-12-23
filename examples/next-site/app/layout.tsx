import { DamascusProvider } from '@damascus/next';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = { title: 'Damascus demo: Next.js' };

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DamascusProvider>
          <main>{children}</main>
        </DamascusProvider>
      </body>
    </html>
  );
}
