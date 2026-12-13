// Route move: survey at /budayakementrans, pilot under it, old /pilot → 308.
import { expect, test } from '@playwright/test';
import { openSurvey, v4 } from './helpers';

test('/pilot redirects permanently (308) to /budayakementrans/pilot', async ({ request }) => {
  const res = await request.get('/pilot', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/budayakementrans/pilot');
});

test('new survey routes respond', async ({ page }) => {
  for (const path of ['/budayakementrans', '/budayakementrans/pilot']) {
    await openSurvey(page, path);
    await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
  }
});
