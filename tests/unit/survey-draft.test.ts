import { describe, expect, it } from 'vitest';
import { DRAFT_SCHEMA, draftKey, parseDraft } from '@/lib/survey/draft';
import { initialState, reducer, CONSENT_YES } from '@/lib/survey/machine';

const valid = {
  schema: DRAFT_SCHEMA,
  instrumentVersion: 'V4',
  submissionId: '6f1c0a4e-8f0e-4b0e-9a63-1c2d3e4f5a6b',
  consent: 1,
  step: 5,
  answers: { D1: 2, A1_1: 4, OCAI_1A_CUR: 0 },
  pageTimes: { '0': 35, '1': 80 },
  optionOrder: null,
  updatedAt: '2026-12-15T02:12:00.000Z',
};
const raw = (o: object) => JSON.stringify(o);

describe('draft parsing (R-11, arch §5.3)', () => {
  it('uses one key per mode', () => {
    expect(draftKey('OFFICIAL')).toBe('kementrans_survey_v4:OFFICIAL');
    expect(draftKey('PILOT')).toBe('kementrans_survey_v4:PILOT');
  });

  it('accepts a valid draft and keeps 0 answers as 0', () => {
    const r = parseDraft(raw(valid), 'V4', 14);
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(r.draft.answers.OCAI_1A_CUR).toBe(0);
  });

  it('no draft → none', () => {
    expect(parseDraft(null, 'V4', 14)).toEqual({ kind: 'none' });
  });

  it.each([
    ['other instrument version', raw({ ...valid, instrumentVersion: 'V3' })],
    ['other schema', raw({ ...valid, schema: 2 })],
    ['broken JSON', '{'],
    ['step 0', raw({ ...valid, step: 0 })],
    ['step out of range', raw({ ...valid, step: 14 })],
    ['answers not an object', raw({ ...valid, answers: [] })],
    ['missing submissionId', raw({ ...valid, submissionId: 1 })],
    [
      'no consent (R-01: hand-made draft cannot skip step 0)',
      raw({ ...valid, consent: undefined }),
    ],
    ['consent "Tidak"', raw({ ...valid, consent: 2 })],
  ])('%s → stale (discarded)', (_, s) => {
    expect(parseDraft(s, 'V4', 14).kind).toBe('stale');
  });
});

describe('restore and stop', () => {
  it('restore sets step, answers, consent and times', () => {
    const s = reducer(initialState('OFFICIAL', 0), {
      type: 'restore',
      consent: CONSENT_YES,
      step: 5,
      answers: valid.answers,
      pageTimes: valid.pageTimes,
      optionOrder: null,
      now: 1000,
    });
    expect(s.step).toBe(5);
    expect(s.consent).toBe(CONSENT_YES);
    expect(s.answers).toEqual(valid.answers);
    expect(s.pageTimesMs).toEqual({ 0: 35000, 1: 80000 });
    expect(s.runningSince).toBe(1000);
  });

  it('restore without consent "Ya" keeps step 0', () => {
    const s = reducer(initialState('OFFICIAL', 0), {
      type: 'restore',
      consent: 2,
      step: 5,
      answers: valid.answers,
      pageTimes: valid.pageTimes,
      optionOrder: null,
      now: 1000,
    });
    expect(s.step).toBe(0);
    expect(s.consent).toBeNull();
    expect(s.answers).toEqual({});
  });

  it('stop drops all answers (R-11a)', () => {
    let s = reducer(initialState('OFFICIAL', 0), { type: 'answer', key: 'D1', value: 1 });
    s = reducer(s, { type: 'stop', now: 10 });
    expect(s.phase).toBe('STOPPED');
    expect(s.answers).toEqual({});
  });
});
