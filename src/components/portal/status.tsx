import { connection } from 'next/server';
import { cache } from 'react';
import { Icon } from '@/components/ui/Icon';
import { btnPrimary } from '@/components/ui/styles';
import { format, t } from '@/lib/instrument/ui';
import { getSettings } from '@/lib/settings';
import { surveyStatus, type SurveyStatus } from '@/lib/settings/status';
import { longWib } from '@/lib/time/wib';

export const SURVEY_PATH = '/budayakementrans';

/** One settings read per request, shared by every status-dependent piece of the page (R-15). */
const current = cache(async () => {
  await connection();
  const settings = await getSettings();
  return {
    status: surveyStatus(settings, 'OFFICIAL', new Date()) as SurveyStatus,
    openAt: settings.openAt,
    closeAt: settings.closeAt,
  };
});

const b = t.portal.badge;

/**
 * Status pill for the hero: dot + words (never colour only), with the schedule when the admin
 * has set one. Ivory background keeps the green/grey text above 4.5:1.
 */
export async function StatusBadge() {
  const { status, openAt, closeAt } = await current();
  const label =
    status === 'open'
      ? closeAt
        ? format(b.openUntil, { date: longWib(closeAt) })
        : b.open
      : status === 'notOpen'
        ? openAt
          ? format(b.notOpenFrom, { date: longWib(openAt) })
          : b.notOpen
        : b.closed;
  const tone = status === 'open' ? 'text-valid' : 'text-muted';
  return (
    <p
      data-survey-status={status}
      className={`m-0 inline-flex items-center gap-2.5 rounded-full bg-ivory py-1.5 pr-4 pl-3 text-[0.95rem] font-bold ${tone}`}
    >
      <span aria-hidden="true" className="relative flex size-2.5">
        {status === 'open' && (
          <span className="absolute inline-flex size-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
        )}
        <span className="relative inline-flex size-2.5 rounded-full bg-current" />
      </span>
      {label}
    </p>
  );
}

const IVORY =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-ivory px-6 py-3 font-bold text-brand-dark no-underline transition-colors duration-150 hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ivory';

/** "Mulai survei" only while open; otherwise nothing (`quiet`) or a short note. */
export async function StartButton({
  variant = 'primary',
  className = '',
  quiet = false,
}: {
  variant?: 'primary' | 'ivory';
  className?: string;
  quiet?: boolean;
}) {
  const { status } = await current();
  if (status !== 'open') {
    return quiet ? null : (
      <p className={`m-0 ${variant === 'ivory' ? 'text-ivory' : 'text-muted'}`}>
        {t.portal.statusNote[status]}
      </p>
    );
  }
  return (
    <a href={SURVEY_PATH} className={`${variant === 'ivory' ? IVORY : btnPrimary} ${className}`}>
      {t.portal.start}
      <Icon name="arrow-right" />
    </a>
  );
}
