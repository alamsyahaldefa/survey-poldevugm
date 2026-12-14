// Admin pilot evaluation page + pilot CSV. Runs in project "settings" (serial, after the
// others): empties the response tables and inserts known pilot rows.
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { validAnswers } from '../unit/fixtures';
import { audit, withDb } from './helpers';
import { loginAsAdmin } from './admin';

test.describe.configure({ mode: 'serial' });

function same(k: number) {
  const a = validAnswers('PILOT');
  const out: Record<string, unknown> = {};
  for (let n = 1; n <= k; n++)
    for (const l of 'ABCD') out[`OCAI_${n}${l}_PREF`] = a[`OCAI_${n}${l}_CUR`];
  return out;
}

const ROWS = [
  { mode: 'PILOT', sec: 600, patch: { FV1: 5, FV_NOTE: 'Butir A4 membingungkan' } },
  { mode: 'PILOT', sec: 1000, patch: { FV1: 4, ...same(6) } },
  { mode: 'PILOT', sec: 1200, patch: { FV1: 4 } },
  { mode: 'PILOT', sec: 1800, patch: { FV1: 1, FV_NOTE: 'Kolom OCAI berat' }, excluded: true },
  { mode: 'OFFICIAL', sec: 300, patch: {} },
] as const;

test.beforeAll(() =>
  withDb(async (db) => {
    await db.query(
      'TRUNCATE response_meta, responses, consent_declines, survey_starts RESTART IDENTITY CASCADE',
    );
    for (const [i, r] of ROWS.entries()) {
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "submittedAt", "durationSec",
           "pageTimes", answers, excluded, "dupFingerprint")
         VALUES ($1, $2, 'V4', $3, $4, '{}', $5, $6, 'e2e')`,
        [
          randomUUID(),
          r.mode,
          new Date(Date.UTC(2026, 11, 1, i)).toISOString(),
          r.sec,
          JSON.stringify({ ...validAnswers(r.mode), ...r.patch }),
          'excluded' in r ? r.excluded : false,
        ],
      );
    }
    await db.query(`INSERT INTO consent_declines (mode) VALUES ('PILOT'), ('OFFICIAL')`);
    await db.query(
      `INSERT INTO survey_starts (mode) SELECT 'PILOT'::"Mode" FROM generate_series(1, 6)
       UNION ALL SELECT 'OFFICIAL'::"Mode"`,
    );
  }),
);
test.afterAll(() =>
  withDb((db) =>
    db.query('TRUNCATE response_meta, responses, consent_declines, survey_starts RESTART IDENTITY'),
  ),
);

test('pilot page: pilot only, excluded left out, all blocks', async ({ page }) => {
  await loginAsAdmin(page, '/admin/pilot');
  await expect(page.getByRole('link', { name: 'Pilot' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Respons pilot: 3')).toBeVisible();
  await expect(page.getByText('Butir A4 membingungkan')).toBeVisible();
  await expect(page.getByText('Kolom OCAI berat')).toHaveCount(0); // excluded
  await expect(page.getByText(/Median[\s\S]*16 mnt 40 dtk/).first()).toBeVisible();
  await expect(page.getByText(/Menolak persetujuan:\s*1/)).toBeVisible();
  const six = page.getByRole('list', { name: 'Sebaran jumlah aspek identik' }).locator('li').last();
  await expect(six).toContainText('6 aspek');
  await expect(six).toContainText('1 (33,3%)');
  // 6 starts, 4 pilot responses sent (excluded one included) → 2 dropped out (33,3%).
  const stat = (label: string) =>
    page.locator('.admin-stat').filter({ hasText: label }).locator('.admin-stat-value');
  await expect(stat('Mulai mengisi')).toHaveText('6');
  await expect(stat('Selesai (terkirim)')).toHaveText('4');
  await expect(stat('Putus di tengah (perkiraan)')).toHaveText('2 (33,3%)');
  await expect(page.getByText(/Angka ini perkiraan/)).toBeVisible();
  await audit(page, 'pilot page');
});

test('pilot CSV download', async ({ page }) => {
  await loginAsAdmin(page, '/admin/pilot');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Unduh CSV pilot' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^survei-kementrans_pilot-evaluasi_\d{8}-\d{4}\.csv$/,
  );
  const text = await (
    await download.createReadStream()
  )
    .toArray()
    .then((c) => Buffer.concat(c).toString('utf8'));
  const lines = text.replace(/^﻿/, '').trimEnd().split('\r\n');
  expect(lines[0]).toBe('"ID";"WAKTU";"DURATION_SEC";"FV1";"FV2";"FV3";"FV_NOTE";"OCAI_SAME"');
  expect(lines).toHaveLength(4);
  expect(text).not.toContain('Kolom OCAI berat');
});
