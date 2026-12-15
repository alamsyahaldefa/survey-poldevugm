// R-20: admin login, guard, CSRF and logout.
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { ADMIN_EMAIL, loginAsAdmin, openNav } from './admin';

test('unauthenticated: pages redirect to login, API answers 401', async ({ page, request }) => {
  await page.goto('/admin/settings');
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fsettings$/);
  await expect(page.getByRole('heading', { name: 'Masuk panel admin' })).toBeVisible();
  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);

  expect((await request.get('/api/admin/settings')).status()).toBe(401);
  expect((await request.put('/api/admin/settings', { data: {} })).status()).toBe(401);
  expect((await request.post('/api/admin/logout')).status()).toBe(401);
});

test('wrong password shows an alert and sets no cookie', async ({ page }) => {
  await page.goto('/admin/login');
  await page.locator('form[data-ready]').waitFor();
  await page.getByLabel('Email').fill('nobody@example.test');
  await page.getByLabel('Kata sandi').fill('wrong-password');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Email atau kata sandi salah.', {
    timeout: 30_000,
  });
  expect((await page.context().cookies()).find((c) => c.name === 'admin_session')).toBeUndefined();
});

test('login sets a hashed DB session and a HttpOnly/Secure/Lax cookie; logout removes both', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin/settings');
  const cookie = (await page.context().cookies()).find((c) => c.name === 'admin_session');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' });

  const rows = await withDb((db) =>
    db.query<{ id: string }>(
      'SELECT s.id FROM admin_sessions s JOIN admin_users u ON u.id = s."adminId" WHERE u.email = $1',
      [ADMIN_EMAIL],
    ),
  );
  const ids = rows.rows.map((r) => r.id);

  // R-26: the login is audited with the admin id only (no email, IP or password).
  const audit = await withDb((db) =>
    db.query(
      `SELECT a.detail FROM audit_log a JOIN admin_users u ON u.id = a."adminId"
       WHERE a.action = 'LOGIN' AND u.email = $1`,
      [ADMIN_EMAIL],
    ),
  );
  expect(audit.rowCount).toBeGreaterThan(0);
  expect(audit.rows.every((r) => JSON.stringify(r.detail) === '{}')).toBe(true);
  expect(ids.length).toBeGreaterThan(0);
  expect(ids).not.toContain(cookie!.value); // only the hash is stored
  expect(ids.every((id) => /^[0-9a-f]{64}$/.test(id))).toBe(true);

  // Logged-in user visiting the login form goes to the panel.
  await page.goto('/admin/login');
  await expect(page).toHaveURL(/\/admin$/);
  await expectNoSeriousAxe(page);

  await (await openNav(page)).getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await page.context().cookies()).find((c) => c.name === 'admin_session')).toBeUndefined();
  const left = await withDb((db) =>
    db.query('SELECT 1 FROM admin_sessions WHERE id = ANY($1)', [ids]),
  );
  // This test's session is gone (other parallel tests may hold their own).
  expect(left.rowCount).toBeLessThan(ids.length);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
});

test('mutations without a valid CSRF token are rejected (403)', async ({ page }) => {
  await loginAsAdmin(page);
  const api = page.request; // shares the session cookie
  const body = { data: {} };
  expect((await api.put('/api/admin/settings', body)).status()).toBe(403);
  expect(
    (
      await api.put('/api/admin/settings', { ...body, headers: { 'x-csrf-token': 'forged' } })
    ).status(),
  ).toBe(403);
  expect((await api.post('/api/admin/logout')).status()).toBe(403);
  // Reads need no token.
  expect((await api.get('/api/admin/settings')).status()).toBe(200);
});

test('after login: the hidden login route is out of the accessibility tree and holds no password', async ({
  page,
}) => {
  // Wrong password first: the field must be cleared after a failed attempt too.
  await page.goto('/admin/login?next=%2Fadmin%2Fsettings');
  await page.locator('form[data-ready]').waitFor();
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Kata sandi').fill('wrong-password-xyz');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Email atau kata sandi salah.', {
    timeout: 30_000,
  });
  await expect(page.getByLabel('Kata sandi')).toHaveValue('');

  await page.getByLabel('Kata sandi').fill('e2e-admin-password-123');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Pengaturan survei' })).toBeVisible();

  // Next 16 keeps the previous route mounted but hidden (React Activity).
  const dom = await page.evaluate(() => {
    const isHidden = (el: Element | null): boolean => {
      for (let e = el; e; e = e.parentElement) {
        if (e.hasAttribute('hidden') || e.hasAttribute('inert')) return true;
        if (getComputedStyle(e).display === 'none') return true;
      }
      return false;
    };
    const heading = [...document.querySelectorAll('h1, h2')].find(
      (h) => h.textContent === 'Masuk panel admin',
    );
    return {
      loginStillInDom: !!heading,
      loginHidden: heading ? isHidden(heading) : true,
      passwords: [...document.querySelectorAll<HTMLInputElement>('input[type=password]')].map(
        (i) => i.value,
      ),
    };
  });
  expect(dom.loginHidden).toBe(true); // display:none / hidden / inert, not opacity or visibility
  expect(dom.passwords.every((v) => v === '')).toBe(true);

  const tree = await page.locator('body').ariaSnapshot();
  expect(tree).not.toContain('Masuk panel admin');
  expect(tree).not.toContain('Kata sandi');
  await expect(page.getByRole('textbox', { name: 'Kata sandi' })).toHaveCount(0);
  await expectNoSeriousAxe(page);
});
