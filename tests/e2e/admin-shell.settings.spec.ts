// Admin shell: sidebar navigation (aria-current), collapse remembered in localStorage, drawer
// below 1024 px (focus trap, Esc, closes after a choice), keyboard order, and an axe sweep of
// every admin page at desktop and phone widths. Project "settings" (alone, last).
import { expect, test, type Page } from '@playwright/test';
import { audit, expectNoHorizontalScroll, expectNoSeriousAxe } from './helpers';
import { loginAsAdmin } from './admin';
import { clearSample, seedSample } from './admin-seed';

test.describe.configure({ mode: 'serial' });
test.beforeAll(() => seedSample(14, 4));
test.afterAll(clearSample);

const PAGES = [
  { path: '/admin', label: 'Pemantauan' },
  { path: '/admin/results', label: 'Hasil' },
  { path: '/admin/responses', label: 'Respons' },
  { path: '/admin/pilot', label: 'Pilot' },
  { path: '/admin/export', label: 'Ekspor' },
  { path: '/admin/settings', label: 'Pengaturan' },
];

const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Menu admin' });
const trigger = (page: Page) => page.getByRole('banner').locator('[data-sidebar="trigger"]');

test('desktop: every page reachable from the sidebar; active item marked; no old top nav', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin');
  const nav = sidebar(page).getByRole('navigation', { name: 'Menu admin' });
  await expect(nav.getByRole('group', { name: 'Survei' }).getByRole('link')).toHaveText([
    'Pemantauan',
    'Hasil',
    'Respons',
    'Pilot',
  ]);
  await expect(nav.getByRole('group', { name: 'Data & sistem' }).getByRole('link')).toHaveText([
    'Ekspor',
    'Pengaturan',
  ]);
  // Navigation only in the sidebar: the topbar holds the toggle and the breadcrumb.
  await expect(page.getByRole('banner').getByRole('link', { name: 'Hasil' })).toHaveCount(0);

  for (const p of PAGES) {
    await nav.getByRole('link', { name: p.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${p.path}$`), { timeout: 30_000 });
    await expect(nav.locator('[aria-current="page"]')).toHaveText(p.label);
    await expect(
      page.getByRole('navigation', { name: 'Breadcrumb' }).locator('[aria-current="page"]'),
    ).toHaveText(p.label);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  }
  await expect(sidebar(page).getByRole('group', { name: 'Status survei' })).toBeVisible();
  await expect(sidebar(page).getByText('e2e-admin@example.test')).toBeVisible();
});

test('desktop: collapse to icons (tooltip with the name), remembered after reload', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin');
  await expect(trigger(page)).toHaveAttribute('aria-label', 'Ciutkan menu');
  await trigger(page).click();
  await expect(trigger(page)).toHaveAttribute('aria-label', 'Bentangkan menu');
  expect(await page.evaluate(() => localStorage.getItem('admin.sidebar'))).toBe('collapsed');
  const box = await sidebar(page).boundingBox();
  expect(box!.width).toBeLessThan(80);

  // Icon-only links keep their name (sr-only text) and show it in a tooltip on hover/focus.
  const results = sidebar(page).getByRole('link', { name: 'Hasil', exact: true });
  await results.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Hasil');
  await expectNoSeriousAxe(page);

  await page.reload();
  await expect(trigger(page)).toHaveAttribute('aria-label', 'Bentangkan menu');
  await trigger(page).click();
  await expect(trigger(page)).toHaveAttribute('aria-label', 'Ciutkan menu');
  expect((await sidebar(page).boundingBox())!.width).toBeGreaterThan(200);
});

test('keyboard: skip-free tab order sidebar → topbar → content; Enter follows a link', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin/settings');
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await page.keyboard.press('Tab'); // logo link
  await expect(sidebar(page).getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sidebar(page).getByRole('link', { name: 'Pemantauan' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/admin\/results$/, { timeout: 30_000 });
});

test('below 1024 px: drawer with focus trap, Esc, closes after choosing a page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsAdmin(page, '/admin');
  await expect(sidebar(page)).toHaveCount(0);
  await expect(trigger(page)).toHaveAttribute('aria-label', 'Buka menu');
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false');

  await trigger(page).click();
  const drawer = page.getByRole('dialog', { name: 'Menu admin' });
  await expect(drawer).toBeVisible();
  await expectNoSeriousAxe(page);
  // Focus stays inside while open.
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    expect(await drawer.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(trigger(page)).toBeFocused();

  await trigger(page).click();
  await drawer.getByRole('link', { name: 'Respons', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/responses$/, { timeout: 30_000 });
  await expect(drawer).toHaveCount(0);
  await expectNoHorizontalScroll(page);
});

for (const width of [1280, 360]) {
  test(`axe + reflow + 44 px targets on every admin page at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 1000 ? 800 : 740 });
    await loginAsAdmin(page, '/admin');
    for (const p of PAGES) {
      await page.goto(p.path);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await audit(page, `${p.label} @ ${width}`);
    }
    await page.goto('/admin/responses');
    await page
      .getByRole('button', { name: /^Kecualikan respons/ })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await audit(page, `exclusion dialog @ ${width}`);
  });
}

test('login page: axe at 1280 and 360 px', async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/admin/login');
    await page.locator('form[data-ready]').waitFor();
    await audit(page, `login @ ${width}`);
  }
});
