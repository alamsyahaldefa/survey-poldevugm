import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { t } from '@/lib/instrument/ui';

export const metadata: Metadata = {
  title: 'Survei Budaya Organisasi — Kementerian Transmigrasi 2026',
};

export default function SurveyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader area={t.portal.title} />
      <div className="survey-band">
        <div className="survey-band-inner">
          <p className="survey-band-kicker">{t.app.subtitle}</p>
          <h1 className="survey-band-title">{t.app.title}</h1>
        </div>
      </div>
      {children}
      <SiteFooter />
    </>
  );
}
