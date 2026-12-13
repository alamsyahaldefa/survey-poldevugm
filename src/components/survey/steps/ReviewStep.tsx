// Step 13: summary before sending (R-10). One row per data step with its status and an
// "ubah" button that jumps to it; V4 closing text above the send button.
import { a7Item, content, matrices, multiItems, ocaiAspects, type Step } from '@/lib/instrument';
import { t } from '@/lib/instrument/ui';
import * as ui from '../ui';

const titles: Record<string, string> = {
  ...Object.fromEntries(matrices.map((m) => [m.key, m.title])),
  [a7Item.key]: a7Item.title,
  ...Object.fromEntries(multiItems.map((m) => [m.key, m.title])),
};

export function stepLabel(step: Step): string | null {
  switch (step.kind) {
    case 'demo':
      return content.sections[1];
    case 'diag':
      return (step.items ?? []).map((k) => titles[k] ?? k).join('; ');
    case 'ocai': {
      const a = ocaiAspects[step.aspect! - 1];
      return `${a.number}. ${a.title}`;
    }
    case 'fv':
      return content.pilot.heading;
    default:
      return null; // intro, ocaiIntro, review: nothing to summarise
  }
}

export interface ReviewRow {
  index: number;
  section: number;
  label: string;
  complete: boolean;
}

export function ReviewStep({
  rows,
  onEdit,
}: {
  rows: readonly ReviewRow[];
  onEdit: (stepIndex: number) => void;
}) {
  const sections = [...new Set(rows.map((r) => r.section))];
  return (
    <div className="review">
      <h3 className="m-0 mb-2 text-xl font-bold text-brand-dark">{t.review.title}</h3>
      {sections.map((sec) => (
        <section key={sec} aria-labelledby={`review-sec-${sec}`} className="mt-6">
          <h4 id={`review-sec-${sec}`} className="m-0 mb-2 text-base font-bold text-muted">
            {content.sections[sec]}
          </h4>
          <ul className="review-list m-0 list-none overflow-hidden rounded-xl p-0 ring-1 ring-line">
            {rows
              .filter((r) => r.section === sec)
              .map((r) => {
                const id = `review-row-${r.index}`;
                return (
                  <li
                    key={r.index}
                    className="review-row grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-t border-line bg-white px-4 py-2.5 first:border-t-0 sm:grid-cols-[1fr_auto_auto]"
                    data-complete={r.complete}
                  >
                    <span
                      id={id}
                      className="review-label col-span-full [overflow-wrap:anywhere] sm:col-span-1"
                    >
                      {r.label}
                    </span>
                    <span
                      className={`review-status font-bold ${r.complete ? 'text-valid' : 'text-error'}`}
                    >
                      <span aria-hidden="true">{r.complete ? '✓ ' : '⚠ '}</span>
                      {r.complete ? t.review.complete : t.review.incomplete}
                    </span>
                    <button
                      type="button"
                      className={`${ui.linkButton} justify-self-end`}
                      aria-describedby={id}
                      onClick={() => onEdit(r.index)}
                    >
                      {t.nav.edit}
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      <p className="closing mt-8 mb-0 rounded-xl bg-brand-tint px-4 py-3 font-bold text-brand-dark">
        {content.closing}
      </p>
    </div>
  );
}
