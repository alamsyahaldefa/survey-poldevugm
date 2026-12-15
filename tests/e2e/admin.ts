// Test-only admin account, created by scripts/e2e-server.mjs in the _test database.
import { expect, type Locator, type Page } from '@playwright/test';

export const ADMIN_EMAIL = 'e2e-admin@example.test';
export const ADMIN_PASSWORD = 'e2e-admin-password-123';

export async function loginAsAdmin(page: Page, next = '/admin') {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.locator('form[data-ready]').waitFor();
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Kata sandi').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Masuk' }).click();
  // First hit compiles the login route and the target page in `next dev`; Argon2 adds ~0.1 s.
  await expect(page).toHaveURL(new RegExp(`${next}$`), { timeout: 30_000 });
  // The panel shell is up (sidebar trigger in the topbar; the sidebar itself is a closed
  // drawer below 1024 px, so "Keluar" is not always visible).
  await expect(page.getByRole('banner').locator('[data-sidebar="trigger"]')).toBeVisible({
    timeout: 30_000,
  });
}

/** Opens the drawer when the sidebar is collapsed into one (< 1024 px). */
export async function openNav(page: Page): Promise<Locator> {
  const trigger = page.getByRole('banner').locator('[data-sidebar="trigger"]');
  if ((await trigger.getAttribute('aria-label')) === 'Buka menu') {
    await trigger.click();
    return page.getByRole('dialog', { name: 'Menu admin' });
  }
  return page.getByRole('complementary', { name: 'Menu admin' });
}

/** Chooses an option in a labelled Radix Select (combobox → listbox → option). */
export async function pickSelect(page: Page, label: string | RegExp, option: string | RegExp) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

/** Headline number of one KPI card (role="group" named by its label). */
export function kpi(page: Page, label: string): Locator {
  return page.getByRole('group', { name: label, exact: true }).locator('[data-kpi-value]');
}
