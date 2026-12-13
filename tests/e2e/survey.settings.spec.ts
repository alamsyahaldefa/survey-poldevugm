// Tests that change SurveySettings in the e2e DB (project "settings": alone, after the rest).
// R-18 pilot switch, R-08 A8–A10 randomisation.
import { expect, test, type Page } from '@playwright/test';
import {
  expectNoSeriousAxe,
  fillCurrentStep,
  form,
  gotoDiagnosis,
  next,
  openSurvey,
  ui,
  v4,
  withDb,
} from './helpers';

test.describe.configure({ mode: 'serial' });

const setSettings = (sql: string) =>
  withDb((db) => db.query(`UPDATE survey_settings SET ${sql} WHERE id = 1`));

test.afterAll(async () => {
  await setSettings('"pilotEnabled" = true, "randomizeA8A10" = false');
});

test('R-18: /pilot shows "Mode pilot tidak aktif" when switched off; official unaffected', async ({
  page,
}) => {
  await setSettings('"pilotEnabled" = false');
  await page.goto('/budayakementrans/pilot');
  await expect(
    page.getByRole('heading', { level: 2, name: ui.status.pilotOffTitle }),
  ).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
  await expectNoSeriousAxe(page);
  await openSurvey(page, '/budayakementrans');
  await setSettings('"pilotEnabled" = true');
  await openSurvey(page, '/budayakementrans/pilot');
});

/** Labels of A8 options as displayed. */
const shownA8 = (page: Page) =>
  form(page)
    .getByRole('group', { name: v4.qs.A8.title, exact: true })
    .getByRole('checkbox')
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).labels?.[0]?.textContent ?? ''));

async function toA8(page: Page) {
  await gotoDiagnosis(page);
  for (let s = 2; s < 5; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
}

test('R-08: randomised A8–A10 keep Tidak ada/Lainnya last, survive reload, are sent', async ({
  page,
}) => {
  await setSettings('"randomizeA8A10" = true');
  await toA8(page);
  const opts = v4.qs.A8.options;
  const shown = await shownA8(page);
  expect([...shown].sort()).toEqual([...opts].sort());
  expect(shown.slice(-2)).toEqual(opts.slice(-2));
  // Stored in the draft as soon as A8 is shown, codes = V4 positions.
  const draftOrder = async () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('kementrans_survey_v4:OFFICIAL') ?? '{}').optionOrder,
    );
  await expect.poll(draftOrder).toBeTruthy();
  const order = (await draftOrder()) as Record<string, number[]>;
  expect(order.A8.map((c) => opts[c - 1])).toEqual(shown);

  // Reload + Lanjutkan: same order on screen.
  await page.reload();
  await page.getByRole('button', { name: ui.resume.continue }).click();
  expect(await shownA8(page)).toEqual(shown);

  // Choosing the first shown option stores its V4 code; optionOrder goes in the POST.
  await form(page)
    .getByRole('group', { name: v4.qs.A8.title, exact: true })
    .getByRole('checkbox', { name: shown[0], exact: true })
    .check();
  await fillCurrentStep(page);
  let body: { answers: Record<string, unknown>; optionOrder: unknown } | null = null;
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/responses') {
      body = JSON.parse(r.postData() ?? '{}');
    }
  });
  await next(page);
  await fillCurrentStep(page);
  await next(page);
  await next(page); // OCAI opening
  for (let a = 1; a <= 6; a++) {
    for (const [i, l] of ['A', 'B', 'C', 'D'].entries()) {
      for (const c of ['CUR', 'PREF'] as const) {
        await form(page)
          .getByRole('textbox', { name: `${a}${l} ${v4.ocaiColumns[c]}`, exact: true })
          .fill(i === 0 ? '100' : '0');
      }
    }
    await next(page);
  }
  await page.getByRole('button', { name: ui.nav.submit }).click();
  await expect(page.getByRole('heading', { level: 2, name: ui.done.title })).toBeVisible({
    timeout: 30_000,
  });
  expect(body!.optionOrder).toEqual(order);
  expect(body!.answers.A8).toEqual([opts.indexOf(shown[0]) + 1]);
});

test('randomisation off: V4 order, optionOrder null', async ({ page }) => {
  await setSettings('"randomizeA8A10" = false');
  await toA8(page);
  expect(await shownA8(page)).toEqual(v4.qs.A8.options);
  await page.waitForTimeout(700); // debounce
  const order = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kementrans_survey_v4:OFFICIAL') ?? '{}').optionOrder,
  );
  expect(order).toBeNull();
});
