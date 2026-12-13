import type { Metadata } from 'next';
import { BrandLogo } from '@/components/BrandLogo';
import { t } from '@/lib/instrument/ui';

export const metadata: Metadata = {
  title: 'Survei Budaya Organisasi — Kementerian Transmigrasi 2026',
};

export default function SurveyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="site-header">
        <div>
          <BrandLogo priority />
          <h1 className="site-title">{t.app.title}</h1>
          <p className="site-subtitle">{t.app.subtitle}</p>
        </div>
      </header>
      {children}
    </>
  );
}
