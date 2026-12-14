// Landing page "/" (Server Components): V4 text verbatim, status-driven start buttons,
// in-page navigation, FAQ without JS, axe, reflow. The e2e server opens the survey, so the
// "open" state is checked here; other states in portal.settings.spec.ts.
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectNoSeriousAxe, ui, v4 } from './helpers';

const p = ui.portal;

test('landing shows V4 purpose and scope verbatim, logo, status and start', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: p.surveyTitle })).toBeVisible();
  await expect(page.getByRole('img', { name: p.logoAlt })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: p.homeLinkLabel })).toBeVisible();
  expect(await page.locator('[data-v4="intro-1"]').textContent()).toBe(v4.intro[1]);
  expect(await page.locator('[data-v4="intro-4"]').textContent()).toBe(v4.intro[4]);
  await expect(page.locator('[data-survey-status]')).toHaveAttribute('data-survey-status', 'open');
  await expect(page.locator('[data-survey-status]')).toHaveText(p.statusLine.open);
  const starts = page.getByRole('link', { name: p.start });
  expect(await starts.count()).toBeGreaterThan(0);
  for (const href of await starts.evaluateAll((els) => els.map((e) => e.getAttribute('href'))))
    expect(href).toBe('/budayakementrans');
  await expect(page.getByRole('contentinfo')).toContainText(p.contact);
  // No survey form and no second consent screen on the landing page.
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});

test('every section is present and the FAQ opens without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  for (const id of ['tentang', 'kerahasiaan', 'cara-mengisi', 'tanya-jawab'])
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  const q = page.getByText(p.faq[0].q, { exact: true });
  await q.click();
  await expect(page.getByText(p.faq[0].a, { exact: true })).toBeVisible();
  await ctx.close();
});

test('logo is about 40 px high and not distorted', async ({ page }) => {
  await page.goto('/');
  const box = await page.getByRole('img', { name: p.logoAlt }).boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.height - 40)).toBeLessThanOrEqual(2);
  expect(Math.abs(box!.width / box!.height - 1775 / 462)).toBeLessThan(0.05);
});

test('skip link moves focus to the main content', async ({ page, browserName }) => {
  // Safari only moves to links with Tab when "Press Tab to highlight each item" is on
  // (Option-Tab otherwise); WebKit in Playwright follows that default.
  test.skip(browserName === 'webkit', 'Safari: Tab skips links by default');
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: p.skipLink });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#konten$/);
});

test('reflow at 320 px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expectNoHorizontalScroll(page);
});

test('"Mulai survei" leads to step 0 (Bagian I, consent) of the survey', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: p.start }).first().click();
  await expect(page).toHaveURL(/\/budayakementrans$/);
  await page.locator('form[data-ready]').waitFor();
  await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
  await expect(page.getByRole('radio', { name: v4.consentOptions[0] })).toBeVisible();
});
