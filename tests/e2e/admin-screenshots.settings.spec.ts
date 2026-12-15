// Review screenshots of every admin page (desktop 1440 px, phone 390 px) with sample data.
// Off by default; run with:  SCREENSHOTS=1 npx playwright test admin-screenshots --project=settings
// Output: screenshots/admin/ (git-ignored locally).
import { expect, test, type Page } from '@playwright/test';
import { loginAsAdmin } from './admin';
import { clearSample, seedSample } from './admin-seed';

test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to capture review screenshots');
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => seedSample());
test.afterAll(clearSample);

const OUT = 'screenshots/admin';
const PAGES = [
  ['01-pemantauan', '/admin'],
  ['02-hasil', '/admin/results'],
  ['03-respons', '/admin/responses'],
  ['04-pilot', '/admin/pilot'],
  ['05-ekspor', '/admin/export'],
  ['06-pengaturan', '/admin/settings'],
] as const;

async function shoot(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, animations: 'disabled' });
}

for (const [label, width, height] of [
  ['desktop-1440', 1440, 900],
  ['mobile-390', 390, 844],
] as const) {
  test(`screenshots ${label}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await page.goto('/admin/login');
    await page.locator('form[data-ready]').waitFor();
    await shoot(page, `${label}/00-login`);
    await loginAsAdmin(page, '/admin');
    for (const [name, path] of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await shoot(page, `${label}/${name}`);
    }
    // Results tabs, exclusion dialog, open sidebar/drawer, collapsed sidebar.
    await page.goto('/admin/results');
    await page.getByRole('tab', { name: 'A1–A6' }).click();
    await shoot(page, `${label}/02b-hasil-a1-a6`);
    await page.getByRole('tab', { name: 'A8–A10' }).click();
    await shoot(page, `${label}/02c-hasil-a8-a10`);
    await page.goto('/admin/responses');
    await page
      .getByRole('button', { name: /^Kecualikan respons/ })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({ path: `${OUT}/${label}/03b-respons-dialog.png` });
    await page.keyboard.press('Escape');
    const trigger = page.getByRole('banner').locator('[data-sidebar="trigger"]');
    await page.goto('/admin');
    await trigger.click();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `${OUT}/${label}/${width > 1000 ? '07-sidebar-ciut' : '07-drawer-menu'}.png`,
    });
    if (width > 1000) await trigger.click(); // expand again for the next run
  });
}
