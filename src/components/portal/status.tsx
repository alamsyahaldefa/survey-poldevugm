import { connection } from 'next/server';
import { cache } from 'react';
import { Icon } from '@/components/ui/Icon';
import { btnPrimary } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';
import { getSettings } from '@/lib/settings';
import { surveyStatus, type SurveyStatus } from '@/lib/settings/status';

export const SURVEY_PATH = '/budayakementrans';

/** One settings read per request, shared by every status-dependent piece of the page (R-15). */
const currentStatus = cache(async (): Promise<SurveyStatus> => {
  await connection();
  return surveyStatus(await getSettings(), 'OFFICIAL', new Date());
});

const BADGE: Record<SurveyStatus, string> = {
  open: 'border-valid text-valid',
  notOpen: 'border-muted text-muted',
  closed: 'border-muted text-muted',
};

/** "Status survei: ● Dibuka" — text + dot, never colour only. */
export async function StatusBadge() {
  const status = await currentStatus();
  return (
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
  );
}

/** "Mulai survei" only while open; otherwise a short note (or nothing, when `quiet`). */
export async function StartButton({
  className = '',
  quiet = false,
}: {
  className?: string;
  quiet?: boolean;
}) {
  const status = await currentStatus();
  if (status !== 'open') {
    return quiet ? null : <p className="m-0 text-muted">{t.portal.statusNote[status]}</p>;
  }
  return (
    <a href={SURVEY_PATH} className={`${btnPrimary} ${className}`}>
      {t.portal.start}
      <Icon name="arrow-right" />
    </a>
  );
}
