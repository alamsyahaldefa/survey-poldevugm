'use client';
// Respondent flow (arch §5.2). Step changes never touch the network; the only requests are
// the anonymous consent-decline counter (R-01) and the final POST /api/responses (R-12).
import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import {
  a7Item,
  content,
  demoItems,
  fvItems,
  INSTRUMENT_VERSION,
  matrices,
  multiItems,
  OCAI_COLUMNS,
  ocaiAspects,
  ocaiColumnLabels,
  ocaiKey,
  OTHER_MAX_LENGTH,
  TIME_PAGE_COUNT,
} from '@/lib/instrument';
import { format, t } from '@/lib/instrument/ui';
import { stepSchemas, type ErrorCode, type Mode } from '@/lib/validation';
import {
  CONSENT_NO,
  CONSENT_YES,
  initialState,
  issuesToErrors,
  pageTimesSeconds,
  reducer,
  type SurveyState,
} from '@/lib/survey/machine';
import { ocaiErrors } from '@/lib/survey/ocai';
import { readDone, writeDone } from '@/lib/survey/marker';
import { makeOptionOrder } from '@/lib/survey/optionOrder';
import { FvStep } from './steps/FvStep';
import {
  clearDraft,
  DRAFT_DEBOUNCE_MS,
  DRAFT_SCHEMA,
  parseDraft,
  readDraftRaw,
  storageAvailable,
  writeDraft,
  type DraftRead,
} from '@/lib/survey/draft';
import * as ui from './ui';
import { Icon } from '@/components/ui/Icon';
import { longWib } from '@/lib/time/wib';
import { ErrorSummary, type ErrorEntry } from './ErrorSummary';
import { ProgressSteps } from './ProgressSteps';
import { StepNav } from './StepNav';
import { DemoStep } from './steps/DemoStep';
import { IntroStep } from './steps/IntroStep';
import { DiagStep } from './steps/DiagStep';
import { ReviewStep, stepLabel, type ReviewRow } from './steps/ReviewStep';
import { StatusPage } from './StatusPage';
import { useOcaiSection, type OcaiStatus } from './ocaiLoader';

/** Labels used in the error summary (V4 titles; matrix rows as "A1 — statement"). */
const itemLabels: Record<string, string> = {
  consent: content.consentHeading,
  ...Object.fromEntries(demoItems.map((i) => [i.key, i.title])),
  D9: 'D9',
  ...Object.fromEntries(
    matrices.flatMap((m) => m.rows.map((r) => [r.key, `${m.key} — ${r.label}`])),
  ),
  [a7Item.key]: a7Item.title,
  ...Object.fromEntries(fvItems.map((i) => [i.key, i.title])),
  FV_NOTE: content.pilot.noteLabel,
  ...Object.fromEntries(multiItems.map((m) => [m.key, m.title])),
  ...Object.fromEntries(multiItems.map((m) => [`${m.key}_OTHER`, `${m.title} — ${t.other.label}`])),
  // OCAI: "1A, Kondisi Eksisting" per slider (no culture type names).
  ...Object.fromEntries(
    ocaiAspects.flatMap((a) =>
      a.statements.flatMap((s) =>
        OCAI_COLUMNS.map((c) => [
          ocaiKey(a.number, s.letter, c),
          `${s.code}, ${ocaiColumnLabels[c]}`,
        ]),
      ),
    ),
  ),
};

const isOcaiKind = (kind: string) => kind === 'ocaiIntro' || kind === 'ocai';

/** Wall clock for step timing; only called from event handlers. */
const clock = () => Date.now();

type SendState = { status: 'idle' | 'sending' } | { status: 'failed'; message: string };

const noSubscribe = () => () => {};

// Draft as found when the page opened (read once per page load, so the snapshot is stable).
const openedDraft = new Map<Mode, DraftRead>();
function draftAtOpen(mode: Mode, stepCount: number): DraftRead {
  let d = openedDraft.get(mode);
  if (!d) {
    d = parseDraft(readDraftRaw(mode), INSTRUMENT_VERSION, stepCount);
    openedDraft.set(mode, d);
  }
  return d;
}
const NO_DRAFT: DraftRead = { kind: 'none' };

