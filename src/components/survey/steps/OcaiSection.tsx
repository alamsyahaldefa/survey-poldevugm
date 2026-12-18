'use client';
// Bagian IV, OCAI V5 (steps 7–12 + intro, R-09): every statement rated 1–10 twice (Kondisi
// Eksisting, Ekspektasi) with sliders. Loaded with a dynamic import only when the respondent
// reaches Bagian III/IV, so it stays out of the initial survey bundle (PRD §8).
// All text comes from kuesioner_v5.json / ui_strings.json. Culture type names never appear,
// and the respondent never sees scores or a profile.
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import {
  content,
  OCAI_COLUMNS,
  ocaiAspects,
  ocaiColumnLabels,
  ocaiColumnText,
  ocaiKey,
  ocaiScale,
  type OcaiColumn,
  type Step,
} from '@/lib/instrument';
import { format, t } from '@/lib/instrument/ui';
import type { Answers } from '@/lib/survey/machine';
import {
  aspectFilled,
  isRatingGesture,
  isRated,
  sliderKey,
  TAP_SLOP,
  totalFilled,
  valueAt,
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
  return (
    <div className="ocai-guide [&>p]:mt-0 [&>p]:mb-4 [&>p]:max-w-[68ch]">
      <p>{content.ocaiPurpose}</p>
      <ol className="ocai-rules mt-0 mb-5 grid gap-2 pl-6 marker:font-bold marker:text-brand">
        {content.ocaiIntro.map((line) => (
          <li key={line} className="pl-1">
            {line}
          </li>
        ))}
      </ol>
      <ColumnLegend />
      <p className="ocai-scale-ends text-sm text-muted">
        {ocaiScale.minLabel} — {ocaiScale.maxLabel}
      </p>
      <p className={ui.notice}>{content.ocaiHelp}</p>
    </div>
  );
}

/** The two columns explained: label, note and guiding question (text, not colour alone). */
function ColumnLegend() {
  return (
    <div className="ocai-legend mb-4 grid gap-3 sm:grid-cols-2">
      {OCAI_COLUMNS.map((col) => (
        <div key={col} className="ocai-legend-item" data-col={col}>
          <p className="m-0 font-bold text-ink">
            {ocaiColumnText[col].label}{' '}
            <span className="font-normal text-muted">{ocaiColumnText[col].note}</span>
          </p>
          <p className="m-0 mt-1 text-sm">{ocaiColumnText[col].question}</p>
        </div>
      ))}
    </div>
  );
}

