// Bagian IV OCAI (R-09) at 360×740 and 1280×800: opening screen, one aspect rejected then
// accepted, running totals (text + icon, aria-live, sticky), "Lihat petunjuk", axe.
import { expect, test, type Page } from '@playwright/test';
import {
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  expectSection,
  fillCurrentStep,
  form,
  gotoDiagnosis,
  next,
  trackApiCalls,
  ui,
  v4,
} from './helpers';

const CULTURE_NAMES = /\b(Clan|Adhocracy|Market|Hierarchy)\b/i;
const CUR = v4.ocaiColumns.CUR;
const PREF = v4.ocaiColumns.PREF;
const cell = (page: Page, code: string, col: string) =>
  form(page).getByRole('textbox', { name: `${code} ${col}`, exact: true });

async function fillColumn(page: Page, aspect: number, col: string, values: string[]) {
  for (const [i, l] of ['A', 'B', 'C', 'D'].entries()) {
    await cell(page, `${aspect}${l}`, col).fill(values[i]);
  }
}

/** From a fresh page to the Bagian IV opening screen. */
async function gotoOcaiIntro(page: Page) {
  await gotoDiagnosis(page);
  for (let s = 2; s <= 6; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
}

test('OCAI opening screen shows all V4 guidance and passes axe', async ({ page }) => {
  await gotoOcaiIntro(page);
  await expect(page.getByText(v4.ocaiPurpose, { exact: true })).toBeVisible();
  const rules = form(page).locator('ol.ocai-rules > li');
  await expect(rules).toHaveText(v4.ocaiIntro);

  const ex = v4.ocaiExample;
  const table = form(page).getByRole('table', { name: ex.heading });
  await expect(table).toBeVisible();
  for (const c of ex.columns)
    await expect(table.getByRole('columnheader', { name: c })).toBeVisible();
  for (const [code, text, cur, pref] of ex.rows) {
    await expect(table.getByRole('row', { name: `${code} ${text} ${cur} ${pref}` })).toBeVisible();
  }
  await expect(
    table.getByRole('row', { name: `${ui.ocaiTotal.label} ${ex.total[0]} ${ex.total[1]}` }),
  ).toBeVisible();
  await expect(page.getByText(ex.explanation, { exact: true })).toBeVisible();
  await expect(page.getByText(v4.ocaiHelp, { exact: true })).toBeVisible();

  // Aspect inputs are not on the opening screen; no culture names anywhere.
  await expect(form(page).getByRole('textbox')).toHaveCount(0);
  expect(await page.content()).not.toMatch(CULTURE_NAMES);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});

test('aspect 1: wrong input is rejected, correct input continues', async ({ page }, info) => {
  await gotoOcaiIntro(page);
  const calls = trackApiCalls(page);
  await next(page);

  const dim = v4.dims[0];
  await expect(
    form(page).getByRole('heading', { level: 3, name: `1. ${dim.title}` }),
  ).toBeVisible();
  await expect(page.getByText(v4.ocaiPageInstruction, { exact: true })).toBeVisible();
  // Statements A–D in V4 order, boxes empty (nothing pre-filled), no guide link on aspect 1.
  await expect(form(page).locator('.ocai-stmt')).toHaveText(
    dim.items.map((text, i) => `1${'ABCD'[i]} ${text}`),
  );
  for (const l of 'ABCD') {
    await expect(cell(page, `1${l}`, CUR)).toHaveValue('');
    await expect(cell(page, `1${l}`, PREF)).toHaveValue('');
  }
  await expect(page.getByRole('button', { name: ui.nav.showGuide })).toHaveCount(0);

  const totals = form(page).locator('.ocai-totals');
  await expect(totals).toHaveAttribute('aria-live', 'polite');
  await expect(totals).toContainText('0 / 100 — kurang 100');
  if (info.project.name === 'mobile-360') {
    await expect(totals).toHaveCSS('position', 'sticky');
    await expect(totals).toBeInViewport();
  }
  await expectNoSeriousAxe(page);

  // 1) Empty → rejected; focus on the first box.
  await next(page);
  await expect(form(page).getByRole('alert')).toBeVisible();
  await expect(cell(page, '1A', CUR)).toBeFocused();
  await expect(
    form(page).getByRole('heading', { level: 3, name: `1. ${dim.title}` }),
  ).toBeVisible();

  // 2) Running total in text + icon; sum ≠ 100 rejected.
  await fillColumn(page, 1, CUR, ['40', '10', '20', '35']);
  await fillColumn(page, 1, PREF, ['25', '25', '30', '20']);
  await expect(totals).toContainText('105 / 100 — lebih 5');
  await expect(totals).toContainText('100 / 100 — sudah tepat');
  await expect(totals.locator('.ocai-total-icon')).toHaveText(['↓', '✓']);
  await next(page);
  await expect(form(page).getByRole('alert')).toContainText(ui.errors.ocaiSum);
  await expect(cell(page, '1A', CUR)).toBeFocused();

  // 3) Decimal → whole-number message.
  await cell(page, '1D', CUR).fill('4.5');
  await next(page);
  await expect(form(page).getByRole('alert')).toContainText(ui.errors.ocaiInteger);
  await expect(cell(page, '1D', CUR)).toBeFocused();

  // 4) Clearing a box keeps it empty (never 0).
  await cell(page, '1D', CUR).fill('');
  await expect(cell(page, '1D', CUR)).toHaveValue('');
  await expect(totals).toContainText('70 / 100 — kurang 30');

  // 5) Valid: 0 allowed, PREF identical to CUR → continues with no warning.
  await fillColumn(page, 1, CUR, ['0', '50', '20', '30']);
  await fillColumn(page, 1, PREF, ['0', '50', '20', '30']);
  await expect(totals).not.toContainText('kurang');
  await next(page);
  await expect(
    form(page).getByRole('heading', { level: 3, name: `2. ${v4.dims[1].title}` }),
  ).toBeVisible();
  await expect(form(page).getByRole('alert')).toHaveCount(0);

  // Aspect 2: "Lihat petunjuk" reopens the guide.
  const toggle = page.getByRole('button', { name: ui.nav.showGuide });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.getByRole('button', { name: ui.nav.hideGuide })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(form(page).getByRole('table', { name: v4.ocaiExample.heading })).toBeVisible();

  expect(await page.content()).not.toMatch(CULTURE_NAMES);
  // The anonymous start counter (mode only) is the one allowed call before submit.
  expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});

test('reflow at 320 px: no horizontal scroll on OCAI screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoOcaiIntro(page);
  await expectNoHorizontalScroll(page);
  await next(page);
  await expect(cell(page, '1A', CUR)).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test('no accidental changes: wheel ignored, arrows step by 1, "e", "+", "," rejected', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'mouse.wheel is not supported in mobile WebKit');
  await gotoOcaiIntro(page);
  await next(page);
  const a = cell(page, '1A', CUR);

  // Mouse wheel / trackpad over a focused box never changes it.
  await a.fill('40');
  await a.hover();
  await page.mouse.wheel(0, 300);
  await page.mouse.wheel(0, -300);
  await expect(a).toHaveValue('40');

  // Arrow keys step by 1 (bounded); an empty box stays empty.
  await a.press('ArrowUp');
  await expect(a).toHaveValue('41');
  await a.press('ArrowDown');
  await a.press('ArrowDown');
  await expect(a).toHaveValue('39');
  const b = cell(page, '1B', CUR);
  await b.press('ArrowUp');
  await expect(b).toHaveValue('');

  // Characters a number field would accept are kept visible and rejected as non-integers.
  // Everything else is valid, so 1B Aktual is the first (and only) invalid box.
  await fillColumn(page, 1, PREF, ['25', '25', '30', '20']);
  await cell(page, '1C', CUR).fill('20');
  await cell(page, '1D', CUR).fill('30');
  for (const bad of ['e', '+5', '4,5']) {
    await b.fill(bad);
    await expect(b).toHaveValue(bad);
    await next(page);
    await expect(form(page).getByRole('alert')).toContainText(ui.errors.ocaiInteger);
    await expect(b).toBeFocused();
  }
});