function errorMessage(code: ErrorCode): string {
  return format(t.errors[code], { max: OTHER_MAX_LENGTH });
}

/** First step showing A8–A10 (the order is fixed from then on, R-08). */
const firstMultiStep = (steps: SurveyState['steps']) =>
  steps.findIndex((st) => st.items?.some((k) => multiItems.some((m) => m.key === k)));

export function SurveyApp({
  mode,
  randomizeA8A10 = false,
}: {
  mode: Mode;
  /** SurveySettings.randomizeA8A10, read on the server per request. */
  randomizeA8A10?: boolean;
}) {
  const [state, dispatch] = useReducer(reducer, mode, (m) => initialState(m, null));
  const [busy, setBusy] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Step/phase last shown; focus moves only when it changes (idempotent under StrictMode,
  // so the first Tab on load still reaches the skip link).
  const shownView = useRef<string | null>(null);
  const schemas = useMemo(() => stepSchemas(mode), [mode]);
  const [send, setSend] = useState<SendState>({ status: 'idle' });
  // One id per filled-in survey: retries and double clicks reuse it (idempotent, R-12).
  const submissionId = useRef<string | null>(null);
  const sending = useRef(false);
  const started = useRef(false);
  const honeypot = useRef<HTMLInputElement>(null);
  // R-13: marker from an earlier submission in this browser (null during prerender).
  const alreadyDone = useSyncExternalStore(
    noSubscribe,
    () => readDone(mode),
    () => null,
  );
  const found = useSyncExternalStore(
    noSubscribe,
    () => draftAtOpen(mode, state.steps.length),
    () => NO_DRAFT,
  );
  const canStore = useSyncExternalStore(noSubscribe, storageAvailable, () => true);
  // Resume dialog answered (or nothing to resume).
  const [resolved, setResolved] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const pendingResume = found.kind === 'ok' && !resolved;
  // true once hydrated: the streamed form is visible before it is interactive.
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

  // Active time only: start on mount in the browser (not at prerender), pause while hidden (R-14).
  useEffect(() => {
    dispatch({ type: 'resume', now: clock() });
    const onVisibility = () =>
      dispatch({ type: document.hidden ? 'pause' : 'resume', now: clock() });
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Other instrument version: discard the draft; the notice explains why (arch §5.3).
  useEffect(() => {
    if (found.kind === 'stale') clearDraft(mode);
  }, [found.kind, mode]);

  // Autosave (R-11): debounced, from step 1 on, never while the resume dialog is open.
  const latest = useRef(state);
  latest.current = state;
  // Set on submit success and on "Berhenti": a debounced save or pagehide flush that runs
  // before React commits DONE/STOPPED must not write the draft back after clearDraft.
  const draftClosed = useRef(false);
  const saveDraft = useRef(() => {});
  saveDraft.current = () => {
    const s = latest.current;
    if (draftClosed.current) return;
    if (pendingResume || s.phase !== 'FILLING' || s.step < 1 || s.consent !== CONSENT_YES) return;
    submissionId.current ??= crypto.randomUUID();
    writeDraft(mode, {
      schema: DRAFT_SCHEMA,
      instrumentVersion: INSTRUMENT_VERSION,
      submissionId: submissionId.current,
      consent: CONSENT_YES,
      step: s.step,
      answers: s.answers,
      pageTimes: pageTimesSeconds(s, clock(), TIME_PAGE_COUNT),
      optionOrder: s.optionOrder,
      updatedAt: new Date().toISOString(),
    });
  };
  useEffect(() => {
    const id = window.setTimeout(() => saveDraft.current(), DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [state.answers, state.step, state.optionOrder]);
  // Closing or hiding the tab flushes the pending write.
  useEffect(() => {
    const flush = () => saveDraft.current();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, []);

  function resume() {
    if (found.kind !== 'ok') return;
    const d = found.draft;
    submissionId.current = d.submissionId;
    dispatch({
      type: 'restore',
      consent: d.consent,
      step: d.step,
      answers: d.answers,
      pageTimes: d.pageTimes,
      optionOrder: d.optionOrder,
      now: clock(),
    });
    if ((state.steps[d.step]?.section ?? 0) >= 2) ocai.ensure();
    // Draft from before randomisation was saved, but A8–A10 already reachable via Kembali.
    if (!d.optionOrder) ensureOptionOrder(d.step);
    setResolved(true);
  }

  function restart() {
    clearDraft(mode);
    setResolved(true);
  }

  function stop() {
    draftClosed.current = true;
    clearDraft(mode);
    submissionId.current = null;
    setConfirmStop(false);
    dispatch({ type: 'stop', now: clock() });
  }

  // Bagian IV chunk: prefetched from Bagian III so entering it normally needs no network.
  const current = state.steps[state.step];
  const ocai = useOcaiSection();

  /** Shuffle once, the first time A8–A10 can be shown; saved in the draft from then on. */
  function ensureOptionOrder(step: number) {
    if (!randomizeA8A10 || state.optionOrder) return;
    const first = firstMultiStep(state.steps);
    if (first !== -1 && step >= first) dispatch({ type: 'optionOrder', order: makeOptionOrder() });
  }

  function goTo(step: number) {
    ensureOptionOrder(step);
    dispatch({ type: 'goto', step, now: clock() });
    if ((state.steps[step]?.section ?? 0) >= 2) ocai.ensure();
  }

  // New step: move focus to its heading so screen readers start at the top.
  useEffect(() => {
    const view = `${state.step}:${state.phase}:${resolved}`;
    const prev = shownView.current;
    shownView.current = view;
    if (prev === null || prev === view) return;
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [state.step, state.phase, resolved]);

  // Failed "Lanjutkan": focus the first invalid item in DOM order (R-04).
  useEffect(() => {
    if (focusTick === 0) return;
    const target = document.querySelector<HTMLElement>(
      '[data-invalid] input, [data-invalid] textarea',
    );
    target?.focus();
    target?.closest('fieldset, .other-box, .ocai-row')?.scrollIntoView({ block: 'center' });
  }, [focusTick]);

  const ocaiBlocked = isOcaiKind(current.kind) && ocai.status !== 'ready';

  async function next() {
    if (ocaiBlocked) return;
    if (current.kind === 'review') return submit();
    if (current.kind === 'intro') {
      if (state.consent === null) return fail({ consent: 'required' });
      if (state.consent === CONSENT_NO) return decline();
    }
    const result = schemas[state.step].safeParse(state.answers);
    if (current.kind === 'intro' && result.success) countStart();
    if (!result.success) {
      const errors =
        current.kind === 'ocai'
          ? ocaiErrors(result.error.issues, state.answers)
          : issuesToErrors(result.error.issues);
      // Without D8 there is no D9 list to point at; the D8 error covers it.
      if (errors.D8) delete errors.D9;
      return fail(errors);
    }
    goTo(state.step + 1);
  }

  function fail(errors: Record<string, ErrorCode>) {
    dispatch({ type: 'errors', errors });
    setFocusTick((n) => n + 1);
  }

  /** Send everything once (R-12). Incomplete steps send the respondent back there first. */
  async function submit() {
    if (sending.current) return;
    const bad = state.steps.findIndex((_, i) => !schemas[i].safeParse(state.answers).success);
    if (bad !== -1) {
      const result = schemas[bad].safeParse(state.answers);
      const issues = result.success ? [] : result.error.issues;
      goTo(bad);
      return fail(
        state.steps[bad].kind === 'ocai'
          ? ocaiErrors(issues, state.answers)
          : issuesToErrors(issues),
      );
    }
    sending.current = true;
    setSend({ status: 'sending' });
    submissionId.current ??= crypto.randomUUID();
    const body = {
      submissionId: submissionId.current,
      mode,
      instrumentVersion: INSTRUMENT_VERSION,
      answers: state.answers,
      pageTimes: pageTimesSeconds(state, clock(), TIME_PAGE_COUNT),
      optionOrder: state.optionOrder,
      website: honeypot.current?.value ?? '',
    };
    let message: string;
    try {
      const res = await fetch('/api/responses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 200 || res.status === 201) {
        writeDone(mode, new Date());
        draftClosed.current = true;
        clearDraft(mode);
        dispatch({ type: 'done', now: clock() });
        sending.current = false;
        setSend({ status: 'idle' });
        return;
      }
      // 409 version_mismatch: the questionnaire changed while this tab was open.
      const errorCode =
        res.status === 409
          ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error
          : undefined;
      message =
        errorCode === 'version_mismatch'
          ? t.resume.versionChanged
          : res.status === 409
            ? t.errors.closedOnSubmit
            : res.status === 429
              ? t.errors.rateLimited
              : res.status === 422
                ? t.errors.server
                : t.errors.network;
    } catch {
      message = t.errors.network; // offline / connection lost: answers stay, same id on retry
    }
    sending.current = false;
    setSend({ status: 'failed', message });
  }

  // Anonymous start counter: once per page load, fire-and-forget (the step change never waits
  // for the network). Body = mode only. A resumed draft skips consent, so it is not recounted;
  // a discarded draft or a new device/browser is.
  function countStart() {
    if (started.current) return;
    started.current = true;
    fetch('/api/survey-start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode }),
      keepalive: true,
    }).catch(() => {});
  }

  async function decline() {
    setBusy(true);
    try {
      await fetch('/api/consent-decline', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
    } catch {
      // Best effort: the respondent still leaves; nothing else is stored.
    }
    setBusy(false);
    dispatch({ type: 'decline', now: clock() });
  }

  if (state.phase === 'DONE') {
    return (
      <div className={ui.panel} data-status="done">
        <h2 ref={headingRef} tabIndex={-1} className={ui.panelTitle}>
          {t.done.title}
        </h2>
        <p className="m-0 text-lg">{t.done.body}</p>
      </div>
    );
  }

  if (alreadyDone) return <StatusPage kind="already" />;

  if (state.phase === 'STOPPED') {
    return (
      <div className={ui.panel} data-status="stopped">
        <h2 ref={headingRef} tabIndex={-1} className={ui.panelTitle}>
          {t.stopped.title}
        </h2>
        <p className="m-0 text-lg">{t.stopped.body}</p>
      </div>
    );
  }

  if (pendingResume) {
    const d = found.draft;
    const saved = d.updatedAt ? new Date(d.updatedAt) : null;
    const where = content.sections[state.steps[d.step]?.section ?? 0];
    return (
      <section
        className={`${ui.panel} grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center lg:gap-12`}
        aria-labelledby="resume-title"
        aria-describedby="resume-body"
        data-ready={hydrated || undefined}
      >
        <div className="min-w-0">
          <h2 id="resume-title" ref={headingRef} tabIndex={-1} className={ui.panelTitle}>
            {t.resume.title}
          </h2>
          <div id="resume-body" className="max-w-[68ch] text-lg [&>p]:mt-0 [&>p]:mb-2">
            {saved && !Number.isNaN(saved.getTime()) && (
              <p>{format(t.resume.body, { date: longWib(saved) })}</p>
            )}
            <p>{format(t.resume.where, { section: where })}</p>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-line max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-12">
          <button type="button" className={`${ui.btnPrimary} w-full`} onClick={resume}>
            {t.resume.continue}
            <Icon name="arrow-right" />
          </button>
          <button type="button" className={`${ui.btnSecondary} w-full`} onClick={restart}>
            {t.resume.restart}
          </button>
          <p className="m-0 text-sm text-muted">{t.resume.restartNote}</p>
        </div>
        <div className="border-t border-line pt-6 lg:col-span-2">
          <h3 className="m-0 mb-1 text-base font-bold text-ink">{t.resume.progressTitle}</h3>
          <p className="m-0 mb-4 text-sm text-muted">
            {format(t.progress.stepOf, { n: d.step + 1, total: state.steps.length })}
          </p>
          <ol className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
            {t.progress.parts.map((part, i) => {
              const cur = state.steps[d.step]?.section ?? 0;
              const st = i < cur ? 'done' : i === cur ? 'current' : 'todo';
              return (
                <li
                  key={part}
                  className={`rounded-xl border p-3 ${
                    st === 'current' ? 'border-brand bg-brand-tint' : 'border-line bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold text-ink">
                    <span
                      aria-hidden="true"
                      className={`grid size-7 shrink-0 place-items-center rounded-full text-sm ${
                        st === 'todo' ? 'border border-line text-muted' : 'bg-brand text-white'
                      }`}
                    >
                      {st === 'done' ? <Icon name="check" className="size-4" /> : i + 1}
                    </span>
                    {part.replace(/^\d+\.\s*/, '')}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{t.resume.status[st]}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    );
  }

  if (state.phase === 'DECLINED') {
    return (
      <div className={ui.panel}>
        <h2 ref={headingRef} tabIndex={-1} className={ui.panelTitle}>
          {t.declined.title}
        </h2>
        <p className="m-0 text-lg">{t.declined.body}</p>
      </div>
    );
  }

  const errorEntries: ErrorEntry[] = Object.entries(state.errors).map(([key, code]) => ({
    key,
    label: itemLabels[key] ?? key,
    message: errorMessage(code),
  }));
  const errorText = (key: string) =>
    state.errors[key] ? errorMessage(state.errors[key]) : undefined;
  const isReview = current.kind === 'review';
  const reviewRows: ReviewRow[] = isReview
    ? state.steps.flatMap((step, index) => {
        const label = stepLabel(step);
        return label === null
          ? []
          : [
              {
                index,
                section: step.section,
                label,
                complete: schemas[index].safeParse(state.answers).success,
              },
            ];
      })
    : [];

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-10">
      <aside className="lg:sticky lg:top-24">
        <ProgressSteps section={current.section} step={state.step} total={state.steps.length} />
      </aside>
      <div className="min-w-0 max-w-3xl">
        <form
          className={ui.panel}
          noValidate
          data-ready={hydrated || undefined}
          onSubmit={(e) => e.preventDefault()}
        >
          <h2 ref={headingRef} tabIndex={-1} className={ui.panelTitle}>
            {content.sections[current.section]}
          </h2>
          {!canStore && (
            <p className={ui.notice} role="status">
              {t.storage.unavailable}
            </p>
          )}
          {found.kind === 'stale' && state.step === 0 && (
            <p className={ui.notice} role="status">
              {t.resume.versionChanged}
            </p>
          )}
          <ErrorSummary entries={errorEntries} />
          <div className={ui.stepBody}>
            <StepBody
              state={state}
              errorText={errorText}
              onConsent={(v) => dispatch({ type: 'consent', value: v })}
              onAnswer={(key, value) => dispatch({ type: 'answer', key, value })}
              onUnset={(key) => dispatch({ type: 'unset', key })}
              onFieldError={(key, code) => dispatch({ type: 'fieldError', key, code })}
              ocai={ocai}
              review={<ReviewStep rows={reviewRows} onEdit={goTo} />}
            />
          </div>
          {/* Honeypot (arch §10): invisible to people and assistive tech; bots fill it. */}
          <div className="hp absolute -left-[10000px] size-px overflow-hidden" aria-hidden="true">
            <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          {isReview && send.status === 'failed' && (
            <div className={`${ui.notice} border-error`} role="alert">
              <p className="mt-0 mb-3">{send.message}</p>
              <button type="button" className={ui.btnPrimary} onClick={submit}>
                {t.nav.retry}
              </button>
            </div>
          )}
        </form>
        <StepNav
          onBack={state.step > 0 ? () => goTo(state.step - 1) : undefined}
          onNext={next}
          nextLabel={
            isReview ? (send.status === 'sending' ? t.nav.submitting : t.nav.submit) : undefined
          }
          busy={busy || send.status === 'sending'}
          nextDisabled={ocaiBlocked}
        />
        <StopControl
          open={confirmStop}
          onOpen={() => setConfirmStop(true)}
          onCancel={() => setConfirmStop(false)}
          onConfirm={stop}
        />
      </div>
    </div>
  );
}

function StepBody({
  state,
  errorText,
  onConsent,
  onAnswer,
  onUnset,
  onFieldError,
  ocai,
  review,
}: {
  state: SurveyState;
  errorText: (key: string) => string | undefined;
  onConsent: (v: number) => void;
  onAnswer: (key: string, value: unknown) => void;
  onUnset: (key: string) => void;
  onFieldError: (key: string, code: ErrorCode) => void;
  ocai: ReturnType<typeof useOcaiSection>;
  review: React.ReactNode;
}) {
  const step = state.steps[state.step];
  switch (step.kind) {
    case 'intro':
      return (
        <IntroStep consent={state.consent} error={errorText('consent')} onConsent={onConsent} />
      );
    case 'demo':
      return <DemoStep answers={state.answers} errorText={errorText} onAnswer={onAnswer} />;
    case 'diag':
      return (
        <DiagStep
          step={step}
          answers={state.answers}
          errorText={errorText}
          onAnswer={onAnswer}
          onUnset={onUnset}
          onFieldError={onFieldError}
          optionOrder={state.optionOrder}
        />
      );
    case 'ocaiIntro':
    case 'ocai':
      if (ocai.status === 'ready' && ocai.Section) {
        return (
          <ocai.Section
            step={step}
            answers={state.answers}
            errorText={errorText}
            onAnswer={onAnswer}
            onUnset={onUnset}
          />
        );
      }
      return <LazyStatus status={ocai.status} onRetry={ocai.retry} />;
    case 'review':
      return review;
    case 'fv':
      return <FvStep answers={state.answers} errorText={errorText} onAnswer={onAnswer} />;
    default:
      return null;
  }
}

/** R-11a: "Berhenti dan hapus jawaban saya" on every step, with an inline confirmation. */
function StopControl({
  open,
  onOpen,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  onOpen: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open]);
  if (!open) {
    return (
      <div className="stop-link mt-8 flex justify-center border-t border-line pt-6">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 font-sans text-base text-error transition-colors hover:border-error hover:bg-[#fdf3f2] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-error"
        >
          <Icon name="trash" className="size-5" />
          {t.nav.stopAndDelete}
        </button>
      </div>
    );
  }
  return (
    <section
      className="card mt-6 rounded-2xl border-l-4 border-error bg-white p-5 ring-1 ring-line sm:p-7"
      role="alertdialog"
      aria-labelledby="stop-title"
      aria-describedby="stop-body"
    >
      <h3
        id="stop-title"
        ref={titleRef}
        tabIndex={-1}
        className="m-0 text-xl font-bold outline-none"
      >
        {t.stopConfirm.title}
      </h3>
      <p id="stop-body" className="mt-2 mb-5">
        {t.stopConfirm.body}
      </p>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" className={ui.btnSecondary} onClick={onCancel}>
          {t.stopConfirm.cancel}
        </button>
        <button
          type="button"
          className={`${ui.btnPrimary} bg-error enabled:hover:bg-[#8a271f]`}
          onClick={onConfirm}
        >
          {t.stopConfirm.confirm}
        </button>
      </div>
    </section>
  );
}

function LazyStatus({ status, onRetry }: { status: OcaiStatus; onRetry: () => void }) {
  if (status === 'error') {
    return (
      <div className={`${ui.notice} border-error`} role="alert">
        <p className="mt-0 mb-3">{t.lazy.error}</p>
        <button type="button" className={ui.btnPrimary} onClick={onRetry}>
          {t.nav.retry}
        </button>
      </div>
    );
  }
  return (
    <p role="status" className="item-desc m-0 text-muted">
      {t.lazy.loading}
    </p>
  );
}
