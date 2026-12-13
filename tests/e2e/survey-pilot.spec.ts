// Pilot link (R-16, R-17) at 360×740 and 1280×800: FV1–FV3 before the summary, one POST,
// mode = PILOT, draft and marker separate from the official survey.
import { expect, test, type Page } from '@playwright/test';
import {
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  fillCurrentStep,
  fillThroughOcai,
  form,
  gotoDiagnosis,
  next,
  openSurvey,
  ui,
  v4,
  withDb,
} from './helpers';

const fvHeading = (page: Page) =>
  form(page).getByRole('heading', { level: 3, name: v4.pilot.heading });

test('pilot: FV page before summary, sent once as mode PILOT', async ({ page }) => {
  const ids: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/responses') {
      ids.push(JSON.parse(r.postData() ?? '{}').submissionId);
    }
  });
  await fillThroughOcai(page, '/budayakementrans/pilot');
  await expect(fvHeading(page)).toBeVisible();
  await expect(page.getByText(v4.pilot.noteHint)).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);
  // FV1–FV3 required, note optional.
  await next(page);
  await expect(form(page).getByRole('alert').first()).toBeVisible();
  await expect(page.getByRole('radio', { name: v4.pilot.qs.FV1.options[0] }).first()).toBeFocused();
  await fillCurrentStep(page);
  await page.getByLabel(v4.pilot.noteLabel).fill('Butir A9 agak panjang.');
  await next(page);
  await expect(page.getByText(v4.closing, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: ui.nav.submit }).click();
  await expect(page.getByRole('heading', { level: 2, name: ui.done.title })).toBeVisible({
    timeout: 30_000,
  });
  expect(ids).toHaveLength(1);
  const row = await withDb((db) =>
    db.query('SELECT mode, answers FROM responses WHERE id = $1', [ids[0]]),
  );
  expect(row.rows[0].mode).toBe('PILOT');
  expect(row.rows[0].answers).toMatchObject({
    FV1: 1,
    FV2: 1,
    FV3: 1,
    FV_NOTE: 'Butir A9 agak panjang.',
  });
  // Marker and draft are per mode: the official link still opens the form.
  expect(
    await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:PILOT:done')),
  ).not.toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:PILOT'))).toBeNull();
  await openSurvey(page, '/budayakementrans');
  await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
});

test('pilot and official drafts do not mix', async ({ page }) => {
  await gotoDiagnosis(page, '/budayakementrans/pilot');
  await fillCurrentStep(page);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('kementrans_survey_v4:PILOT')))
    .not.toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:OFFICIAL')),
  ).toBeNull();
  await openSurvey(page, '/budayakementrans');
  await expect(page.getByRole('heading', { level: 2, name: ui.resume.title })).toHaveCount(0);
  await page.goto('/budayakementrans/pilot');
  await expect(page.getByRole('heading', { level: 2, name: ui.resume.title })).toBeVisible();
});

test('official flow has no FV page', async ({ page }) => {
  await fillThroughOcai(page, '/budayakementrans');
  await expect(page.getByText(v4.closing, { exact: true })).toBeVisible();
  await expect(fvHeading(page)).toHaveCount(0);
});
