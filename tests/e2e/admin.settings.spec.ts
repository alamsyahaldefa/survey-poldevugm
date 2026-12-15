// R-21: settings page saves every SurveySettings field (project "settings": runs alone, last).
import { expect, test } from '@playwright/test';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin } from './admin';

test.describe.configure({ mode: 'serial' });

test.afterAll(async () => {
  await withDb((db) =>
    db.query(
      `UPDATE survey_settings SET "isOpen" = true, "openAt" = NULL, "closeAt" = NULL,
       "pilotEnabled" = true, "randomizeA8A10" = false, "smallCellThreshold" = 10,
       "speedFlagSeconds" = 300, "totalPopulation" = 746 WHERE id = 1`,
    ),
  );
});

test('save all fields; schedule stored as WIB; audit row written', async ({ page }) => {
  await loginAsAdmin(page, '/admin/settings');
  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);

  await page.getByLabel('Acak urutan opsi A8–A10').check();
  await page.getByLabel('Jadwal buka (WIB)').fill('2027-01-05T08:00');
  await page.getByLabel('Jadwal tutup (WIB)').fill('2027-01-31T17:00');
  await page.getByLabel('Ambang n sel kecil').fill('12');
  await page.getByLabel('Ambang durasi sangat singkat (detik)').fill('240');
  await page.getByLabel('Total populasi pegawai').fill('800');
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.getByRole('status')).toHaveText(/Pengaturan tersimpan/);

  const row = (
    await withDb((db) =>
      db.query(
        `SELECT "isOpen", "openAt", "closeAt", "randomizeA8A10", "smallCellThreshold",
         "speedFlagSeconds", "totalPopulation" FROM survey_settings WHERE id = 1`,
      ),
    )
  ).rows[0];
  expect(row.openAt.toISOString()).toBe('2027-01-05T01:00:00.000Z');
  expect(row.closeAt.toISOString()).toBe('2027-01-31T10:00:00.000Z');
  expect(row).toMatchObject({
    isOpen: true,
    randomizeA8A10: true,
    smallCellThreshold: 12,
    speedFlagSeconds: 240,
    totalPopulation: 800,
  });
  const audit = await withDb((db) =>
    db.query(
      `SELECT detail FROM audit_log WHERE action = 'SETTINGS_UPDATE' ORDER BY id DESC LIMIT 1`,
    ),
  );
  expect(audit.rows[0].detail.changed).toEqual(
    expect.arrayContaining(['openAt', 'closeAt', 'randomizeA8A10', 'totalPopulation']),
  );

  // Reload shows the saved values.
  await page.reload();
  await expect(page.getByLabel('Jadwal buka (WIB)')).toHaveValue('2027-01-05T08:00');
  await expect(page.getByLabel('Total populasi pegawai')).toHaveValue('800');
});

test('invalid values: alert summary, focus on first field, nothing saved', async ({ page }) => {
  await loginAsAdmin(page, '/admin/settings');
  await page.getByLabel('Jadwal tutup (WIB)').fill('2027-01-01T08:00'); // before open
  await page.getByLabel('Ambang n sel kecil').fill('');
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  const alert = page.locator('form').getByRole('alert');
  await expect(alert).toContainText('Jadwal tutup harus sesudah jadwal buka.');
  await expect(alert).toContainText('Isi bilangan bulat 1–1000.');
  await expect(page.getByLabel('Jadwal tutup (WIB)')).toBeFocused();
  const row = (
    await withDb((db) => db.query('SELECT "smallCellThreshold" FROM survey_settings WHERE id = 1'))
  ).rows[0];
  expect(row.smallCellThreshold).toBe(12);
});

test('closing the survey takes effect on the respondent page', async ({ page }) => {
  await loginAsAdmin(page, '/admin/settings');
  await page.getByLabel('Survei dibuka').uncheck();
  await page.getByLabel('Jadwal buka (WIB)').fill('');
  await page.getByLabel('Jadwal tutup (WIB)').fill('');
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.getByRole('status')).toHaveText(/Pengaturan tersimpan/);
  await page.goto('/budayakementrans');
  await expect(page.locator('form')).toHaveCount(0);
});

test('opening the official survey asks for confirmation first', async ({ page }) => {
  const isOpen = async () =>
    (await withDb((db) => db.query('SELECT "isOpen" FROM survey_settings WHERE id = 1'))).rows[0]
      .isOpen as boolean;
  expect(await isOpen()).toBe(false); // closed by the previous test

  await loginAsAdmin(page, '/admin/settings');
  await page.getByLabel('Survei dibuka').check();
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Buka survei resmi?' });
  await expect(confirm).toBeVisible();
  await expectNoSeriousAxe(page);

  // Cancel: nothing saved; Esc-style close returns focus to the page.
  await confirm.getByRole('button', { name: 'Batal' }).click();
  await expect(confirm).toHaveCount(0);
  expect(await isOpen()).toBe(false);

  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await confirm.getByRole('button', { name: 'Ya, buka survei' }).click();
  await expect(page.getByRole('status')).toHaveText(/Pengaturan tersimpan/);
  expect(await isOpen()).toBe(true);
  // The sidebar status badge follows the saved state (router.refresh, no reload).
  await expect(page.getByRole('group', { name: 'Status survei' })).toContainText('Dibuka', {
    timeout: 15_000,
  });
});
