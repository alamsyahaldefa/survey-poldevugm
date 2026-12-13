import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

export const metadata: Metadata = {
  title: 'Survei Budaya Organisasi — Kementerian Transmigrasi 2026',
};

// Short title band in the landing page's colours, aligned with the navbar so the page reads
// as one column grid (progress aside + form on desktop).
export default function SurveyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader area={t.portal.title} backHome />
      <div className="relative isolate overflow-hidden bg-[linear-gradient(135deg,var(--color-brand-dark)_0%,var(--color-brand)_100%)] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(rgba(239,234,235,.2)_1px,transparent_1.5px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_50%_120%_at_95%_0%,#000_10%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-44 -right-20 -z-10 size-[24rem] rounded-[46%_6%_46%_6%] border-[3px] border-white/10"
        />
        <div className={`${container} py-6 sm:py-8`}>
          <p className="m-0 text-sm font-bold text-ivory sm:text-base">{t.app.subtitle}</p>
          <h1 className="mt-1 mb-0 text-2xl leading-tight font-bold tracking-tight sm:text-[2rem]">
            {t.app.title}
          </h1>
        </div>
      </div>
      {children}
      <SiteFooter />
    </>
  );
}
