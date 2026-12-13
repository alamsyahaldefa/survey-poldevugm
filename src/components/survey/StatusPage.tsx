// Status pages (R-13, R-15): not open yet, closed, already filled. No form is rendered.
import Link from 'next/link';
import { t } from '@/lib/instrument/ui';
import { btnSecondary, panel, panelTitle } from './ui';

export type StatusKind = 'notOpen' | 'closed' | 'already' | 'pilotOff';

const TEXT: Record<StatusKind, { title: string; body: string }> = {
  notOpen: { title: t.status.notOpenTitle, body: t.status.notOpenBody },
  closed: { title: t.status.closedTitle, body: t.status.closedBody },
  already: { title: t.status.alreadyTitle, body: t.status.alreadyBody },
  pilotOff: { title: t.status.pilotOffTitle, body: t.status.pilotOffBody },
};

export function StatusPage({ kind }: { kind: StatusKind }) {
  const { title, body } = TEXT[kind];
  return (
    <div className={`${panel} mx-auto max-w-2xl`} data-status={kind}>
      <h2 className={panelTitle}>{title}</h2>
      <p className="m-0 max-w-[60ch] text-lg">{body}</p>
      <Link href="/" className={`${btnSecondary} mt-7 no-underline`}>
        {t.portal.backHome}
      </Link>
    </div>
  );
}
