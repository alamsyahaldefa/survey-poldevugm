// R-23 results. Project "settings" (alone, last): empties the response tables and inserts
// known rows, so the OCAI numbers below are the hand-computed fixture values.
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { a7Item, demoItems, matrices, multiItems } from '../../src/lib/instrument';
import { setOcai, validAnswers, validAnswersV4 } from '../unit/fixtures';
import { expectNoHorizontalScroll, expectNoSeriousAxe, withDb } from './helpers';
import { loginAsAdmin, pickSelect } from './admin';

test.describe.configure({ mode: 'serial' });

// V5 fixture r1: EKS varies per aspect, EXP 5 everywhere. Hand-computed with the prototype
// sample (r2 = validAnswers): Clan EKS (28/6 + 39/6)/2 = 5,58; EXP (5 + 49/6)/2 = 6,58.
const R1_EKS: [number, number, number, number][] = [
  [10, 1, 5, 4],
  [5, 5, 5, 5],
  [1, 2, 3, 4],
  [8, 2, 6, 4],
  [3, 3, 3, 1],
  [1, 10, 1, 1],
];
const FIVES = Array.from({ length: 6 }, () => [5, 5, 5, 5] as [number, number, number, number]);
function r1() {
  return { ...setOcai(validAnswers(), R1_EKS, FIVES), D1: 1 };
}

const ROWS = [
  { mode: 'OFFICIAL', version: 'V5', answers: r1(), excluded: false },
  { mode: 'OFFICIAL', version: 'V5', answers: { ...validAnswers(), D1: 2 }, excluded: false },
  { mode: 'OFFICIAL', version: 'V5', answers: { ...validAnswers(), D1: 2 }, excluded: true },
  { mode: 'PILOT', version: 'V5', answers: validAnswers('PILOT'), excluded: false },
  // A stored V4 response: never part of a V5 aggregate.
  { mode: 'OFFICIAL', version: 'V4', answers: { ...validAnswersV4(), D1: 1 }, excluded: false },
];

test.beforeAll(() =>
  withDb(async (db) => {
    await db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY CASCADE');
    for (const r of ROWS) {
      await db.query(
        `INSERT INTO responses (id, mode, "instrumentVersion", "durationSec", "pageTimes",
           answers, excluded, "dupFingerprint")
         VALUES ($1, $2, $5, 900, '{}', $3, $4, 'e2e')`,
        [randomUUID(), r.mode, JSON.stringify(r.answers), r.excluded, r.version],
      );
    }
  }),
);
test.afterAll(() =>
  withDb((db) => db.query('TRUNCATE response_meta, responses, consent_declines RESTART IDENTITY')),
);

const overall = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Rata-rata seluruh aspek (1–6)' });

const V5_TITLE = 'Skor OCAI V5 — Skor absolut 1–10';

test('OCAI V5: hand-computed means, 2 decimals, required note; n on every card', async ({
  page,
}) => {
  await loginAsAdmin(page, '/admin/results');
  await expect(page.getByRole('heading', { name: V5_TITLE })).toBeVisible();
  await expect(
    page.getByText(
      'Skor independen 1–10; profil relatif adalah normalisasi deskriptif, bukan skor ipsatif OCAI standar.',
    ),
  ).toBeVisible();

  // Official V5, not excluded: r1 + one sample. The V4 row is not counted (n = 2).
  const clan = overall(page).getByRole('row', { name: /^Clan/ }).locator('td');
  await expect(clan).toHaveText(['5,58', '6,58', '↑ +1,00']);
  const adhocracy = overall(page)
    .getByRole('row', { name: /^Adhocracy/ })
    .locator('td');
  await expect(adhocracy).toHaveText(['4,33', '6,67', '↑ +2,33']);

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
    V5_TITLE,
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
    '6,50',
  );

  await page.goto('/admin/results?mode=PILOT');
  await expect(page.getByRole('main').getByText('n = 1', { exact: true }).first()).toBeVisible();

  await page.goto('/admin/results?D8=2&D9=105');
  await expect(page.getByText('filter D9 diabaikan')).toBeVisible();
});

test('V5 relative profile view and V4 kept apart', async ({ page }) => {
  await loginAsAdmin(page, '/admin/results');
  await page.getByRole('link', { name: 'Profil relatif 0–100' }).click();
  await expect(page).toHaveURL(/view=rel/);
  await expect(page.getByRole('heading', { name: 'Skor OCAI V5 — Profil relatif 0–100' })).toBeVisible();
  // Clan EKS_REL: r1 27,1154…, sample 25,3590… → mean 26,24.
  await expect(overall(page).getByRole('row', { name: /^Clan/ }).locator('td').first()).toHaveText(
    '26,24',
  );
  await expect(page.getByRole('link', { name: 'Profil relatif 0–100' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expectNoSeriousAxe(page);

  await page.goto('/admin/results?version=V4');
  await expect(page.getByRole('heading', { name: 'Skor OCAI V4 — penekanan relatif' })).toBeVisible();
  await expect(page.getByRole('main').getByText('n = 1', { exact: true }).first()).toBeVisible();
  await expect(overall(page).getByRole('row', { name: /^Clan/ }).locator('td')).toHaveText([
    '40,00',
    '25,00',
    '↓ −15,00',
  ]);
  await expect(page.getByRole('link', { name: 'Profil relatif 0–100' })).toHaveCount(0);
});
