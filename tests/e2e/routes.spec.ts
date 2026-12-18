// Route move: survey at /budayakementrans, pilot under it, old /pilot → 308.
import { expect, test } from '@playwright/test';
import ui from '../../content/ui_strings.json';
import { openSurvey, q } from './helpers';

test('/pilot redirects permanently (308) to /budayakementrans/pilot', async ({ request }) => {
  const res = await request.get('/pilot', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/budayakementrans/pilot');
});

test('/pilotv5 redirects permanently (308) to /budayakementrans/pilotv5', async ({ request }) => {
  const res = await request.get('/pilotv5', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/budayakementrans/pilotv5');
});

test('V4 pilot link only shows the finished page, even with pilot mode on', async ({ page }) => {
  await page.goto('/budayakementrans/pilot');
  await expect(page.getByRole('heading', { level: 2, name: ui.status.pilotOffTitle })).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});

test('new survey routes respond', async ({ page }) => {
  for (const path of ['/budayakementrans', '/budayakementrans/pilotv5']) {
    await openSurvey(page, path);
    await expect(page.getByRole('heading', { level: 2, name: q.sections[0] })).toBeVisible();
  }
});
