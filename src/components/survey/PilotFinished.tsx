// Shown on the pilot link once pilot mode is switched off (R-16, R-18). No form is rendered.
import Link from 'next/link';
import { t } from '@/lib/instrument/ui';
import { btnSecondary } from './ui';

const s = t.status;

type StepState = 'done' | 'current' | 'upcoming';
const STATE_LABEL: Record<StepState, string> = {
  done: 'selesai',
  current: 'sedang berlangsung',
  upcoming: 'berikutnya',
};

function StepMarker({ state }: { state: StepState }) {
  if (state === 'done') {
    return (
      <span className="flex size-8 items-center justify-center rounded-full bg-brand text-white">
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
          <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span className="flex size-8 items-center justify-center rounded-full border-2 border-brand bg-white">
        <span className="size-3 rounded-full bg-brand" />
      </span>
    );
  }
  return (
    <span className="flex size-8 items-center justify-center rounded-full border-2 border-line bg-white">
      <span className="size-1.5 rounded-full bg-line" />
    </span>
  );
}

export function PilotFinished() {
  const steps = s.pilotOffSteps as { title: string; note: string; state: StepState }[];
  return (
    <div data-status="pilotOff" className="mx-auto w-full max-w-5xl">
      <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_1px_2px_rgba(26,36,51,.06),0_12px_32px_-16px_rgba(31,53,112,.25)] ring-1 ring-line md:grid-cols-[1.55fr_1fr]">
        <section className="p-6 sm:p-10 lg:p-12">
          <h2 className="m-0 text-4xl leading-[1.1] font-bold text-brand-dark outline-none sm:text-5xl">
            {s.pilotOffTitleLead} <span className="block text-brand">{s.pilotOffTitleEmph}</span>
          </h2>
          <p className="mt-6 mb-0 max-w-[34ch] text-xl leading-snug font-bold text-ink">{s.pilotOffThanks}</p>
          <p className="mt-3 mb-0 max-w-[60ch] text-base leading-relaxed text-muted">{s.pilotOffBody}</p>
          <hr className="my-6 border-0 border-t border-line" />
          <p className="m-0 max-w-[60ch] font-bold text-ink">{s.pilotOffNext}</p>
          <Link href="/" className={`${btnSecondary} mt-7 no-underline`}>
            {t.portal.backHome}
          </Link>
        </section>
        <section
          aria-labelledby="tahapan-judul"
          className="border-t border-line bg-surface p-6 sm:p-10 md:flex md:flex-col md:justify-center md:border-t-0 md:border-l"
        >
          <h3 id="tahapan-judul" className="m-0 mb-6 text-lg font-bold text-brand-dark">
            {s.pilotOffStepsTitle}
          </h3>
          <ol className="m-0 list-none p-0">
            {steps.map((step, i) => (
              <li
                key={step.title}
                aria-current={step.state === 'current' ? 'step' : undefined}
                className="relative flex gap-4 pb-8 last:pb-0"
              >
                {i < steps.length - 1 && (
                  <span aria-hidden="true" className="absolute top-8 bottom-0 left-4 w-0.5 -translate-x-1/2 bg-line" />
                )}
                <span className="relative shrink-0" aria-hidden="true">
                  <StepMarker state={step.state} />
                </span>
                <div className="pt-0.5">
                  <p className="m-0 font-bold text-ink">
                    {step.title}
                    <span className="sr-only"> ({STATE_LABEL[step.state]})</span>
                  </p>
                  <p className={`m-0 mt-1 text-sm ${step.state === 'done' ? 'font-bold text-brand' : 'text-muted'}`}>
                    {step.note}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <p className="mt-4 mb-0 text-sm text-muted">{s.pilotOffFooter}</p>
    </div>
  );
}
