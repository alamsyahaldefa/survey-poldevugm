import { Suspense } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { SurveyCard, SurveyStatusRow } from '@/components/portal/SurveyCard';
import { t } from '@/lib/instrument/ui';

// Portal homepage: Server Components only, no survey bundle.
export default function Portal() {
  return (
    <>
      <header className="site-header">
        <div>
          <BrandLogo priority />
          <h1 className="site-title">{t.portal.title}</h1>
        </div>
      </header>
      <main className="portal">
        <section className="portal-hero" aria-labelledby="hero-title">
          <h2 id="hero-title">{t.portal.heroTitle}</h2>
          <p>{t.portal.heroBody}</p>
        </section>
        <SurveyCard>
          <Suspense fallback={null}>
            <SurveyStatusRow />
          </Suspense>
        </SurveyCard>
      </main>
      <footer className="portal-footer">
        <div>
          <p>
            {t.portal.contactLabel} {t.portal.contact}
          </p>
          <p>{t.portal.copyright}</p>
        </div>
      </footer>
    </>
  );
}
