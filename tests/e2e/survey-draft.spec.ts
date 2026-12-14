// Local draft (R-11, R-11a, arch §5.3) at 360×740 and 1280×800.
import { expect, test, type Page } from '@playwright/test';
import {
  expectNoSeriousAxe,
  expectSection,
  fillCurrentStep,
  form,
  gotoDiagnosis,
  next,
  openSurvey,
  trackApiCalls,
  ui,
  v4,
} from './helpers';

const KEY = 'kementrans_survey_v4:OFFICIAL';
const resumeHeading = (page: Page) =>
  page.getByRole('heading', { level: 2, name: ui.resume.title });
const draft = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);

/** Fresh page → step 5 (A5) with steps 1–4 answered. */
async function fillToStep5(page: Page) {
  await gotoDiagnosis(page); // step 2
  for (let s = 2; s < 5; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
  await expect(form(page).getByRole('group').first()).toBeVisible();
}

test('fill to step 5, reload, continue: answers are still there', async ({ page }) => {
  await fillToStep5(page);
  const heading = await form(page).locator('legend').first().textContent();
  await expect.poll(() => draft(page)).not.toBeNull();
  const calls = trackApiCalls(page);
  await page.reload();
  await expect(resumeHeading(page)).toBeVisible();
  await expectNoSeriousAxe(page);
  await page.getByRole('button', { name: ui.resume.continue }).click();
  await expectSection(page, 2);
  await expect(form(page).locator('legend').first()).toHaveText(heading!);
  // Going back shows earlier answers kept.
  await page.getByRole('button', { name: ui.nav.back }).click();
  const checked = await form(page).locator('input:checked').count();
  expect(checked).toBeGreaterThan(0);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: ui.nav.back }).click();
  await expectSection(page, 1);
  await expect(
    page.getByRole('group', { name: v4.qs.D1.title }).getByRole('radio').first(),
  ).toBeChecked();
  // No answers left the browser.
  // The anonymous start counter (mode only) is the one allowed call before submit.
  expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]);
});

test('"Mulai ulang" deletes the draft and starts empty', async ({ page }) => {
  await gotoDiagnosis(page);
  await expect.poll(() => draft(page)).not.toBeNull();
  await page.reload();
  await page.getByRole('button', { name: ui.resume.restart }).click();
  await expectSection(page, 0);
  expect(await draft(page)).toBeNull();
  await expect(form(page).locator('input:checked')).toHaveCount(0);
});

test('draft of another instrument version is discarded with a notice', async ({ page }) => {
  await openSurvey(page);
  await page.evaluate(
    (k) =>
      localStorage.setItem(
        k,
        JSON.stringify({
          schema: 1,
          instrumentVersion: 'V3',
          submissionId: 'x',
          step: 3,
          answers: {},
          pageTimes: {},
        }),
      ),
    KEY,
  );
  await openSurvey(page);
  await expect(page.getByText(ui.resume.versionChanged)).toBeVisible();
  await expect(resumeHeading(page)).toHaveCount(0);
  await expect.poll(() => draft(page)).toBeNull();
});

test('"Berhenti dan hapus jawaban saya" deletes the draft and sends nothing', async ({ page }) => {
  await gotoDiagnosis(page);
  await expect.poll(() => draft(page)).not.toBeNull();
  const calls = trackApiCalls(page);
  await page.getByRole('button', { name: ui.nav.stopAndDelete }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expectNoSeriousAxe(page);
  await page.getByRole('button', { name: ui.stopConfirm.confirm }).click();
  await expect(page.getByRole('heading', { level: 2, name: ui.stopped.title })).toBeVisible();
  expect(await draft(page)).toBeNull();
  // The anonymous start counter (mode only) is the one allowed call before submit.
  expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]);
  await openSurvey(page);
  await expect(resumeHeading(page)).toHaveCount(0);
});

test('without localStorage the survey still runs with a notice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await openSurvey(page);
  await expect(page.getByText(ui.storage.unavailable)).toBeVisible();
  await page.getByRole('radio', { name: v4.consentOptions[0] }).check();
  await next(page);
  await expectSection(page, 1);
});
