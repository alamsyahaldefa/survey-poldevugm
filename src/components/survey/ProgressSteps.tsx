// Numbered stepper for the four parts (current one bold + aria-current, finished ones ticked:
// never colour-only) + step counter and progress bar (R-02).
import { format, t } from '@/lib/instrument/ui';

interface Props {
  section: number;
  step: number;
  total: number;
}

const label = (part: string) => part.replace(/^\d+\.\s*/, '');

const DOT = {
  done: 'border-brand-light bg-brand-tint text-brand-dark',
  current: 'border-brand bg-brand text-white',
  todo: 'border-brand-light bg-white text-brand-dark',
} as const;

export function ProgressSteps({ section, step, total }: Props) {
  const percent = total > 1 ? Math.round((step / (total - 1)) * 100) : 0;
  const text = format(t.progress.stepOf, { n: step + 1, total });
  return (
    <div className="progress-wrap mb-4 rounded-2xl lg:mb-0 lg:p-5 bg-white px-4 pt-4 pb-3.5 shadow-[0_1px_2px_rgba(26,36,51,.06),0_12px_32px_-16px_rgba(31,53,112,.25)] ring-1 ring-line sm:px-6">
      <ol
        className="m-0 grid list-none grid-cols-4 p-0 lg:grid-cols-1"
        aria-label={t.progress.label}
      >
        {t.progress.parts.map((part, i) => {
          const state = i < section ? 'done' : i === section ? 'current' : 'todo';
          return (
            <li
              key={part}
              data-state={state}
              aria-current={i === section ? 'step' : undefined}
              className={`relative flex flex-col items-center gap-1.5 text-center text-xs sm:text-sm lg:flex-row lg:gap-3 lg:pb-5 lg:text-left lg:text-base lg:last:pb-0 ${
                state === 'current' ? 'font-bold text-ink' : 'text-muted'
              }`}
            >
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-4 right-[calc(50%+1.25rem)] h-0.5 w-[calc(100%-2.5rem)] lg:-top-5 lg:right-auto lg:left-[15px] lg:h-5 lg:w-0.5 ${
                    i <= section ? 'bg-brand-light' : 'bg-line'
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${DOT[state]}`}
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span>{label(part)}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-3.5 mb-1.5 flex justify-between text-sm text-muted lg:mt-6 lg:border-t lg:border-line lg:pt-4">
        <span>{text}</span>
        <span aria-hidden="true">{percent}%</span>
      </div>
      <div
        className="progress h-2 overflow-hidden rounded-full bg-brand-tint"
        role="progressbar"
        aria-label={t.progress.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={text}
      >
        <div
          className="h-full rounded-full bg-brand-light transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
