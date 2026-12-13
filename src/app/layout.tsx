import type { Metadata, Viewport } from 'next';
import { t } from '@/lib/instrument/ui';
import './globals.css';

export const metadata: Metadata = {
  title: 'Survei Budaya Organisasi — Kementerian Transmigrasi 2026',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <header className="site-header">
          <div>
            <h1 className="site-title">{t.app.title}</h1>
            <p className="site-subtitle">{t.app.subtitle}</p>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
