import { Suspense } from 'react';
import { StartButton, StatusBadge } from '@/components/portal/status';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { Icon, type IconName } from '@/components/ui/Icon';
import { container } from '@/components/ui/styles';
import { content } from '@/lib/instrument';
import { t } from '@/lib/instrument/ui';

// Landing page for the one active survey. Server Components only (no survey bundle).
// V4 text (section titles, purpose and scope paragraphs) is rendered verbatim from the
// instrument file; everything else comes from ui_strings.json "portal".
const p = t.portal;

const sectionTitle = 'm-0 text-[1.75rem] leading-tight font-bold text-brand-dark sm:text-4xl';

export default function Landing() {
  return (
    <>
      <SiteHeader links={p.nav}>
        <Suspense fallback={null}>
          <StartButton quiet className="min-h-11! px-4! py-2! text-[0.95rem]" />
        </Suspense>
      </SiteHeader>

      <main id="konten" tabIndex={-1} className="flex-1 outline-none">
        <Hero />
        <About />
        <Privacy />
        <HowTo />
        <Faq />
        <Closing />
      </main>
      <SiteFooter />
    </>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="judul-survei"
      className="relative overflow-hidden bg-brand text-white"
    >
      {/* Leaf shape from the logo, as a quiet backdrop. */}
      <div
        aria-hidden="true"
        className="shape-leaf absolute -top-24 -right-40 hidden size-[34rem] bg-brand-light/35 lg:block"
      />
      <div
        className={`${container} relative grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:py-20`}
      >
        <div>
          <p className="m-0 text-lg text-ivory">{p.heroGreeting}</p>
          <h1
            id="judul-survei"
            className="mt-3 mb-0 text-[2.1rem] leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]"
          >
            {p.surveyTitle}
          </h1>
          <ul className="mt-6 mb-0 flex list-none flex-wrap gap-2 p-0">
            <Fact icon="clock">{p.facts.duration}</Fact>
            <Fact icon="layers">{p.facts.parts}</Fact>
            <Fact icon="lock">{p.facts.anonymous}</Fact>
          </ul>
          <div className="mt-8 rounded-xl bg-white p-4 text-ink sm:inline-flex sm:items-center sm:gap-5 sm:p-3 sm:pl-5">
            <Suspense fallback={null}>
              <StatusBadge />
              <div className="mt-3 sm:mt-0">
                <StartButton className="w-full sm:w-auto" />
              </div>
            </Suspense>
          </div>
          <p className="mt-5 mb-0">
            <a
              href="#tentang"
              className="inline-flex min-h-11 items-center gap-2 font-bold text-white underline underline-offset-4 focus-visible:outline-ivory"
            >
              {p.learnMore}
              <Icon name="arrow-down" className="size-4" />
            </a>
          </p>
        </div>

        <figure className="m-0 hidden lg:block" aria-labelledby="isi-kuesioner">
          <div className="shape-leaf bg-ivory p-7 text-ink shadow-[0_24px_48px_-20px_rgba(10,20,50,.55)]">
            <figcaption id="isi-kuesioner" className="font-bold text-brand-dark">
              {p.partsLabel}
            </figcaption>
            <ol className="mt-4 mb-0 list-none space-y-3 p-0">
              {content.sections.map((s, i) => (
                <li key={s} className="flex items-start gap-3 rounded-lg bg-white p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="pt-1 leading-snug">{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </figure>
      </div>
    </section>
  );
}

function Fact({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-full border border-white/40 px-3.5 py-1.5 font-bold">
      <Icon name={icon} className="size-4" />
      {children}
    </li>
  );
}

function About() {
  return (
    <section id="tentang" aria-labelledby="tentang-judul" className="scroll-mt-20 bg-white">
      <div className={`${container} grid gap-6 py-16 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
        <div>
          <h2 id="tentang-judul" className={sectionTitle}>
            {p.aboutTitle}
          </h2>
          <p className="mt-4 mb-0 inline-flex items-start gap-2 rounded-lg bg-brand-tint px-3 py-2 font-bold text-brand-dark">
            <Icon name="users" className="mt-0.5 size-5 shrink-0" />
            {p.executor}
          </p>
        </div>
        <div className="max-w-[68ch] text-lg text-ink [&>p]:mt-0 [&>p]:mb-5 [&>p:last-child]:mb-0">
          <p data-v4="intro-1">{content.intro[1]}</p>
          <p data-v4="intro-4">{content.intro[4]}</p>
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <section id="kerahasiaan" aria-labelledby="kerahasiaan-judul" className="scroll-mt-20">
      <div className={`${container} py-16 sm:py-20`}>
        <h2 id="kerahasiaan-judul" className={sectionTitle}>
          {p.privacyTitle}
        </h2>
        <p className="mt-3 mb-0 max-w-[60ch] text-lg text-muted">{p.privacyLead}</p>
        <ul className="mt-8 mb-0 grid list-none gap-x-10 gap-y-8 p-0 sm:grid-cols-2">
          {p.privacy.map((item) => (
            <li key={item.title} className="flex gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand text-white">
                <Icon name={item.icon as IconName} className="size-6" />
              </span>
              <div>
                <h3 className="m-0 text-xl font-bold">{item.title}</h3>
                <p className="mt-1 mb-0 text-muted">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function HowTo() {
  return (
    <section id="cara-mengisi" aria-labelledby="cara-judul" className="scroll-mt-20 bg-white">
      <div className={`${container} py-16 sm:py-20`}>
        <h2 id="cara-judul" className={sectionTitle}>
          {p.howTitle}
        </h2>
        <ol className="mt-10 mb-0 grid list-none gap-8 p-0 md:grid-cols-3 md:gap-6">
          {p.how.map((s, i) => (
            <li key={s.title} className="relative">
              {i < p.how.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-6 left-16 hidden h-0.5 w-[calc(100%-4.5rem)] bg-line md:block"
                />
              )}
              <span
                aria-hidden="true"
                className="grid size-12 place-items-center rounded-full border-2 border-brand-light bg-white text-xl font-bold text-brand-dark"
              >
                {i + 1}
              </span>
              <h3 className="mt-4 mb-0 text-xl font-bold">{s.title}</h3>
              <p className="mt-1 mb-0 max-w-[36ch] text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="tanya-jawab" aria-labelledby="faq-judul" className="scroll-mt-20">
      <div className={`${container} grid gap-8 py-16 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
        <h2 id="faq-judul" className={sectionTitle}>
          {p.faqTitle}
        </h2>
        <div className="divide-y divide-line border-y border-line">
          {p.faq.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {f.q}
                <Icon
                  name="plus"
                  className="size-5 shrink-0 text-brand transition-transform duration-200 group-open:rotate-45"
                />
              </summary>
              <p className="mt-0 mb-5 max-w-[62ch] text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section aria-labelledby="penutup-judul" className={`${container} pb-4`}>
      <div className="shape-leaf flex flex-col gap-6 bg-brand-dark px-6 py-10 text-white sm:flex-row sm:items-center sm:justify-between sm:px-12">
        <div>
          <h2 id="penutup-judul" className="m-0 text-3xl font-bold">
            {p.closingTitle}
          </h2>
          <p className="mt-2 mb-0 text-ivory">{p.closingBody}</p>
        </div>
        <Suspense fallback={null}>
          <div className="[&_p]:text-ivory">
            <StartButton className="w-full bg-ivory! text-brand-dark! hover:bg-white! focus-visible:outline-ivory! sm:w-auto" />
          </div>
        </Suspense>
      </div>
    </section>
  );
}
