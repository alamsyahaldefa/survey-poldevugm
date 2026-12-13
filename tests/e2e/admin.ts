// Test-only admin account, created by scripts/e2e-server.mjs in the _test database.
import { expect, type Page } from '@playwright/test';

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
  await expect(page.getByRole('button', { name: 'Keluar' })).toBeVisible();
}
