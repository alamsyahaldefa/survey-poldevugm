import { describe, expect, it } from 'vitest';
import { buildResponseList, parseListFilter, type SourceRow } from '@/lib/responses/list';
import { exclusionMessage, exclusionSchema } from '@/lib/validation/exclusion';
import { validAnswers } from './fixtures';

const t0 = Date.parse('2027-01-05T00:00:00Z');
let n = 0;
function row(over: Partial<SourceRow> & { min?: number } = {}): SourceRow {
  const { min = n * 60, ...rest } = over;
  n++;
  const varied = { ...validAnswers(), A1_1: 1, A2_1: 1, A3_1: 1 }; // only 3 straight matrices
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    mode: 'OFFICIAL',
    instrumentVersion: 'V5',
    submittedAt: new Date(t0 + min * 60_000),
    durationSec: 900,
    excluded: false,
    excludedReason: null,
    dupFingerprint: `fp${n}`,
    answers: varied,
    ...rest,
  };
}

describe('parseListFilter', () => {
  it('defaults and junk', () => {
    expect(parseListFilter({})).toEqual({ mode: 'ALL', version: 'V5', show: 'all', page: 1 });
    expect(parseListFilter({ mode: 'PILOT', version: 'V5', show: 'SPEED', page: '3' })).toEqual({
      mode: 'PILOT',
      version: 'V5',
      show: 'SPEED',
      page: 3,
    });
    expect(parseListFilter({ mode: 'x', show: 'ip', page: '-2' })).toEqual({
      mode: 'ALL',
      version: 'V5',
      show: 'all',
      page: 1,
    });
  });
});

describe('buildResponseList (R-24)', () => {
  const a = row({ dupFingerprint: 'same', min: 0 });
  const b = row({ dupFingerprint: 'same', min: 60 }); // same device + same D1–D9 → DUP pair
  const speedy = row({ durationSec: 299 });
  const straight = row({ answers: validAnswers() }); // all matrix rows = 3 → STRAIGHT
  const excluded = row({ excluded: true, excludedReason: 'Uji coba internal' });
  const pilot = row({ mode: 'PILOT' });
  const src = [a, b, speedy, straight, excluded, pilot];
  const list = (f = {}) =>
    buildResponseList(src, { mode: 'ALL', version: 'V5', show: 'all', page: 1, ...f }, 300, 2);

  it('flags are computed when read', () => {
    const all = buildResponseList(src, { mode: 'ALL', version: 'V5', show: 'all', page: 1 }, 300, 100).rows;
    const flags = Object.fromEntries(all.map((r) => [r.id, r.flags]));
    expect(flags[a.id]).toEqual(['DUP']);
    expect(flags[b.id]).toEqual(['DUP']);
    expect(flags[speedy.id]).toEqual(['SPEED']);
    expect(flags[straight.id]).toEqual(['STRAIGHT']);
    expect(flags[pilot.id]).toEqual([]);
    // Threshold from settings: raising it flags more.
    const strict = buildResponseList(src, { mode: 'ALL', version: 'V5', show: 'SPEED', page: 1 }, 901, 100);
    expect(strict.total).toBe(6);
  });

  it('rows expose no fingerprint, answers, IP or user agent', () => {
    for (const r of list().rows) {
      expect(Object.keys(r).sort()).toEqual(
        ['durationSec', 'excluded', 'excludedReason', 'flags', 'id', 'mode', 'submittedAt'].sort(),
      );
    }
  });

  it('newest first, paginated, page clamped', () => {
    const p1 = list();
    expect(p1).toMatchObject({ total: 6, page: 1, pages: 3 });
    expect(p1.rows.map((r) => r.id)).toEqual([pilot.id, excluded.id]);
    expect(list({ page: 99 }).page).toBe(3);
  });

  it('filters by mode and show; counts per mode', () => {
    expect(list({ mode: 'PILOT' }).total).toBe(1);
    expect(list({ show: 'excluded' }).rows.map((r) => r.excludedReason)).toEqual([
      'Uji coba internal',
    ]);
    expect(list({ show: 'flagged' }).total).toBe(4);
    expect(list({ show: 'DUP' }).total).toBe(2);
    expect(list({ mode: 'OFFICIAL' }).counts).toEqual({
      all: 5,
      flagged: 4,
      excluded: 1,
      DUP: 2,
      SPEED: 1,
      STRAIGHT: 1,
    });
  });
});

describe('exclusionSchema: reason required to exclude and to undo', () => {
  it('accepts a trimmed reason in both directions', () => {
    expect(exclusionSchema.parse({ excluded: true, reason: '  Pengisian  uji  ' })).toEqual({
      excluded: true,
      reason: 'Pengisian uji',
    });
    expect(exclusionSchema.safeParse({ excluded: false, reason: 'Salah tandai' }).success).toBe(
      true,
    );
  });

  it('rejects missing, blank, short and too long reasons; strict body', () => {
    const msg = (v: unknown) => {
      const r = exclusionSchema.safeParse(v);
      return r.success ? null : r.error.issues[0].message;
    };
    expect(msg({ excluded: true })).not.toBeNull();
    expect(msg({ excluded: false, reason: '     ' })).toBe('reasonShort');
    expect(msg({ excluded: true, reason: 'abc' })).toBe('reasonShort');
    expect(msg({ excluded: true, reason: 'x'.repeat(501) })).toBe('reasonLong');
    expect(msg({ excluded: true, reason: 'Alasan cukup', delete: true })).not.toBeNull();
    expect(exclusionMessage('reasonShort')).toContain('wajib');
  });
});
