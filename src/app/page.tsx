import { Suspense } from 'react';
import { SurveyCard, SurveyStatusRow } from '@/components/portal/SurveyCard';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { t } from '@/lib/instrument/ui';

// Portal homepage: Server Components only, no survey bundle.
export default function Portal() {
  return (
    <>
      <SiteHeader />
      <main id="konten" className="portal" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-inner">
            <p className="hero-eyebrow">{t.portal.heroEyebrow}</p>
            <h1 id="hero-title">{t.portal.heroTitle}</h1>
            <p className="hero-lead">{t.portal.heroBody}</p>
            <a className="btn btn-ivory" href="#survei">
              {t.portal.heroCta}
            </a>
          </div>
        </section>

        <section id="survei" className="section" aria-labelledby="active-title">
          <h2 id="active-title" className="section-title">
            {t.portal.activeTitle}
          </h2>
          <SurveyCard>
            <Suspense fallback={null}>
              <SurveyStatusRow />
            </Suspense>
          </SurveyCard>
        </section>

        <section className="section" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title">
            {t.portal.howTitle}
          </h2>
          <ol className="how-list">
            {t.portal.how.map((s, i) => (
              <li key={s.title} className="how-item">
                <span className="how-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
