// R-22 monitoring. Runs in project "settings" (alone, after the other projects): it empties
// the response tables and inserts known rows, so the numbers below are exact.
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { d9ByD8 } from '../../src/lib/instrument';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin } from './admin';

test.describe.configure({ mode: 'serial' });

interface Row {
  mode: 'OFFICIAL' | 'PILOT';
  at: string; // UTC instant
  d9: number;
  durationSec?: number;
  excluded?: boolean;
}

const ROWS: Row[] = [
  { mode: 'OFFICIAL', at: '2026-12-01T16:30:00Z', d9: 101, durationSec: 600 }, // 1 Des 23.30 WIB
  { mode: 'OFFICIAL', at: '2026-12-01T17:30:00Z', d9: 101, durationSec: 900 }, // 2 Des 00.30 WIB
  { mode: 'OFFICIAL', at: '2026-12-02T03:00:00Z', d9: 403, durationSec: 1200 }, // 2 Des 10.00 WIB
  { mode: 'OFFICIAL', at: '2026-12-02T04:00:00Z', d9: 201, excluded: true },
  { mode: 'PILOT', at: '2026-12-01T03:00:00Z', d9: 101 },
];

async function seed() {
  await withDb(async (db) => {
    await db.query(
      'TRUNCATE response_meta, responses, consent_declines, unit_population RESTART IDENTITY CASCADE',
    );
    for (const r of ROWS) {
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "submittedAt", "durationSec",
           "pageTimes", answers, excluded, "dupFingerprint")
         VALUES ($1, $2, 'V4', $3, $4, '{}', $5, $6, 'e2e')`,
        [
          randomUUID(),
          r.mode,
          r.at,
          r.durationSec ?? 700,
          JSON.stringify({ D8: Math.floor(r.d9 / 100), D9: r.d9 }),
          r.excluded ?? false,
        ],
      );
    }
    await db.query(
      `INSERT INTO consent_declines (mode) VALUES ('OFFICIAL'), ('OFFICIAL'), ('PILOT')`,
    );
  });
}

test.beforeAll(seed);
test.afterAll(() =>
  withDb((db) =>
    db.query(
      'TRUNCATE response_meta, responses, consent_declines, unit_population RESTART IDENTITY',
    ),
  ),
);

const stat = (page: Page, label: string) =>
  page
    .locator('.admin-stat')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator('.admin-stat-value');

async function dailyCount(page: Page, day: string) {
  const details = page.locator('details', { hasText: 'Tampilkan sebagai tabel' });
  if ((await details.getAttribute('open')) === null) await details.locator('summary').click();
  return page
    .getByRole('region', { name: 'Tabel respons per hari' })
    .getByRole('row', { name: day })
    .locator('td')
    .nth(1);
}

test('default view: official, excluded left out; days are WIB days', async ({ page }) => {
  await loginAsAdmin(page, '/admin');
  await expect(page.getByText('n = 3')).toBeVisible();
  await expect(stat(page, 'Respons lengkap')).toHaveText('3');
  await expect(stat(page, 'Menolak persetujuan')).toHaveText('2');
  await expect(stat(page, 'Median durasi')).toHaveText('15 mnt 0 dtk');
  await expect(stat(page, 'Tingkat respons')).toHaveText('0,4%'); // 3 ÷ 746
  await expect(page.getByRole('note')).toContainText('n < 10');

  // 23.30 WIB on 1 Dec stays on 1 Dec; 00.30 WIB on 2 Dec (still 1 Dec in UTC) goes to 2 Dec.
  await expect(await dailyCount(page, '2026-12-01')).toHaveText('1');
  await expect(await dailyCount(page, '2026-12-02')).toHaveText('2');

  const units = page.getByRole('region', { name: 'Respons per unit (D8/D9)' });
  const u101 = d9ByD8.get(1)![0].label;
  await expect(
    units.getByRole('row', { name: new RegExp(`^101 ${reEscape(u101)}`) }).locator('td'),
  ).toHaveText(['2']);
  await expect(units.getByRole('columnheader')).toHaveText(['Unit', 'Respons']); // no % without population

  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await expect(stat(page, 'Respons lengkap')).toHaveText('3');
  await expectNoHorizontalScroll(page);
});

test('filters: pilot only; including excluded', async ({ page }) => {
  await loginAsAdmin(page, '/admin');
  await page.getByLabel('Mode').selectOption('PILOT');
  await page.getByRole('button', { name: 'Terapkan' }).click();
  await expect(page).toHaveURL(/mode=PILOT/);
  await expect(stat(page, 'Respons lengkap')).toHaveText('1');
  await expect(stat(page, 'Menolak persetujuan')).toHaveText('1');

  // Review fix: the response rate does not apply to pilot data.
  await expect(stat(page, 'Tingkat respons')).toHaveText('—');
  await expect(page.getByText('Tidak berlaku untuk pilot.')).toBeVisible();

  await page.goto('/admin?mode=OFFICIAL&excluded=include');
  await expect(stat(page, 'Respons lengkap')).toHaveText('4');
});

test('population CSV: errors per line, then a valid upload adds population and %', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin');
  const upload = (name: string, text: string) =>
    page.getByLabel('Berkas CSV populasi per unit').setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(text),
    });

  const units = [...d9ByD8.values()].flat();
  const good = [
    'd8,d9,populasi',
    ...units.map((u) => `${u.d8},${u.code},${u.code === 101 ? 20 : 10}`),
  ];

  const bad = [...good];
  bad[1] = '2,101,20'; // 101 belongs to D8 = 1
  await upload('bad.csv', bad.join('\n'));
  await page.getByRole('button', { name: 'Unggah populasi' }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText(
    'Baris 2: Kode d9 101 bukan unit milik d8 2',
  );
  expect((await withDb((db) => db.query('SELECT 1 FROM unit_population'))).rowCount).toBe(0);

  await upload('populasi.csv', '﻿' + good.join('\r\n'));
  await page.getByRole('button', { name: 'Unggah populasi' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'tersimpan' })).toContainText('33 unit');
  // Σ = 20 + 32 × 10 = 340 replaces 746: 3 ÷ 340 = 0,9%.
  await expect(stat(page, 'Tingkat respons')).toHaveText('0,9%');
  const table = page.getByRole('region', { name: 'Respons per unit (D8/D9)' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Unit',
    'Respons',
    'Populasi',
    '% respons',
  ]);
  await expect(table.getByRole('row', { name: new RegExp(`^101 `) }).locator('td')).toHaveText([
    '2',
    '20',
    '10,0%',
  ]);
  await expectNoSeriousAxe(page);

  await page.getByRole('button', { name: 'Hapus data populasi' }).click();
  await page.getByRole('button', { name: 'Ya, hapus' }).click();
  await expect(stat(page, 'Tingkat respons')).toHaveText('0,4%');
});

function reEscape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
