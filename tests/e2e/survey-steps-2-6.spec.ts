// Steps 2–6, Bagian III (R-06, R-07, R-08, R-04) at 360×740 and 1280×800, plus the lazy
// Bagian IV chunk failing offline (PRD §8).
import { expect, test, type Page } from '@playwright/test';
import {
  back,
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  expectSection,
  fillDemo,
  fillCurrentStep,
  form,
  gotoDiagnosis,
  next,
  trackApiCalls,
  ui,
  q,
  openSurvey,
} from './helpers';

const EXCLUSIVE_MARK = '(pilihan tunggal)';
const multi = (key: 'A8' | 'A9' | 'A10') => {
  const options = q.qs[key].options;
  return {
    title: q.qs[key].title,
    options,
    exclusive: options.find((o) => o.endsWith(EXCLUSIVE_MARK))!,
    other: options.find((o) => o === 'Lainnya:')!,
  };
};
const group = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const box = (page: Page, groupName: string, label: string) =>
  group(page, groupName).getByRole('checkbox', { name: label, exact: true });

async function advanceTo(page: Page, step: number) {
  // From step 2: answer each page with first options and continue.
  for (let s = 2; s < step; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
}

test('steps 2–6 show V4 text, pass axe, and need no network', async ({ page }) => {
  const calls = trackApiCalls(page);
  await gotoDiagnosis(page);
  const pages: string[][] = [
    ['A1', 'A2'],
    ['A3', 'A4'],
    ['A5', 'A6'],
    ['A7', 'A8'],
    ['A9', 'A10'],
  ];
  for (const items of pages) {
    await expectSection(page, 2);
    await expect(page.getByText(q.diagIntro, { exact: true })).toBeVisible();
    for (const key of items) {
      if (key in q.matrices) {
        const m = q.matrices[key as keyof typeof q.matrices];
        await expect(form(page).getByRole('heading', { level: 3, name: m.title })).toBeVisible();
        await expect(page.getByText(m.prompt, { exact: true })).toBeVisible();
        // Scale key "1 = …; 2 = …" built from the V4 labels.
        const scaleKey = m.options.map((o, i) => `${i + 1} = ${o}`).join('; ');
        await expect(page.getByText(scaleKey, { exact: true })).toBeVisible();
        for (const row of m.rows) {
          await expect(group(page, row).getByRole('radio')).toHaveCount(m.options.length);
        }
      } else {
        const item = q.qs[key as 'A7' | 'A8' | 'A9' | 'A10'];
        await expect(group(page, item.title)).toBeVisible();
        await expect(page.getByText(item.prompt, { exact: true })).toBeVisible();
        if ('instruction' in item) {
          await expect(
            group(page, item.title).getByText(item.instruction as string, { exact: true }),
          ).toBeVisible();
        }
      }
    }
    await expectNoHorizontalScroll(page);
    await expectNoSeriousAxe(page);
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
  // The anonymous start counter (mode only) is the one allowed call before submit.
  expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]);
});

