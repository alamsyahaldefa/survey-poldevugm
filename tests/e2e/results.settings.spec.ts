// R-23 results. Project "settings" (alone, last): empties the response tables and inserts
// known rows, so the OCAI numbers below are the hand-computed fixture values.
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { a7Item, demoItems, matrices, multiItems } from '../../src/lib/instrument';
import { validAnswers } from '../unit/fixtures';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin, pickSelect } from './admin';

test.describe.configure({ mode: 'serial' });

// Same fixture as tests/unit/scoring.test.ts: CUR per aspect varies, PREF 25 everywhere.
const R1_CUR = [
  [40, 30, 20, 10],
  [25, 25, 25, 25],
  [10, 20, 30, 40],
  [50, 0, 25, 25],
  [30, 30, 30, 10],
  [0, 100, 0, 0],
];
function r1() {
  const a = validAnswers();
  R1_CUR.forEach((row, i) =>
    row.forEach((v, j) => {
      a[`OCAI_${i + 1}${'ABCD'[j]}_CUR`] = v;
      a[`OCAI_${i + 1}${'ABCD'[j]}_PREF`] = 25;
    }),
  );
  return { ...a, D1: 1 };
}

const ROWS = [
  { mode: 'OFFICIAL', answers: r1(), excluded: false },
  { mode: 'OFFICIAL', answers: { ...validAnswers(), D1: 2 }, excluded: false },
  { mode: 'OFFICIAL', answers: { ...validAnswers(), D1: 2 }, excluded: true },
  { mode: 'PILOT', answers: validAnswers('PILOT'), excluded: false },
];

test.beforeAll(() =>
  withDb(async (db) => {
    await db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY CASCADE');
    for (const r of ROWS) {
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "durationSec", "pageTimes",
           answers, excluded, "dupFingerprint")
         VALUES ($1, $2, 'V4', 900, '{}', $3, $4, 'e2e')`,
        [randomUUID(), r.mode, JSON.stringify(r.answers), r.excluded],
      );
    }
  }),
);
test.afterAll(() =>
  withDb((db) => db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY')),
);

const overall = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Rata-rata seluruh aspek (1–6)' });

test('OCAI: hand-computed means, 2 decimals, relative-emphasis label; n on every card', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin/results');
  await expect(page.getByRole('heading', { name: 'Skor OCAI — penekanan relatif' })).toBeVisible();
  await expect(page.getByText('bukan persentase pegawai').first()).toBeVisible();

  // Official, not excluded: r1 + one validAnswers. Clan CUR = (155/6 + 40)/2 = 32,92.
  const clan = overall(page).getByRole('row', { name: /^Clan/ }).locator('td');
  await expect(clan).toHaveText(['32,92', '25,00', '↓ −7,92']);
  const adhocracy = overall(page)
    .getByRole('row', { name: /^Adhocracy/ })
    .locator('td');
  await expect(adhocracy).toHaveText(['22,08', '25,00', '↑ +2,92']);

  // Every card: n = 2 and the small-cell warning (n < 10). Cards sit in tabs: OCAI, A1–A6,
  // A7, A8–A10 (inactive panels are not rendered).
  await expect(page.getByRole('main').getByText('n = 2', { exact: true }).first()).toBeVisible();
  const tabs = await page.getByRole('tablist', { name: 'Bagian hasil' }).getByRole('tab').all();
  expect(tabs).toHaveLength(4);
  const titles: string[] = [];
  for (const tab of tabs) {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const cards = page.getByRole('tabpanel').locator('[data-slot="card"][role="region"]');
    titles.push(...(await cards.locator('[data-slot="card-title"]').allTextContents()));
    for (const card of await cards.all()) {
      await expect(card.getByText('n = 2', { exact: true }).first()).toBeVisible();
      await expect(card.getByRole('note').filter({ hasText: 'n <' })).toContainText('n < 10');
    }
    if ((await tab.textContent()) === 'A8–A10') {
      // A8: % of valid respondents; the fixture picks 1, 4 and 12 → 100% each, total > 100%.
      const a8 = page.getByRole('region', { name: 'Peringkat A8' });
      await expect(a8.getByRole('row').nth(1).locator('td').last()).toHaveText('100,0%');
    }
    await expectNoSeriousAxe(page);
  }
  expect(titles).toEqual([
    'Skor OCAI — penekanan relatif',
    ...matrices.map((m) => m.title),
    a7Item.title,
    ...multiItems.map((m) => m.title),
  ]);
  await tabs[0].click();

  await expectNoSeriousAxe(page);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.reload();
  await expect(overall(page)).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test('filters: D1 narrows n; pilot mode; D9 outside D8 is ignored', async ({ page }) => {
  await loginAsAdmin(page, '/admin/results');
  const d1 = demoItems.find((i) => i.key === 'D1')!;
  await pickSelect(page, d1.title, d1.options.find((o) => o.code === 2)!.label);
  await page.getByRole('button', { name: 'Terapkan' }).click();
  await expect(page).toHaveURL(/D1=2/);
  await expect(page.getByRole('main').getByText('n = 1', { exact: true }).first()).toBeVisible();
  await expect(overall(page).getByRole('row', { name: /^Clan/ }).locator('td').first()).toHaveText(
    '40,00',
  );

  await page.goto('/admin/results?mode=PILOT');
  await expect(page.getByRole('main').getByText('n = 1', { exact: true }).first()).toBeVisible();

  await page.goto('/admin/results?D8=2&D9=105');
  await expect(page.getByText('filter D9 diabaikan')).toBeVisible();
});
