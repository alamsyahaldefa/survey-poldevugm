'use client';
// Scale matrix A1â€“A6 (R-06). One DOM for both layouts, switched by CSS at 640 px:
// desktop = table-like rows with numbered columns; phone = one card per statement with
// full scale labels stacked vertically. Each statement is a fieldset; the radio's
// accessible name is always the full scale label (the column number is aria-hidden).
import type { MatrixItem } from '@/lib/instrument';
import { fieldId } from './ChoiceGroup';
import { ErrorText } from './ErrorText';
import * as ui from './ui';
import { t } from '@/lib/instrument/ui';

const cols = 'sm:grid-cols-[repeat(var(--cols),minmax(44px,1fr))]';

interface Props {
  item: MatrixItem;
  answers: Record<string, unknown>;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: number) => void;
}

export function Matrix({ item, answers, errorText, onAnswer }: Props) {
  const titleId = `${fieldId(item.key)}-title`;
  const promptId = `${fieldId(item.key)}-prompt`;
  const keyId = `${fieldId(item.key)}-scale`;
  return (
    <section className="matrix mb-10 last:mb-0" aria-labelledby={titleId}>
      <h3 id={titleId} className="m-0 mb-2 text-lg leading-snug font-bold text-ink">
        {item.title}
      </h3>
      <p id={promptId} className={ui.desc}>
        {item.prompt}
      </p>
      <p
        id={keyId}
        className="scale-key m-0 mb-4 rounded-lg bg-surface px-3 py-2 text-[0.95rem] text-muted sm:sr-only"
      >
        {item.scale.map((o) => `${o.code} = ${o.label}`).join('; ')}
      </p>
      <div
        className="matrix-head hidden rounded-t-lg bg-brand-tint text-brand-dark shadow-[0_1px_0_var(--color-line)] sm:flex"
        aria-hidden="true"
      >
        <span className="flex w-1/2 items-end px-4 py-2 font-bold">{t.matrix.statementHead}</span>
        <span
          className={`grid w-1/2 px-1 py-2 text-center ${cols}`}
          style={{ '--cols': item.scale.length } as React.CSSProperties}
        >
          {item.scale.map((o) => (
            <span key={o.code} className="flex flex-col items-center gap-0.5 px-0.5">
              <span className="font-bold">{o.code}</span>
              <span className="text-[0.75rem] leading-tight">{o.label}</span>
            </span>
          ))}
        </span>
      </div>
      {item.rows.map((row) => {
        const error = errorText(row.key);
        const errId = error ? `${fieldId(row.key)}-error` : undefined;
        return (
          <fieldset
            key={row.key}
            id={fieldId(row.key)}
            className="matrix-row m-0 mb-3 min-w-0 rounded-xl border border-line bg-white p-3 data-invalid:border-l-4 data-invalid:border-l-error sm:mb-0 sm:rounded-none sm:border-0 sm:border-b sm:p-1.5 sm:nth-of-type-[2n]:bg-surface sm:data-invalid:border-l-4"
            data-invalid={error ? 'true' : undefined}
          >
            <legend className="matrix-stmt mb-2 block w-full p-0 font-bold sm:float-left sm:mb-0 sm:w-1/2 sm:pt-2.5 sm:pr-3 sm:pl-2 sm:font-normal">
              {row.label}
            </legend>
            <div
              className={`matrix-options flex flex-col gap-2 sm:ml-[50%] sm:grid sm:gap-0 ${cols}`}
              style={{ '--cols': item.scale.length } as React.CSSProperties}
            >
              {item.scale.map((o) => (
                <label
                  key={o.code}
                  className="matrix-opt flex min-h-11 min-w-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2.5 has-checked:border-brand has-checked:bg-brand-tint has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-brand sm:justify-center sm:border-0 sm:p-0 sm:has-checked:ring-2"
                >
                  <input
                    type="radio"
                    name={row.key}
                    value={o.code}
                    checked={answers[row.key] === o.code}
                    onChange={() => onAnswer(row.key, o.code)}
                    aria-describedby={errId}
                    className="m-0 size-5 shrink-0 accent-brand"
                  />
                  <span className="matrix-num min-w-[1ch] font-bold sm:hidden" aria-hidden="true">
                    {o.code}
                  </span>
                  <span className="matrix-lbl sm:sr-only">{o.label}</span>
                </label>
              ))}
            </div>
            <ErrorText id={errId} message={error} className="clear-both pt-2 sm:px-2" />
          </fieldset>
        );
      })}
    </section>
  );
}
