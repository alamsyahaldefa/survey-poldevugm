// Whole survey end to end at 360×740 and 1280×800 (todo Minggu 2 "Tes e2e"):
// fill every step → thank-you page → one row whose answers use the PRD §7.2 variable codes
// and never a culture type name. Plus: declining consent stores no response.
import { expect, test, type Page } from '@playwright/test';
import {
  SAMPLE_EKS,
  SAMPLE_EXP,
  acceptConsent,
  consentNo,
  expectSection,
  fillCurrentStep,
  fillDemo,
  fillOcaiAspect,
  form,
  next,
  openSurvey,
  trackApiCalls,
  ui,
  q,
  withDb,
} from './helpers';

const CULTURE_NAMES = /clan|adhocracy|market|hierarchy/i;
const OTHER_TEXT = 'Rapat koordinasi rutin';

/** Answer keys a complete official response must have (PRD §7.2, export-only columns excluded). */
function expectedKeys() {
  const matrixKeys = Object.entries(q.matrices).flatMap(([key, m]) =>
    m.rows.map((_, i) => `${key}_${i + 1}`),
  );
  const ocai = q.dims.flatMap((_, a) =>
    ['A', 'B', 'C', 'D'].flatMap((l) => [`OCAI_${a + 1}${l}_EKS`, `OCAI_${a + 1}${l}_EXP`]),
  );
  return [
    ...['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9'],
    ...matrixKeys,
    'A7',
    'A8',
    'A8_OTHER',
    'A9',
    'A10',
    ...ocai,
  ].sort();
}

const multiGroup = (page: Page, key: 'A8' | 'A9' | 'A10') =>
  form(page).getByRole('group', { name: q.qs[key].title, exact: true });

test('complete survey → thank-you page → one row with PRD §7.2 codes', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/responses') {
      posts.push(JSON.parse(r.postData() ?? '{}').submissionId);
    }
  });

  await openSurvey(page);
  await acceptConsent(page);
  await fillDemo(page);
  await next(page);
  await expectSection(page, 2);
  // Steps 2–6; A8 with "Lainnya" + text so the _OTHER code is exercised.
  for (let s = 2; s <= 6; s++) {
    if (s === 5) {
      await multiGroup(page, 'A8').getByRole('checkbox', { name: 'Lainnya:', exact: true }).check();
      await form(page).getByLabel(ui.other.label).fill(OTHER_TEXT);
    }
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
  await next(page); // OCAI opening screen
  for (let a = 1; a <= 6; a++) {
    await fillOcaiAspect(page, a);
    await next(page);
  }
  await expect(page.getByText(q.closing, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ui.nav.submit }).click();
  await expect(page.getByRole('heading', { level: 2, name: ui.done.title })).toBeVisible({
    timeout: 30_000,
  });
  expect(posts).toHaveLength(1);

  const { rows } = await withDb((db) =>
    db.query('SELECT * FROM responses WHERE id = $1', [posts[0]]),
  );
  expect(rows).toHaveLength(1);
  const row = rows[0];
  expect(row.mode).toBe('OFFICIAL');
  expect(row.instrumentVersion).toBe(q.version);
  expect(row.excluded).toBe(false);

  const answers = row.answers as Record<string, unknown>;
  expect(Object.keys(answers).sort()).toEqual(expectedKeys());
  // Single choices are numeric codes (first option = 1); D9 = D8 × 100 + position.
  for (const k of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'A7', 'A1_1', 'A6_5']) {
    expect(answers[k], k).toBe(1);
  }
  expect(answers.D9).toBe(101);
  // A8: only "Lainnya" (code 12, last V4 position); A9/A10 first option.
  expect(answers.A8).toEqual([12]);
  expect(answers.A8_OTHER).toBe(OTHER_TEXT);
  expect(answers.A9).toEqual([1]);
  expect(answers.A10).toEqual([1]);
  // OCAI V5: 48 independent ratings, whole numbers 1–10 (the sample data entered by keyboard).
  expect(row.instrumentVersion).toBe('V5');
  const ocai = Object.entries(answers).filter(([k]) => k.startsWith('OCAI_'));
  expect(ocai).toHaveLength(48);
  for (const [k, v] of ocai) {
    expect(Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10, k).toBe(true);
  }
  for (let a = 1; a <= 6; a++) {
    expect(['A', 'B', 'C', 'D'].map((l) => answers[`OCAI_${a}${l}_EKS`])).toEqual(SAMPLE_EKS[a - 1]);
    expect(['A', 'B', 'C', 'D'].map((l) => answers[`OCAI_${a}${l}_EXP`])).toEqual(SAMPLE_EXP[a - 1]);
  }
  // Timing: TIME_PAGE_0..13, duration = their sum (computed on the server).
  expect(Object.keys(row.pageTimes).sort((x, y) => +x - +y)).toEqual(
    Array.from({ length: 14 }, (_, i) => String(i)),
  );
  const sum = Object.values(row.pageTimes as Record<string, number>).reduce((x, y) => x + y, 0);
  expect(row.durationSec).toBe(sum);
  // No culture type names anywhere in the stored row; no identity fields.
  expect(JSON.stringify(row)).not.toMatch(CULTURE_NAMES);
  expect(Object.keys(row)).not.toEqual(expect.arrayContaining(['ipAddress']));
  // Draft cleared, marker set.
  expect(
    await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:OFFICIAL')),
  ).toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:OFFICIAL:done')),
  ).not.toBeNull();
});

test('declining consent stores no response and no draft', async ({ page }) => {
  const calls = trackApiCalls(page);
  await openSurvey(page);
  await page.getByRole('radio', { name: consentNo }).check();
  await next(page);
  await expect(page.getByRole('heading', { level: 2, name: ui.declined.title })).toBeVisible();
  // Only the anonymous counter was called; /api/responses never was.
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.every((u) => new URL(u).pathname === '/api/consent-decline')).toBe(true);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  // The counter table holds no IP/UA or answers (project rules "Privasi").
  const { rows } = await withDb((db) =>
    db.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'consent_declines'",
    ),
  );
  const cols = rows.map((r) => r.column_name as string);
  expect(cols.some((c) => /ip|agent|answer/i.test(c))).toBe(false);
});
