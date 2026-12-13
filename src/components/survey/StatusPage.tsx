// Status pages (R-13, R-15): not open yet, closed, already filled. No form is rendered.
import { t } from '@/lib/instrument/ui';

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
    <div className="card" data-status={kind}>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}
