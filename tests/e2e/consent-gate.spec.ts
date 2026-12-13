// R-01: D1 onwards is unreachable without "Ya" at step 0 — not by skipping, not via URL,
// not via a hand-made localStorage draft.
import { expect, test } from '@playwright/test';
import { next, openSurvey, ui, v4 } from './helpers';

const SURVEY = '/budayakementrans';
const demoHeading = (page: import('@playwright/test').Page) =>
  page.getByRole('heading', { level: 2, name: v4.sections[1] });

test('cannot continue without choosing', async ({ page }) => {
  await openSurvey(page, SURVEY);
  await next(page);
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(demoHeading(page)).toHaveCount(0);
});

test('"Tidak" ends the survey without reaching D1', async ({ page }) => {
  await openSurvey(page, SURVEY);
  await page.getByRole('radio', { name: v4.consentOptions[1] }).check();
  await next(page);
  await expect(page.getByRole('heading', { level: 2, name: ui.declined.title })).toBeVisible();
  await expect(demoHeading(page)).toHaveCount(0);
});

test('URL parameters or hash do not skip step 0', async ({ page }) => {
  for (const path of [`${SURVEY}?step=3`, `${SURVEY}#step-3`, `${SURVEY}?consent=1&step=1`]) {
    await openSurvey(page, path);
    await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
    await expect(demoHeading(page)).toHaveCount(0);
  }
});

test('a hand-made draft without consent is discarded; step 0 stays first', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(
    ([key, version]) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          schema: 1,
          instrumentVersion: version,
          submissionId: '6f1c0a4e-8f0e-4b0e-9a63-1c2d3e4f5a6b',
          step: 1,
          answers: {},
          pageTimes: {},
          optionOrder: null,
          updatedAt: new Date().toISOString(),
        }),
      ),
    ['kementrans_survey_v4:OFFICIAL', v4.version],
  );
  await openSurvey(page, SURVEY);
  await expect(page.getByRole('heading', { level: 2, name: ui.resume.title })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
  await expect(demoHeading(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem('kementrans_survey_v4:OFFICIAL')),
  ).toBeNull();
});
