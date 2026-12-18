// Accessibility of the status pages that need SurveySettings changes (R-13, R-15, R-18)
// and of the pilot FV step, at 320 px and at 640 px (1280 at 200% zoom).
import { expect, test } from '@playwright/test';
import { audit, fillThroughOcai, form, next, ui, withDb } from './helpers';

test.describe.configure({ mode: 'serial' });

const setSettings = (sql: string) =>
  withDb((db) => db.query(`UPDATE survey_settings SET ${sql} WHERE id = 1`));

test.afterAll(async () => {
  await setSettings('"isOpen" = true, "pilotEnabled" = true, "openAt" = NULL, "closeAt" = NULL');
});

const VIEWPORTS = [
  { name: '320 px', width: 320, height: 640 },
  { name: 'zoom 200%', width: 640, height: 400 },
];

for (const vp of VIEWPORTS) {
  test(`status pages and portal — ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    await setSettings(`"isOpen" = true, "openAt" = now() + interval '1 day', "closeAt" = NULL`);
    await page.goto('/budayakementrans');
    await expect(page.getByRole('heading', { name: ui.status.notOpenTitle })).toBeVisible();
    await audit(page, 'not open yet');

    await setSettings(`"isOpen" = false, "openAt" = now() - interval '2 days'`);
    await page.goto('/budayakementrans');
    await expect(page.getByRole('heading', { name: ui.status.closedTitle })).toBeVisible();
    await audit(page, 'closed');
    await page.goto('/');
    await audit(page, 'portal (survey closed)');

    await setSettings(`"isOpen" = true, "openAt" = NULL, "pilotEnabled" = false`);
    await page.goto('/budayakementrans/pilotv5');
    await expect(page.getByRole('heading', { name: ui.status.pilotOffTitle })).toBeVisible();
    await audit(page, 'pilot off');
    if (process.env.SCREENSHOTS) {
      await page.screenshot({ path: `screenshots/pilot-off/${vp.name}.png`, fullPage: true });
    }
    await page.goto('/');
    await audit(page, 'portal (survey open)');
    await setSettings(`"pilotEnabled" = true`);
  });

  test(`pilot FV step — ${vp.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await fillThroughOcai(page, '/budayakementrans/pilotv5');
    await audit(page, 'FV step');
    await next(page);
    await expect(form(page).getByRole('alert').first()).toBeVisible();
    await audit(page, 'FV step (errors)');
  });
}
