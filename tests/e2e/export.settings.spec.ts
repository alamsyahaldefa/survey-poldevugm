// R-25 export + R-26 audit. Project "settings" (alone, last): inserts known rows, with IP/UA
// in response_meta, to prove they never reach a file.
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { expect, test } from '@playwright/test';
import { validAnswers } from '../unit/fixtures';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin, pickSelect } from './admin';

test.describe.configure({ mode: 'serial' });

const IP = '198.51.100.23';
const UA = 'LeakyAgent/3.1';
const official = randomUUID();
const excluded = randomUUID();
const pilot = randomUUID();

test.beforeAll(() =>
  withDb(async (db) => {
    await db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY CASCADE');
    const rows = [
      {
        id: official,
        mode: 'OFFICIAL',
        at: '2026-12-01T16:30:00Z',
        ex: false,
        reason: null,
        other: '=1+1; a, "b"',
      },
      {
        id: excluded,
        mode: 'OFFICIAL',
        at: '2026-12-02T01:00:00Z',
        ex: true,
        reason: 'Uji internal',
        other: 'x',
      },
      { id: pilot, mode: 'PILOT', at: '2026-12-03T01:00:00Z', ex: false, reason: null, other: 'y' },
    ];
    for (const r of rows) {
      const answers = { ...validAnswers(r.mode as 'OFFICIAL' | 'PILOT'), A8_OTHER: r.other };
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "submittedAt", "durationSec",
           "pageTimes", answers, excluded, "excludedReason", "dupFingerprint")
         VALUES ($1, $2, 'V4', $3, 600, '{"0":30}', $4, $5, $6, 'e2e')`,
        [r.id, r.mode, r.at, JSON.stringify(answers), r.ex, r.reason],
      );
      await db.query(
        `INSERT INTO response_meta ("responseId", "ipAddress", "userAgent") VALUES ($1, $2, $3)`,
        [r.id, IP, UA],
      );
    }
  }),
);
test.afterAll(() =>
  withDb((db) => db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY')),
);

test('export page: XLSX recommended, semicolon default; accessible', async ({ page }) => {
  await loginAsAdmin(page, '/admin/export');
  await expect(page.getByLabel(/XLSX \(dianjurkan untuk Excel\)/)).toBeChecked();
  await expect(page.getByLabel('Titik koma (;)')).toBeChecked();
  await expect(page.getByText('Pemisah desimal selalu titik')).toBeVisible();
  await expectNoSeriousAxe(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await expectNoHorizontalScroll(page);
});

test('CSV download: BOM, semicolons, WIB time, filters; no IP/UA; audited', async ({ page }) => {
  await loginAsAdmin(page, '/admin/export');
  await page.getByLabel(/^CSV/).check();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Unduh' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^survei-kementrans_official_\d{8}-\d{4}\.csv$/);
  const text = await (
    await download.createReadStream()
  )
    .toArray()
    .then((c) => Buffer.concat(c).toString('utf8'));

  expect(text.charCodeAt(0)).toBe(0xfeff);
  const lines = text.slice(1).split('\r\n');
  expect(lines[0].startsWith('"ID";"MODE";"VERSION";"WAKTU";"DURASI_DETIK";"D1"')).toBe(true);
  expect(lines[0]).toContain('"FLAG_STRAIGHT";"OCAI_SAME";"EXCLUDED";"EXCLUDED_REASON"');
  expect(lines.filter(Boolean)).toHaveLength(2); // header + the one official, non-excluded row
  expect(lines[1]).toContain(`"${official}"`);
  expect(lines[1]).toContain('"2026-12-01T23:30:00+07:00"');
  expect(lines[1]).toContain(`"'=1+1; a, ""b"""`);
  expect(lines[1]).toContain('"-15.0000"');
  expect(text).not.toContain(IP);
  expect(text).not.toContain(UA);

  const audit = await withDb((db) =>
    db.query(`SELECT detail FROM audit_log WHERE action = 'EXPORT' ORDER BY id DESC LIMIT 1`),
  );
  expect(audit.rows[0].detail).toEqual({
    format: 'csv',
    mode: 'official',
    excluded: 'exclude',
    sep: 'semicolon',
    rows: 1,
  });
});

test('XLSX download: data + codebook, numbers as numbers, all modes incl. excluded', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin/export');
  await pickSelect(page, 'Mode', 'Resmi + pilot');
  await pickSelect(page, 'Respons dikecualikan', /^Disertakan/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Unduh' }).click(),
  ]);
  const buf = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  expect(wb.worksheets.map((w) => w.name)).toEqual(['data', 'codebook']);
  const data = wb.getWorksheet('data')!;
  const header = (data.getRow(1).values as unknown[]).slice(1) as string[];
  expect(header.slice(-4)).toEqual(['FV1', 'FV2', 'FV3', 'FV_NOTE']);
  expect(data.rowCount).toBe(4);
  const col = (name: string) => header.indexOf(name) + 1;
  expect(data.getRow(2).getCell(col('Clan_GAP')).type).toBe(ExcelJS.ValueType.Number);
  expect(data.getRow(3).getCell(col('EXCLUDED')).value).toBe(1);
  expect(data.getRow(3).getCell(col('EXCLUDED_REASON')).value).toBe('Uji internal');
  const all = JSON.stringify(data.getSheetValues());
  expect(all).not.toContain(IP);
  expect(all).not.toContain(UA);
});

test('codebook CSV with comma separator; unauthenticated export is refused', async ({
  page,
  playwright,
}) => {
  await loginAsAdmin(page, '/admin/export');
  const res = await page.request.get('/api/admin/export?format=codebook&sep=comma');
  expect(res.status()).toBe(200);
  const text = (await res.body()).toString('utf8');
  expect(text.slice(1).split('\r\n')[0]).toBe('"VARIABEL","LABEL","NILAI","LABEL_NILAI"');
  expect(text).toContain('"Clan_GAP"');

  const anon = await playwright.request.newContext({ baseURL: 'http://localhost:3100' });
  expect((await anon.get('/api/admin/export?format=csv')).status()).toBe(401);
  await anon.dispose();
});
