// Numbered stepper for the four parts (current one bold + aria-current, finished ones ticked:
// never colour-only) + step counter and progress bar (R-02).
import { format, t } from '@/lib/instrument/ui';

interface Props {
  section: number;
  step: number;
  total: number;
}

const label = (part: string) => part.replace(/^\d+\.\s*/, '');

export function ProgressSteps({ section, step, total }: Props) {
  const percent = total > 1 ? Math.round((step / (total - 1)) * 100) : 0;
  const text = format(t.progress.stepOf, { n: step + 1, total });
  return (
    <div className="progress-wrap">
      <ol className="stepper" aria-label={t.progress.label}>
        {t.progress.parts.map((part, i) => {
          const state = i < section ? 'done' : i === section ? 'current' : 'todo';
          return (
            <li key={part} data-state={state} aria-current={i === section ? 'step' : undefined}>
              <span className="stepper-dot" aria-hidden="true">
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className="stepper-label">{label(part)}</span>
            </li>
          );
        })}
      </ol>
      <div className="progress-meta">
        <span>{text}</span>
        <span aria-hidden="true">{percent}%</span>
      </div>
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
