// Step 13: summary before sending (R-10). One row per data step with its status and an
// "ubah" button that jumps to it; V4 closing text above the send button.
import { a7Item, content, matrices, multiItems, ocaiAspects, type Step } from '@/lib/instrument';
import { t } from '@/lib/instrument/ui';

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
      <h3>{t.review.title}</h3>
      {sections.map((sec) => (
        <section key={sec} aria-labelledby={`review-sec-${sec}`}>
          <h4 id={`review-sec-${sec}`}>{content.sections[sec]}</h4>
          <ul className="review-list">
            {rows
              .filter((r) => r.section === sec)
              .map((r) => {
                const id = `review-row-${r.index}`;
                return (
                  <li key={r.index} className="review-row" data-complete={r.complete}>
                    <span id={id} className="review-label">
                      {r.label}
                    </span>
                    <span className="review-status">
                      <span aria-hidden="true">{r.complete ? '✓ ' : '⚠ '}</span>
                      {r.complete ? t.review.complete : t.review.incomplete}
                    </span>
                    <button
                      type="button"
                      className="link-button"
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
      <p className="closing">{content.closing}</p>
    </div>
  );
}
