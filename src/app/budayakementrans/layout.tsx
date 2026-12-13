import type { Metadata } from 'next';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { reading } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

export const metadata: Metadata = {
  title: 'Survei Budaya Organisasi — Kementerian Transmigrasi 2026',
};

// Same identity as the landing hero (dark blue band, dot grid, leaf outline), kept short so
// the form starts high on a phone screen. The progress card overlaps the band.
export default function SurveyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader area={t.portal.title} />
      <div className="relative isolate overflow-hidden bg-[linear-gradient(135deg,var(--color-brand-dark)_0%,var(--color-brand)_100%)] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(rgba(239,234,235,.2)_1px,transparent_1.5px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_60%_90%_at_90%_10%,#000_10%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-40 -right-24 -z-10 size-[26rem] rounded-[46%_6%_46%_6%] border-[3px] border-white/10"
        />
        <div className={`${reading} pt-7 pb-20 sm:pt-9`}>
          <p className="m-0 font-bold text-ivory">{t.app.subtitle}</p>
          <h1 className="mt-1 mb-0 text-[1.75rem] leading-tight font-bold tracking-tight sm:text-4xl">
            {t.app.title}
          </h1>
        </div>
      </div>
      {children}
      <SiteFooter />
    </>
  );
}
