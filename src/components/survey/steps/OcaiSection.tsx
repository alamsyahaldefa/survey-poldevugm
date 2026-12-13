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
import * as ui from '../ui';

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
    <div className="ocai-guide [&>p]:mt-0 [&>p]:mb-4 [&>p]:max-w-[68ch]">
      <p>{content.ocaiPurpose}</p>
      <ol className="ocai-rules mt-0 mb-6 grid gap-2 pl-6 marker:font-bold marker:text-brand">
        {content.ocaiIntro.map((line) => (
          <li key={line} className="pl-1">
            {line}
          </li>
        ))}
      </ol>
      <table className="ocai-example mb-5 w-full border-collapse overflow-hidden rounded-xl text-[0.8rem] ring-1 ring-line sm:text-[0.95rem] [&_td]:border [&_td]:border-line [&_td]:px-1.5 [&_td]:py-1.5 [&_td]:align-top [&_td]:[overflow-wrap:anywhere] sm:[&_td]:px-3 sm:[&_td]:py-2 [&_th]:border [&_th]:border-line [&_th]:px-1.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:align-top sm:[&_th]:px-3 sm:[&_th]:py-2 [&_thead_th]:bg-brand-tint [&_tfoot>tr>*]:bg-brand-tint [&_tfoot>tr>*]:font-bold">
        <caption className="mb-2 text-left font-bold">{ex.heading}</caption>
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
              <td className="num text-right!">{cur}</td>
              <td className="num text-right!">{pref}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              {t.ocaiTotal.label}
            </th>
            <td className="num text-right!">{ex.total[0]}</td>
            <td className="num text-right!">{ex.total[1]}</td>
          </tr>
        </tfoot>
      </table>
      <p>{ex.explanation}</p>
      <p className={ui.notice}>{content.ocaiHelp}</p>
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
      <h3 id={titleId} className="m-0 mb-2 text-xl leading-snug font-bold text-ink">
        {aspect.number}. {aspect.title}
      </h3>
      <p className={ui.desc}>{content.ocaiPageInstruction}</p>
      {aspect.number > 1 && (
        <div className="ocai-guide-toggle mb-4">
          <button
            type="button"
            className={ui.linkButton}
            aria-expanded={guideOpen}
            aria-controls={guideId}
            onClick={() => setGuideOpen((o) => !o)}
          >
            {guideOpen ? t.nav.hideGuide : t.nav.showGuide}
          </button>
          <div
            id={guideId}
            hidden={!guideOpen}
            className="mt-2 rounded-xl border-l-4 border-line bg-surface p-4"
          >
            {guideOpen && <OcaiGuide />}
          </div>
        </div>
      )}

      <div
        className="ocai-head hidden grid-cols-[1fr_6rem_6rem] gap-3 pb-2 text-center text-sm font-bold text-muted sm:grid"
        aria-hidden="true"
      >
        <span />
        <span>{ocaiColumnLabels.CUR}</span>
        <span>{ocaiColumnLabels.PREF}</span>
      </div>
      {aspect.statements.map((s) => {
        const stmtId = `ocai-${s.code}-stmt`;
        return (
          <div
            key={s.code}
            className="ocai-row mb-3 rounded-xl border border-line p-3.5 sm:mb-0 sm:grid sm:grid-cols-[1fr_12.75rem] sm:items-center sm:gap-3 sm:rounded-none sm:border-0 sm:border-t sm:px-0 sm:py-3"
            role="group"
            aria-labelledby={stmtId}
          >
            <p id={stmtId} className="ocai-stmt mt-0 mb-3 sm:mb-0">
              <span className="ocai-code mr-1 font-bold text-brand-dark">{s.code}</span> {s.text}
            </p>
            <div className="ocai-cells grid grid-cols-2 gap-3">
              {OCAI_COLUMNS.map((col) => {
                const key = ocaiKey(aspect.number, s.letter, col);
                const id = fieldId(key);
                const cellError = errorText(key);
                const invalid = Boolean(cellError || errorText(ocaiSumKey(aspect.number, col)));
                const errId = cellError ? `${id}-error` : undefined;
                const v = answers[key];
                return (
                  <div
                    key={col}
                    className="ocai-cell group"
                    data-invalid={invalid ? 'true' : undefined}
                  >
                    <label htmlFor={id} className="block text-sm">
                      <span className="ocai-cell-code sr-only">{s.code} </span>
                      <span className="ocai-cell-col max-sm:mb-1 max-sm:block max-sm:font-bold sm:sr-only">
                        {ocaiColumnLabels[col]}
                      </span>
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
                      className="min-h-12 w-full rounded-lg border border-brand-light bg-white text-center text-lg text-ink font-sans text-base group-data-invalid:border-2 group-data-invalid:border-error"
                    />
                    <ErrorText id={errId} message={cellError} className="mt-1 text-sm" />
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
    <div
      className="ocai-totals sticky bottom-0 z-10 -mx-5 mt-4 grid gap-1 border-t-2 border-brand bg-white px-5 py-3 shadow-[0_-6px_16px_-8px_rgba(26,36,51,.25)] sm:mx-0 sm:grid-cols-2 sm:gap-4 sm:rounded-b-xl sm:px-4"
      aria-live="polite"
    >
      {OCAI_COLUMNS.map((col: OcaiColumn) => {
        const { total } = columnTotal(answers, aspect, col);
        const { state, diff } = totalStatus(total);
        const text = format(t.ocaiTotal[state], { total, sisa: diff, lebih: diff });
        const sumKey = ocaiSumKey(aspect, col);
        const sumError = errorText(sumKey);
        return (
          <p
            key={col}
            id={fieldId(sumKey)}
            className={`ocai-total m-0 font-bold ${state === 'ok' ? 'text-valid' : 'text-error'}`}
            data-state={state}
          >
            <span className="ocai-total-col text-ink">
              {t.ocaiTotal.label} {ocaiColumnLabels[col]}:
            </span>{' '}
            <span
              className="ocai-total-icon inline-block min-w-[1.2em] text-center"
              aria-hidden="true"
            >
              {ICONS[state]}
            </span>{' '}
            <span>{text}</span>
            {sumError && state !== 'ok' && (
              <span className="field-error ocai-total-error block"> {sumError}</span>
            )}
          </p>
        );
      })}
    </div>
  );
}