test('matrix: table on desktop, cards with full labels on phone; touch ≥ 44 px', async ({
  page,
}) => {
  await gotoDiagnosis(page);
  const m = q.matrices.A1;
  const row = group(page, m.rows[0]);
  const isPhone = page.viewportSize()!.width < 640;
  const head = form(page).locator('.matrix-head').first();
  const firstLabel = row.getByText(m.options[0], { exact: true });

  if (isPhone) {
    await expect(head).toBeHidden();
    await expect(firstLabel).toBeVisible();
  } else {
    await expect(head).toBeVisible();
    // Visually hidden (1×1 px clip) but still the radio's accessible name.
    const size = (await firstLabel.boundingBox())!;
    expect(size.width).toBeLessThanOrEqual(1);
    expect(size.height).toBeLessThanOrEqual(1);
  }
  // Accessible name is always the full V4 label.
  await expect(row.getByRole('radio', { name: m.options[0], exact: true })).toHaveCount(1);

  for (const opt of await row.locator('label').all()) {
    const b = (await opt.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
  }
});

test('matrix: unanswered rows are reported per statement and focused', async ({ page }) => {
  await gotoDiagnosis(page);
  const m = q.matrices.A1;
  await group(page, m.rows[0]).getByRole('radio').first().check();
  await next(page);
  const alert = form(page).getByRole('alert');
  await expect(alert).toContainText(m.rows[1]);
  await expect(alert).not.toContainText(m.rows[0]);
  await expect(group(page, m.rows[1])).toContainText(ui.errors.requiredRow);
  await expect(group(page, m.rows[1]).getByRole('radio').first()).toBeFocused();
  await expectNoSeriousAxe(page);
});

test('A8: max three, exclusive option, "Lainnya" text (R-08)', async ({ page }) => {
  await gotoDiagnosis(page);
  await advanceTo(page, 5);
  await expect(group(page, q.qs.A7.title)).toBeVisible();
  const a8 = multi('A8');

  // Max three: the 4th choice is refused with a message.
  for (const o of a8.options.slice(0, 3)) await box(page, a8.title, o).check();
  await box(page, a8.title, a8.options[3]).click();
  await expect(box(page, a8.title, a8.options[3])).not.toBeChecked();
  await expect(group(page, a8.title)).toContainText(ui.errors.maxSelect);

  // Exclusive option clears the others…
  await box(page, a8.title, a8.exclusive).check();
  await expect(group(page, a8.title).getByRole('checkbox', { checked: true })).toHaveCount(1);
  await expect(box(page, a8.title, a8.exclusive)).toBeChecked();
  // …and any other option clears the exclusive one.
  await box(page, a8.title, a8.options[0]).check();
  await expect(box(page, a8.title, a8.exclusive)).not.toBeChecked();
  await expect(group(page, a8.title).getByRole('checkbox', { checked: true })).toHaveCount(1);

  // "Lainnya" requires text; error focuses the text box.
  await box(page, a8.title, a8.other).check();
  const text = page.getByRole('textbox', { name: ui.other.label });
  await expect(text).toBeVisible();
  await group(page, q.qs.A7.title).getByRole('radio').first().check();
  await next(page);
  await expect(form(page).getByRole('alert')).toContainText(a8.title);
  await expect(page.locator('#field-A8_OTHER')).toContainText(ui.errors.otherRequired);
  await expect(text).toBeFocused();
  await expectNoSeriousAxe(page);

  // Limit 300 characters, with a counter.
  await text.fill('x'.repeat(320));
  await expect(text).toHaveValue('x'.repeat(300));
  await expect(page.getByText('300 / 300 karakter')).toBeVisible();

  // Unticking "Lainnya" removes the box and its text.
  await box(page, a8.title, a8.other).uncheck();
  await expect(text).toHaveCount(0);
  await box(page, a8.title, a8.other).check();
  await expect(text).toHaveValue('');

  await text.fill('Rapat koordinasi mingguan');
  await expectNoHorizontalScroll(page);
  await next(page);
  await expect(group(page, multi('A9').title)).toBeVisible();

  // Back keeps choices and text (R-03).
  await back(page);
  await expect(box(page, a8.title, a8.options[0])).toBeChecked();
  await expect(text).toHaveValue('Rapat koordinasi mingguan');
});

test('A9/A10: exclusive alone is valid; empty selection is reported', async ({ page }) => {
  await gotoDiagnosis(page);
  await advanceTo(page, 6);
  const a9 = multi('A9');
  const a10 = multi('A10');
  await box(page, a9.title, a9.exclusive).check();
  await next(page);
  await expect(group(page, a10.title)).toContainText(ui.errors.minSelect);
  await expect(group(page, a9.title)).not.toContainText(ui.errors.minSelect);
  await expect(group(page, a10.title).getByRole('checkbox').first()).toBeFocused();
  await box(page, a10.title, a10.exclusive).check();
  await next(page);
  await expectSection(page, 3);
});

test('Bagian IV chunk fails offline → message + "Coba lagi", answers kept', async ({
  page,
  context,
}) => {
  await openSurvey(page);
  await context.setOffline(true); // signal lost before Bagian III starts the prefetch
  await page.getByRole('radio', { name: q.consentOptions[0] }).check();
  await next(page);
  await fillDemo(page);
  await next(page);
  await expectSection(page, 2);
  await advanceTo(page, 7);

  await expectSection(page, 3);
  const notice = form(page).getByRole('alert');
  await expect(notice).toContainText(ui.lazy.error);
  await expect(page.getByRole('button', { name: ui.nav.next })).toBeDisabled();
  await expectNoSeriousAxe(page);

  // Still offline: retry fails again, nothing lost.
  await page.getByRole('button', { name: ui.nav.retry }).click();
  await expect(notice).toContainText(ui.lazy.error);

  await context.setOffline(false);
  await page.getByRole('button', { name: ui.nav.retry }).click();
  await expect(form(page).locator('[data-section="ocai"]')).toBeAttached();
  await expect(page.getByRole('button', { name: ui.nav.next })).toBeEnabled();

  await back(page);
  const a10 = multi('A10');
  await expect(box(page, a10.title, a10.options[0])).toBeChecked();
});

test('reflow at 320 px: no horizontal scroll on steps 2–6', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoDiagnosis(page);
  for (let s = 2; s <= 6; s++) {
    await expectNoHorizontalScroll(page);
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
});
