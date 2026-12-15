// R-24 response list. Project "settings" (alone, last): empties response tables and inserts
// known rows, including IP/UA in response_meta to prove they are never shown.
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { validAnswers } from '../unit/fixtures';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin, pickSelect } from './admin';

test.describe.configure({ mode: 'serial' });

const IP = '203.0.113.77';
const UA = 'SecretAgentBrowser/9.9';
const varied = () => ({ ...validAnswers(), A1_1: 1, A2_1: 1, A3_1: 1 }); // not straight

const ids = {
  dupA: randomUUID(),
  dupB: randomUUID(),
  speedy: randomUUID(),
  straight: randomUUID(),
  plain: randomUUID(),
};
const rows = [
  { id: ids.dupA, at: '2026-12-01T01:00:00Z', dur: 900, fp: 'same', answers: varied() },
  { id: ids.dupB, at: '2026-12-01T03:00:00Z', dur: 900, fp: 'same', answers: varied() },
  { id: ids.speedy, at: '2026-12-02T01:00:00Z', dur: 120, fp: 'f3', answers: varied() },
  { id: ids.straight, at: '2026-12-03T01:00:00Z', dur: 900, fp: 'f4', answers: validAnswers() },
  { id: ids.plain, at: '2026-12-04T16:30:00Z', dur: 900, fp: 'f5', answers: varied() },
];

