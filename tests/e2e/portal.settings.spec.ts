// Portal status from SurveySettings (R-15): button only when open.
import { expect, test } from '@playwright/test';
import { expectNoSeriousAxe, ui, withDb } from './helpers';

const setSettings = (sql: string) =>
  withDb((db) => db.query(`UPDATE survey_settings SET ${sql} WHERE id = 1`));

test.afterAll(async () => {
  await setSettings('"isOpen" = true, "openAt" = NULL, "closeAt" = NULL');
});

const cases = [
  ['open', '"isOpen" = true, "openAt" = NULL, "closeAt" = NULL', true],
  ['notOpen', `"isOpen" = true, "openAt" = now() + interval '7 days', "closeAt" = NULL`, false],
  ['closed', `"isOpen" = true, "openAt" = NULL, "closeAt" = now() - interval '1 day'`, false],
] as const;

for (const [status, sql, button] of cases) {
  test(`homepage status "${status}"`, async ({ page }) => {
    await setSettings(sql);
    await page.goto('/');
    await expect(page.locator('[data-survey-status]')).toHaveAttribute(
      'data-survey-status',
      status,
    );
    const starts = await page.getByRole('link', { name: ui.portal.start }).count();
    if (button) expect(starts).toBeGreaterThan(0);
    else expect(starts).toBe(0);
    await expectNoSeriousAxe(page);
  });
}