function OcaiAspectStep({ step, answers, errorText, onAnswer }: OcaiSectionProps) {
  const aspect = ocaiAspects[step.aspect! - 1];
  const [guideOpen, setGuideOpen] = useState(false);
  const guideId = useId();
  const titleId = `ocai-${aspect.number}-title`;
  const filled = aspectFilled(answers, aspect.number);
  const total = totalFilled(answers);

  return (
    <section className="ocai" aria-labelledby={titleId}>
      <div className="ocai-head mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={titleId} className="m-0 text-xl leading-snug font-bold text-ink">
          {aspect.number}. {aspect.title}
        </h3>
        <p className="ocai-count m-0 text-sm font-bold text-brand-dark" aria-live="polite">
          {format(t.ocai.aspectCount, { filled })}
          <span className="sr-only">, </span>
          <span className="ocai-total ml-2 font-normal text-muted">
            {format(t.ocai.totalCount, { filled: total })}
          </span>
        </p>
      </div>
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
      {aspect.number === 1 && <ColumnLegend />}

      {aspect.statements.map((s) => {
        const stmtId = `ocai-${s.code}-stmt`;
        return (
          <div
            key={s.code}
            className="ocai-row border-t border-line py-4 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-start md:gap-5"
            role="group"
            aria-labelledby={stmtId}
          >
            <p id={stmtId} className="ocai-stmt mt-0 mb-3 md:mb-0">
              <span className="ocai-code mr-1 font-bold text-brand-dark">{s.code}</span> {s.text}
            </p>
            <div className="ocai-cells grid gap-3">
              {OCAI_COLUMNS.map((col) => {
                const key = ocaiKey(aspect.number, s.letter, col);
                return (
                  <OcaiSlider
                    key={col}
                    id={fieldId(key)}
                    code={s.code}
                    column={col}
                    value={answers[key]}
                    error={errorText(key)}
                    onChange={(v) => onAnswer(key, v)}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}

// Last page scroll, so a tap that lands while the page is still moving (momentum scroll) is
// not taken as a rating.
let lastScrollAt = 0;
const SCROLL_QUIET_MS = 150;
function useScrollClock() {
  useEffect(() => {
    const onScroll = () => {
      lastScrollAt = performance.now();
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
}

/**
 * One 1–10 slider. A native <input type=range> gives the keyboard and screen-reader model;
 * pointer input goes through a transparent layer on top so that:
 * - a page scroll (vertical move, wheel, momentum) never changes the value,
 * - a tap or a horizontal drag sets the value,
 * - an unrated slider stays unrated ("—", aria-valuetext "Belum dinilai") until then.
 */
function OcaiSlider({
  id,
  code,
  column,
  value,
  error,
  onChange,
}: {
  id: string;
  code: string;
  column: OcaiColumn;
  value: unknown;
  error?: string;
  onChange: (v: number) => void;
}) {
  useScrollClock();
  const inputRef = useRef<HTMLInputElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    touch: boolean;
    state: 'pending' | 'drag' | 'cancel';
  } | null>(null);

  const rated = isRated(value);
  const errId = error ? `${id}-error` : undefined;
  const label = ocaiColumnLabels[column];

  function capture(pointerId: number) {
    try {
      layerRef.current?.setPointerCapture(pointerId);
    } catch {
      // Pointer no longer active (e.g. already released): dragging just stops at the edge.
    }
  }

  function setFrom(clientX: number) {
    const r = layerRef.current!.getBoundingClientRect();
    const v = valueAt(clientX, r.left, r.width);
    if (v !== value) onChange(v);
  }

  function down(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    inputRef.current?.focus({ preventScroll: true });
    const touch = e.pointerType !== 'mouse';
    if (touch && performance.now() - lastScrollAt < SCROLL_QUIET_MS) {
      gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, state: 'cancel' };
      return;
    }
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, state: 'pending' };
    if (!touch) {
      // Mouse: no scroll gesture to tell apart; set at once and allow dragging.
      gesture.current.state = 'drag';
      capture(e.pointerId);
      setFrom(e.clientX);
    }
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.state === 'cancel') return;
    if (g.state === 'drag') return setFrom(e.clientX);
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) return;
    if (isRatingGesture(dx, dy)) {
      g.state = 'drag';
      capture(e.pointerId);
      setFrom(e.clientX);
    } else {
      g.state = 'cancel'; // vertical: the page scrolls (touch-action: pan-y)
    }
  }

  function up(e: React.PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.id !== e.pointerId) return;
    if (g.state === 'pending' && performance.now() - lastScrollAt >= SCROLL_QUIET_MS) {
      setFrom(e.clientX); // a tap
    }
  }

  function cancel() {
    gesture.current = null; // the browser took the gesture over (scroll)
  }

  function keyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const v = sliderKey(value, e.key);
    if (v === undefined) return;
    e.preventDefault();
    if (v !== value) onChange(v);
  }

  return (
    <div
      className="ocai-slider group"
      data-col={column}
      data-empty={rated ? undefined : 'true'}
      data-invalid={error ? 'true' : undefined}
    >
      <div className="ocai-slider-head flex items-center justify-between gap-3">
        <label htmlFor={id} className="ocai-slider-label text-sm font-bold text-ink">
          <span className="sr-only">{code}, </span>
          {label}
        </label>
        <span className="ocai-slider-value" aria-hidden="true">
          {rated ? value : '—'}
        </span>
      </div>
      <div
        className="ocai-slider-track relative"
        style={
          {
            '--pct': rated
              ? `${((value - ocaiScale.min) / (ocaiScale.max - ocaiScale.min)) * 100}%`
              : '0%',
          } as CSSProperties
        }
      >
        <input
          ref={inputRef}
          id={id}
          type="range"
          min={ocaiScale.min}
          max={ocaiScale.max}
          step={1}
          value={rated ? value : ocaiScale.min}
          aria-valuetext={rated ? format(t.ocai.valueText, { value }) : t.ocai.unrated}
          aria-invalid={error ? true : undefined}
          aria-describedby={errId}
          onKeyDown={keyDown}
          // Screen-reader increment/decrement (swipe up/down) arrives as a change event.
          onChange={(e) => {
            const v = Number(e.target.value);
            if (isRated(v) && v !== value) onChange(v);
          }}
        />
        <div
          ref={layerRef}
          className="ocai-slider-layer"
          aria-hidden="true"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
        />
      </div>
      <div className="ocai-slider-ends flex justify-between text-xs text-muted" aria-hidden="true">
        <span>{ocaiScale.minLabel}</span>
        <span>{ocaiScale.maxLabel}</span>
      </div>
      <ErrorText id={errId} message={error} className="mt-1 text-sm" />
    </div>
  );
}
