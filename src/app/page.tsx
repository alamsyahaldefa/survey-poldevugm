import { Suspense } from 'react';
import { SurveyCard, SurveyStatusRow } from '@/components/portal/SurveyCard';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { reading } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

// Portal homepage: Server Components only, no survey bundle. One column, one call to action.
export default function Portal() {
  return (
    <>
      <SiteHeader />
      <main id="konten" tabIndex={-1} className="flex-1 outline-none">
        <section aria-labelledby="hero-title" className={`${reading} pt-10 pb-8 sm:pt-16 sm:pb-10`}>
          <h1
            id="hero-title"
            className="m-0 text-4xl leading-[1.1] font-bold tracking-tight text-brand-dark sm:text-5xl"
          >
            {t.portal.heroTitle}
          </h1>
          <p className="mt-4 mb-0 max-w-[58ch] text-lg text-ink sm:text-xl">{t.portal.heroBody}</p>
        </section>

        <section
          id="survei"
          aria-label={t.portal.activeTitle}
          className={`${reading} scroll-mt-24`}
        >
          <SurveyCard>
            <Suspense fallback={null}>
              <SurveyStatusRow />
            </Suspense>
          </SurveyCard>
        </section>

        <section aria-labelledby="how-title" className={`${reading} mt-14`}>
          <h2 id="how-title" className="m-0 text-2xl font-bold text-brand-dark">
            {t.portal.howTitle}
          </h2>
          <ol className="mt-6 mb-0 list-none p-0">
            {t.portal.how.map((s, i) => (
              <li
                key={s.title}
                className="relative grid grid-cols-[2.5rem_1fr] gap-4 pb-7 last:pb-0"
              >
                {i < t.portal.how.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-11 bottom-1 left-5 w-0.5 bg-line"
                  />
                )}
                <span
                  aria-hidden="true"
                  className="grid size-10 place-items-center rounded-full border-2 border-brand-light bg-white font-bold text-brand-dark"
                >
                  {i + 1}
                </span>
                <div className="pt-1.5">
                  <h3 className="m-0 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 mb-0 text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
