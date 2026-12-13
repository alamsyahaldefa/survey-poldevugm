import { connection } from 'next/server';
import { Icon } from '@/components/ui/Icon';
import { btnPrimary } from '@/components/ui/styles';
import { content } from '@/lib/instrument';
import { t } from '@/lib/instrument/ui';
import { getSettings } from '@/lib/settings';
import { surveyStatus, type SurveyStatus } from '@/lib/settings/status';

export const SURVEY_PATH = '/budayakementrans';

const POINT_ICONS = ['users', 'lock', 'hand', 'chart'] as const;

// The survey as an official "document": blue letterhead band (logo shape), V4 purpose and
// scope paragraphs verbatim (content.intro[1], [4]), key facts, then status + start.
export function SurveyCard({ children }: { children: React.ReactNode }) {
  return (
    <article
      aria-labelledby="survey-budaya-title"
      className="overflow-hidden shape-leaf bg-white shadow-[0_1px_2px_rgba(26,36,51,.06),0_12px_32px_-12px_rgba(31,53,112,.25)] ring-1 ring-line"
    >
      <div className="shape-leaf-top bg-brand px-5 pt-6 pb-7 text-white sm:px-8">
        <p className="m-0 font-bold text-ivory">{t.app.subtitle}</p>
        <h2
          id="survey-budaya-title"
          className="mt-1 mb-0 text-2xl leading-tight font-bold text-balance sm:text-3xl"
        >
          {t.portal.surveyTitle}
        </h2>
      </div>
      <div className="px-5 py-6 sm:px-8 sm:py-8">
        <div className="max-w-[68ch] text-ink [&>p]:mt-0 [&>p]:mb-4 [&>p:last-child]:mb-0">
          <p data-v4="intro-1">{content.intro[1]}</p>
          <p data-v4="intro-4">{content.intro[4]}</p>
        </div>
        <ul
          aria-label={t.portal.pointsLabel}
          className="mt-7 mb-0 grid list-none gap-3 p-0 sm:grid-cols-2"
        >
          {t.portal.points.map((p, i) => (
            <li key={p} className="flex items-start gap-3 rounded-lg bg-surface p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-tint text-brand-dark">
                <Icon name={POINT_ICONS[i] ?? 'check'} />
              </span>
              <span className="pt-1.5 leading-snug">{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-8 border-t border-line pt-6">{children}</div>
      </div>
    </article>
  );
}

const BADGE: Record<SurveyStatus, string> = {
  open: 'border-valid text-valid',
  notOpen: 'border-muted text-muted',
  closed: 'border-muted text-muted',
};

/** Status per request (R-15); "Mulai survei" only when open. Consent stays at step 0 of the survey. */
export async function SurveyStatusRow() {
  await connection();
  const status = surveyStatus(await getSettings(), 'OFFICIAL', new Date());
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="m-0 flex flex-wrap items-center gap-2 font-bold">
        <span>{t.portal.statusLabel}</span>
        <strong
          data-survey-status={status}
          className={`inline-flex items-center gap-2 rounded-full border-2 bg-white px-3 py-0.5 ${BADGE[status]}`}
        >
          <span aria-hidden="true" className="size-2 rounded-full bg-current" />
          {t.portal.status[status]}
        </strong>
      </p>
      {status === 'open' && (
        <a href={SURVEY_PATH} className={`${btnPrimary} w-full sm:w-auto`}>
          {t.portal.start}
          <Icon name="arrow-right" />
        </a>
      )}
    </div>
  );
}
