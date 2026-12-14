import { describe, expect, it } from 'vitest';
import { toCsv } from '@/lib/export/csv';
import {
  computePilot,
  PILOT_CSV_HEADER,
  pilotCsvRows,
  quantile,
  type PilotRow,
} from '@/lib/pilot/stats';
import { validAnswers } from './fixtures';

function row(i: number, durationSec: number, patch: Record<string, unknown> = {}): PilotRow {
  return {
    id: `00000000-0000-4000-8000-00000000000${i}`,
    submittedAt: new Date(Date.UTC(2026, 11, 1, i)),
    durationSec,
    answers: { ...validAnswers('PILOT'), ...patch },
  };
}

/** Make the first k aspects identical (PREF := CUR). */
function sameAspects(k: number): Record<string, unknown> {
  const a = validAnswers('PILOT');
  const out: Record<string, unknown> = {};
  for (let n = 1; n <= k; n++)
    for (const l of 'ABCD') out[`OCAI_${n}${l}_PREF`] = a[`OCAI_${n}${l}_CUR`];
  return out;
}

describe('quantile', () => {
  it('interpolates linearly (Excel QUARTILE.INC)', () => {
    expect(quantile([], 0.5)).toBeNull();
    expect(quantile([10], 0.25)).toBe(10);
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4], 0.25)).toBe(1.75);
    expect(quantile([1, 2, 3, 4], 0.75)).toBe(3.25);
  });
});

describe('computePilot', () => {
  const rows = [
    row(1, 600, { FV1: 5, FV_NOTE: 'Butir A4 membingungkan' }),
    row(2, 1000, { FV1: 4, ...sameAspects(6) }),
    row(3, 1200, { FV1: 4, FV_NOTE: '   ', ...sameAspects(2) }),
    row(4, 1800, { FV1: 1, FV_NOTE: 'OCAI berat' }),
  ];
  const s = computePilot(rows, { declines: 2, starts: 7, completed: 5 }, 10);

  it('distributes FV answers over the five options', () => {
    const fv1 = s.fv.find((f) => f.key === 'FV1')!;
    expect(fv1.n).toBe(4);
    expect(fv1.dist.map((d) => d.count)).toEqual([1, 0, 0, 2, 1]);
    expect(fv1.dist[3].pct).toBe(0.5);
  });

  it('lists non-empty notes, newest first', () => {
    expect(s.notes.map((n) => n.text)).toEqual(['OCAI berat', 'Butir A4 membingungkan']);
  });

  it('computes duration quartiles and the 16–25 min share', () => {
    expect(s.duration).toMatchObject({ p25: 900, median: 1100, p75: 1350, min: 600, max: 1800 });
    expect(s.duration.inTarget).toBe(0.5); // 1000 s and 1200 s
  });

  it('compares consent declines with responses', () => {
    expect(s.consent).toEqual({ declines: 2, responses: 4, declineRate: 2 / 6 });
  });

  it('estimates drop-out as starts − completed, never below 0', () => {
    expect(s.funnel).toEqual({ starts: 7, completed: 5, dropout: 2, dropoutRate: 2 / 7 });
    const more = computePilot([], { declines: 0, starts: 1, completed: 3 }, 10);
    expect(more.funnel.dropout).toBe(0);
  });

  it('counts aspects with Aktual = Harapan per respondent (0–6)', () => {
    expect(s.anchoring.dist.map((d) => d.count)).toEqual([2, 0, 1, 0, 0, 0, 1]);
    expect(s.anchoring.aspectShare).toBe(8 / 24);
    expect(s.anchoring.anyShare).toBe(0.5);
  });

  it('handles no data without dividing by zero', () => {
    const e = computePilot([], { declines: 0, starts: 0, completed: 0 }, 10);
    expect(e.funnel.dropoutRate).toBeNull();
    expect(e.duration.median).toBeNull();
    expect(e.consent.declineRate).toBeNull();
    expect(e.anchoring.aspectShare).toBeNull();
  });
});

describe('pilot CSV', () => {
  it('has the fixed columns, codes, guarded notes and no IP/UA', () => {
    const rows = [row(1, 600, { FV_NOTE: '=HYPERLINK("x")', ...sameAspects(3) })];
    const csv = toCsv(
      PILOT_CSV_HEADER,
      pilotCsvRows(rows, (d) => d.toISOString()),
      {
        separator: ';',
        kinds: ['text', 'text', 'int', 'int', 'int', 'int', 'text', 'int'],
      },
    );
    const [head, line] = csv.slice(1).split('\r\n');
    expect(head).toBe('"ID";"WAKTU";"DURATION_SEC";"FV1";"FV2";"FV3";"FV_NOTE";"OCAI_SAME"');
    expect(line).toContain(`"600";"4";"3";"3";"'=HYPERLINK(""x"")";"3"`);
    expect(csv).not.toMatch(/IP|USER_AGENT/i);
  });
});
