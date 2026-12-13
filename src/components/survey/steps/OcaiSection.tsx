'use client';
// Bagian IV (steps 7–12 + intro, R-09). Loaded with a dynamic import only when the respondent
// reaches Bagian III/IV, so it stays out of the initial survey bundle (PRD §8, 250 KB budget).
// All text comes from kuesioner_v4.json / ui_strings.json. Culture type names never appear.
import { useId, useState } from 'react';
import {
  content,
  OCAI_COLUMNS,
  ocaiAspects,
  ocaiColumnLabels,
  ocaiKey,
  type OcaiColumn,
  type Step,
} from '@/lib/instrument';
import { format, t } from '@/lib/instrument/ui';
import type { Answers } from '@/lib/survey/machine';
import {
  columnTotal,
  ocaiSumKey,
  parseOcaiInput,
  stepOcaiValue,
  totalStatus,
} from '@/lib/survey/ocai';
import { fieldId } from '../ChoiceGroup';
import { ErrorText } from '../ErrorText';

export interface OcaiSectionProps {
  step: Step;
  answers: Answers;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: unknown) => void;
  onUnset: (key: string) => void;
}

export default function OcaiSection(props: OcaiSectionProps) {
  return (
    <div data-section="ocai" data-step-kind={props.step.kind}>
      {props.step.kind === 'ocaiIntro' ? <OcaiGuide /> : <OcaiAspectStep {...props} />}
    </div>
  );
}

/** Opening screen of Bagian IV; also reopened from aspects 2–6 via "Lihat petunjuk". */
function OcaiGuide() {
  const ex = content.ocaiExample;
  return (
    <div className="ocai-guide">
      <p>{content.ocaiPurpose}</p>
      <ol className="ocai-rules">
        {content.ocaiIntro.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <table className="ocai-example">
        <caption>{ex.heading}</caption>
        <thead>
          <tr>
            {ex.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ex.rows.map(([code, text, cur, pref]) => (
            <tr key={code}>
              <th scope="row">{code}</th>
              <td>{text}</td>
              <td className="num">{cur}</td>
              <td className="num">{pref}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              {t.ocaiTotal.label}
            </th>
            <td className="num">{ex.total[0]}</td>
            <td className="num">{ex.total[1]}</td>
          </tr>
        </tfoot>
      </table>
      <p>{ex.explanation}</p>
      <p className="notice">{content.ocaiHelp}</p>
    </div>
  );
}

function OcaiAspectStep({ step, answers, errorText, onAnswer, onUnset }: OcaiSectionProps) {
  const aspect = ocaiAspects[step.aspect! - 1];
  const [guideOpen, setGuideOpen] = useState(false);
  const guideId = useId();
  const titleId = `ocai-${aspect.number}-title`;

  function change(key: string, raw: string) {
    const v = parseOcaiInput(raw);
    if (v === undefined) onUnset(key);
    else onAnswer(key, v);
  }

  // Text box (not type="number"): the mouse wheel never changes a value, and "e", "+", ","
  // stay visible as typed so the schema rejects them. Arrow keys still step by 1.
  function keyDown(key: string, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const v = stepOcaiValue(answers[key], e.key === 'ArrowUp' ? 1 : -1);
    if (v !== undefined) onAnswer(key, v);
  }

  return (
    <section className="ocai" aria-labelledby={titleId}>
      <h3 id={titleId}>
        {aspect.number}. {aspect.title}
      </h3>
      <p className="item-desc">{content.ocaiPageInstruction}</p>
      {aspect.number > 1 && (
        <div className="ocai-guide-toggle">
          <button
            type="button"
            className="link-button"
            aria-expanded={guideOpen}
            aria-controls={guideId}
            onClick={() => setGuideOpen((o) => !o)}
          >
            {guideOpen ? t.nav.hideGuide : t.nav.showGuide}
          </button>
          <div id={guideId} hidden={!guideOpen}>
            {guideOpen && <OcaiGuide />}
          </div>
        </div>
      )}

      <div className="ocai-head" aria-hidden="true">
        <span />
        <span>{ocaiColumnLabels.CUR}</span>
        <span>{ocaiColumnLabels.PREF}</span>
      </div>
      {aspect.statements.map((s) => {
        const stmtId = `ocai-${s.code}-stmt`;
        return (
          <div key={s.code} className="ocai-row" role="group" aria-labelledby={stmtId}>
            <p id={stmtId} className="ocai-stmt">
              <span className="ocai-code">{s.code}</span> {s.text}
            </p>
            <div className="ocai-cells">
              {OCAI_COLUMNS.map((col) => {
                const key = ocaiKey(aspect.number, s.letter, col);
                const id = fieldId(key);
                const cellError = errorText(key);
                const invalid = Boolean(cellError || errorText(ocaiSumKey(aspect.number, col)));
                const errId = cellError ? `${id}-error` : undefined;
                const v = answers[key];
                return (
                  <div key={col} className="ocai-cell" data-invalid={invalid ? 'true' : undefined}>
                    <label htmlFor={id}>
                      <span className="ocai-cell-code">{s.code} </span>
                      <span className="ocai-cell-col">{ocaiColumnLabels[col]}</span>
                    </label>
                    <input
                      id={id}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={3}
                      value={v === undefined || v === null ? '' : String(v)}
                      onChange={(e) => change(key, e.target.value)}
                      onKeyDown={(e) => keyDown(key, e)}
                      aria-describedby={errId}
                    />
                    <ErrorText id={errId} message={cellError} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <OcaiTotals aspect={aspect.number} answers={answers} errorText={errorText} />
    </section>
  );
}

const ICONS = { ok: '✓', under: '↑', over: '↓' } as const;

/** Running totals, sticky at the bottom of the screen; text + icon, never colour alone. */
function OcaiTotals({
  aspect,
  answers,
  errorText,
}: {
  aspect: number;
  answers: Answers;
  errorText: (key: string) => string | undefined;
}) {
  return (
    <div className="ocai-totals" aria-live="polite">
      {OCAI_COLUMNS.map((col: OcaiColumn) => {
        const { total } = columnTotal(answers, aspect, col);
        const { state, diff } = totalStatus(total);
        const text = format(t.ocaiTotal[state], { total, sisa: diff, lebih: diff });
        const sumKey = ocaiSumKey(aspect, col);
        const sumError = errorText(sumKey);
        return (
          <p key={col} id={fieldId(sumKey)} className="ocai-total" data-state={state}>
            <span className="ocai-total-col">
              {t.ocaiTotal.label} {ocaiColumnLabels[col]}:
            </span>{' '}
            <span className="ocai-total-icon" aria-hidden="true">
              {ICONS[state]}
            </span>{' '}
            <span>{text}</span>
            {sumError && state !== 'ok' && (
              <span className="field-error ocai-total-error"> {sumError}</span>
            )}
          </p>
        );
      })}
    </div>
  );
}
