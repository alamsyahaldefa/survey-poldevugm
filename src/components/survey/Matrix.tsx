'use client';
// Scale matrix A1–A6 (R-06). One DOM for both layouts, switched by CSS at 640 px:
// desktop = table-like rows with numbered columns; phone = one card per statement with
// full scale labels stacked vertically. Each statement is a fieldset; the radio's
// accessible name is always the full scale label (the column number is aria-hidden).
import type { MatrixItem } from '@/lib/instrument';
import { fieldId } from './ChoiceGroup';
import { ErrorText } from './ErrorText';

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
    <section className="matrix" aria-labelledby={titleId}>
      <h3 id={titleId}>{item.title}</h3>
      <p id={promptId} className="item-desc">
        {item.prompt}
      </p>
      <p id={keyId} className="scale-key">
        {item.scale.map((o) => `${o.code} = ${o.label}`).join('; ')}
      </p>
      <div
        className="matrix-head"
        aria-hidden="true"
        style={{ '--cols': item.scale.length } as React.CSSProperties}
      >
        {item.scale.map((o) => (
          <span key={o.code}>{o.code}</span>
        ))}
      </div>
      {item.rows.map((row) => {
        const error = errorText(row.key);
        const errId = error ? `${fieldId(row.key)}-error` : undefined;
        return (
          <fieldset
            key={row.key}
            id={fieldId(row.key)}
            className="matrix-row"
            data-invalid={error ? 'true' : undefined}
          >
            <legend className="matrix-stmt">{row.label}</legend>
            <div
              className="matrix-options"
              style={{ '--cols': item.scale.length } as React.CSSProperties}
            >
              {item.scale.map((o) => (
                <label key={o.code} className="matrix-opt">
                  <input
                    type="radio"
                    name={row.key}
                    value={o.code}
                    checked={answers[row.key] === o.code}
                    onChange={() => onAnswer(row.key, o.code)}
                    aria-describedby={errId}
                  />
                  <span className="matrix-num" aria-hidden="true">
                    {o.code}
                  </span>
                  <span className="matrix-lbl">{o.label}</span>
                </label>
              ))}
            </div>
            <ErrorText id={errId} message={error} />
          </fieldset>
        );
      })}
    </section>
  );
}
