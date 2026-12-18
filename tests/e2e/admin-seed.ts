// Varied sample responses for admin views (shell sweep and review screenshots). Deterministic
// PRNG so screenshots are stable; answers stay schema-valid. V5 rows rate OCAI 1–10; a few V4
// pilot rows (100-point allocations) keep the V4 archive views populated.
import { randomUUID } from 'node:crypto';
import { d9ByD8, demoItems, matrices } from '../../src/lib/instrument';
import { validAnswers, validAnswersV4 } from '../unit/fixtures';
import { withDb } from './helpers';

function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function ocaiColumn(rand: () => number): [number, number, number, number] {
  const a = 10 + Math.floor(rand() * 40);
  const b = 5 + Math.floor(rand() * (80 - a));
  const c = Math.floor(rand() * (95 - a - b));
  return [a, b, c, 100 - a - b - c];
}

export function sampleAnswers(
  rand: () => number,
  mode: 'OFFICIAL' | 'PILOT',
  version: 'V5' | 'V4' = 'V5',
) {
  const a = version === 'V5' ? validAnswers(mode) : validAnswersV4(mode);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  for (const item of demoItems) {
    if (item.key === 'D8' || item.key === 'D9') continue;
    a[item.key] = pick(item.options).code;
  }
  const d8 = 1 + Math.floor(rand() * d9ByD8.size);
  a.D8 = d8;
  a.D9 = pick(d9ByD8.get(d8)!).code;
  for (const m of matrices) {
    for (const r of m.rows) a[r.key] = 1 + Math.floor(rand() * m.scale.length);
  }
  a.A7 = 1 + Math.floor(rand() * 5);
  for (let n = 1; n <= 6; n++) {
    if (version === 'V4') {
      const cur = ocaiColumn(rand);
      const pref = ocaiColumn(rand);
      (['A', 'B', 'C', 'D'] as const).forEach((l, i) => {
        a[`OCAI_${n}${l}_CUR`] = cur[i];
        a[`OCAI_${n}${l}_PREF`] = pref[i];
      });
    } else {
      (['A', 'B', 'C', 'D'] as const).forEach((l) => {
        const eks = 3 + Math.floor(rand() * 6);
        a[`OCAI_${n}${l}_EKS`] = eks;
        a[`OCAI_${n}${l}_EXP`] = Math.min(10, eks + Math.floor(rand() * 4));
      });
    }
  }
  if (mode === 'PILOT') {
    Object.assign(a, {
      FV1: 3 + Math.floor(rand() * 3),
      FV2: 2 + Math.floor(rand() * 4),
      FV3: 3 + Math.floor(rand() * 3),
      FV_NOTE: rand() < 0.5 ? 'Butir A4 agak panjang, tetapi jelas.' : '',
    });
  }
  return a;
}

/** Replaces all responses with `official` + `pilot` sample rows over the past days. */
export async function seedSample(official = 36, pilot = 6, pilotV4 = 4) {
  const rand = prng(20261214);
  const now = Date.now();
  await withDb(async (db) => {
    await db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY CASCADE');
    const rows = [
      ...Array.from({ length: official }, () => ['OFFICIAL', 'V5'] as const),
      ...Array.from({ length: pilot }, () => ['PILOT', 'V5'] as const),
      ...Array.from({ length: pilotV4 }, () => ['PILOT', 'V4'] as const),
    ];
    for (const [i, [mode, version]] of rows.entries()) {
      const at = new Date(now - Math.floor(rand() * 12) * 86_400_000 - i * 60_000);
      const dur = rand() < 0.1 ? 180 : 700 + Math.floor(rand() * 900);
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "submittedAt", "durationSec",
           "pageTimes", answers, "dupFingerprint", excluded, "excludedReason")
         VALUES ($1, $2, $9, $3, $4, '{}', $5, $6, $7, $8)`,
        [
          randomUUID(),
          mode,
          at.toISOString(),
          dur,
          JSON.stringify(sampleAnswers(rand, mode, version)),
          `fp-${i}`,
          i === 3,
          i === 3 ? 'Uji internal tim kajian' : null,
          version,
        ],
      );
    }
    await db.query(
      `INSERT INTO consent_declines (mode) VALUES ('OFFICIAL'), ('OFFICIAL'), ('PILOT')`,
    );
  });
}

export const clearSample = () =>
  withDb((db) => db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY'));
