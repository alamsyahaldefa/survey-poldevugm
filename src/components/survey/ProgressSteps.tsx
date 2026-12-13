// Section labels (active one bold, not colour-only) + progress bar (R-02).
import { format, t } from '@/lib/instrument/ui';

interface Props {
  section: number;
  step: number;
  total: number;
}

export function ProgressSteps({ section, step, total }: Props) {
  const percent = total > 1 ? Math.round((step / (total - 1)) * 100) : 0;
  const text = format(t.progress.stepOf, { n: step + 1, total });
  return (
    <div className="progress-wrap">
      <ol className="steps" aria-label={t.progress.label}>
        {t.progress.parts.map((label, i) => (
          <li
            key={label}
            className={i === section ? 'active' : undefined}
            aria-current={i === section ? 'step' : undefined}
          >
            {label}
          </li>
        ))}
      </ol>
      <div
        className="progress"
        role="progressbar"
        aria-label={t.progress.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={text}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
