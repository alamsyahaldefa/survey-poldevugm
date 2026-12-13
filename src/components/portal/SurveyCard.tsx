import { connection } from 'next/server';
import { content } from '@/lib/instrument';
import { t } from '@/lib/instrument/ui';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

export const SURVEY_PATH = '/budayakementrans';

// Server-only card. Purpose and scope paragraphs are V4 intro text verbatim (content.intro[1], [4]).
export function SurveyCard({ children }: { children: React.ReactNode }) {
  return (
    <article className="survey-card" aria-labelledby="survey-budaya-title">
      <div className="survey-card-main">
        <h3 id="survey-budaya-title">{t.portal.surveyTitle}</h3>
        <p data-v4="intro-1">{content.intro[1]}</p>
        <p data-v4="intro-4">{content.intro[4]}</p>
      </div>
      <aside className="survey-card-side" aria-label={t.portal.aboutLabel}>
        {children}
        <ul className="survey-points" aria-label={t.portal.pointsLabel}>
          {t.portal.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </aside>
    </article>
  );
}

/** Status per request (R-15); "Mulai survei" only when open. Consent stays at step 0 of the survey. */
export async function SurveyStatusRow() {
  await connection();
  const status = surveyStatus(await getSettings(), 'OFFICIAL', new Date());
  return (
    <div className="survey-status">
      <p className="survey-status-text">
        <span>{t.portal.statusLabel}</span>{' '}
        <strong className={`status-badge ${status}`} data-survey-status={status}>
          {t.portal.status[status]}
        </strong>
      </p>
      {status === 'open' && (
        <a className="btn btn-primary btn-block" href={SURVEY_PATH}>
          {t.portal.start}
        </a>
      )}
    </div>
  );
}