test.beforeAll(() =>
  withDb(async (db) => {
    await db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY CASCADE');
    for (const r of rows) {
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "submittedAt", "durationSec",
           "pageTimes", answers, "dupFingerprint")
         VALUES ($1, 'OFFICIAL', 'V4', $2, $3, '{}', $4, $5)`,
        [r.id, r.at, r.dur, JSON.stringify(r.answers), r.fp],
      );
      await db.query(
        `INSERT INTO response_meta ("responseId", "ipAddress", "userAgent") VALUES ($1, $2, $3)`,
        [r.id, IP, UA],
      );
    }
  }),
);
test.afterAll(() =>
  withDb((db) => db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY')),
);

const rowOf = (page: Page, id: string) => page.locator(`tr[data-response-id="${id}"]`);
const flagsOf = (page: Page, id: string) =>
  rowOf(page, id).getByRole('list', { name: 'Penanda' }).getByRole('listitem');
const dialog = (page: Page) => page.getByRole('dialog');

test('table: WIB time, flags computed when read, newest first; never IP/UA', async ({ page }) => {
  await loginAsAdmin(page, '/admin/responses');
  await expect(page.getByText('5 respons · halaman 1 dari 1')).toBeVisible();

  await expect(rowOf(page, ids.plain).locator('td').first()).toHaveText('2026-12-04 23:30 WIB');
  await expect(flagsOf(page, ids.dupA)).toHaveText(['DUP']);
  await expect(flagsOf(page, ids.dupB)).toHaveText(['DUP']);
  await expect(flagsOf(page, ids.speedy)).toHaveText(['SPEED']);
  await expect(flagsOf(page, ids.straight)).toHaveText(['STRAIGHT']);
  await expect(flagsOf(page, ids.plain)).toHaveCount(0);
  const order = await page
    .locator('tr[data-response-id]')
    .evaluateAll((trs) => trs.map((t) => t.getAttribute('data-response-id')));
  expect(order[0]).toBe(ids.plain);

  const html = await page.content();
  expect(html).not.toContain(IP);
  expect(html).not.toContain(UA);
  expect(html).not.toContain('"same"');

  await pickSelect(page, 'Tampilkan', /^SPEED/);
  await page.getByRole('button', { name: 'Terapkan' }).click();
  await expect(page.locator('tr[data-response-id]')).toHaveCount(1);

  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await expectNoHorizontalScroll(page);
});

test('exclude and undo both require a reason; nothing is deleted; audited', async ({ page }) => {
  await loginAsAdmin(page, '/admin/responses');
  const row = rowOf(page, ids.speedy);
  await row.getByRole('button', { name: /^Kecualikan respons/ }).click();
  const reason = dialog(page).getByLabel(/Alasan pengecualian/);
  await expect(reason).toBeFocused();

  await dialog(page).getByRole('button', { name: 'Kecualikan', exact: true }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('Alasan wajib diisi');
  await expect(reason).toBeFocused();

  await reason.fill('Durasi tidak wajar, uji internal');
  await dialog(page).getByRole('button', { name: 'Kecualikan', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText(/^Respons [0-9a-f]{8} dikecualikan\.$/)).toBeVisible(); // toast
  await expect(row.getByText('Dikecualikan')).toBeVisible();
  await expect(row.getByText('Durasi tidak wajar, uji internal')).toBeVisible();

  const db1 = await withDb((db) =>
    db.query('SELECT excluded, "excludedReason" FROM responses WHERE id = $1', [ids.speedy]),
  );
  expect(db1.rows[0]).toEqual({
    excluded: true,
    excludedReason: 'Durasi tidak wajar, uji internal',
  });

  await row.getByRole('button', { name: /^Batalkan pengecualian respons/ }).click();
  await dialog(page).getByRole('button', { name: 'Batalkan pengecualian', exact: true }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('Alasan wajib diisi');
  await dialog(page)
    .getByLabel(/Alasan membatalkan pengecualian/)
    .fill('Salah tandai, durasi wajar');
  await dialog(page).getByRole('button', { name: 'Batalkan pengecualian', exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row.getByText('Dihitung')).toBeVisible();

  const after = await withDb(async (db) => ({
    count: (await db.query('SELECT count(*)::int n FROM responses')).rows[0].n,
    row: (
      await db.query('SELECT excluded, "excludedReason" FROM responses WHERE id = $1', [ids.speedy])
    ).rows[0],
    audit: (
      await db.query(
        `SELECT action, detail FROM audit_log WHERE action IN ('EXCLUDE','INCLUDE') ORDER BY id`,
      )
    ).rows,
  }));
  expect(after.count).toBe(5);
  expect(after.row).toEqual({ excluded: false, excludedReason: null });
  expect(after.audit.slice(-2)).toEqual([
    {
      action: 'EXCLUDE',
      detail: { responseId: ids.speedy, reason: 'Durasi tidak wajar, uji internal' },
    },
    { action: 'INCLUDE', detail: { responseId: ids.speedy, reason: 'Salah tandai, durasi wajar' } },
  ]);
});

test('API: reason required, unknown id 404, CSRF enforced', async ({ page }) => {
  await loginAsAdmin(page, '/admin/responses');
  // Capture the page's CSRF header from a real UI request, and stop that request.
  let csrf = '';
  await page.route('**/api/admin/responses/**', (route) => {
    csrf = route.request().headers()['x-csrf-token'] ?? '';
    return route.abort();
  });
  const row = rowOf(page, ids.plain);
  await row.getByRole('button', { name: /^Kecualikan respons/ }).click();
  await dialog(page)
    .getByLabel(/Alasan pengecualian/)
    .fill('Hanya untuk menangkap token');
  await dialog(page).getByRole('button', { name: 'Kecualikan', exact: true }).click();
  await expect.poll(() => csrf).not.toBe('');
  await page.unroute('**/api/admin/responses/**');

  const api = page.request;
  const headers = { 'x-csrf-token': csrf };
  const url = `/api/admin/responses/${ids.plain}`;
  expect(
    (await api.patch(url, { data: { excluded: true, reason: 'Alasan cukup' } })).status(),
  ).toBe(403);
  expect((await api.patch(url, { headers, data: { excluded: true } })).status()).toBe(422);
  expect(
    (await api.patch(url, { headers, data: { excluded: false, reason: '   ' } })).status(),
  ).toBe(422);
  expect(
    (
      await api.patch(`/api/admin/responses/${randomUUID()}`, {
        headers,
        data: { excluded: true, reason: 'Alasan cukup' },
      })
    ).status(),
  ).toBe(404);
  expect((await api.delete(url, { headers })).status()).toBe(405); // never deleted
  const still = await withDb((db) =>
    db.query('SELECT excluded FROM responses WHERE id = $1', [ids.plain]),
  );
  expect(still.rows[0].excluded).toBe(false);
});
