// Bagian IV OCAI V5 (R-09) at 360×740, 1280×800 and WebKit: opening screen, sliders 1–10
// with no initial value, empty sliders hold "Lanjutkan" (errors + focus), counters,
// keyboard, tap vs scroll, wheel, "Lihat petunjuk", no results or type names, axe, reflow.
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  EKS,
  EXP,
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  expectSection,
  fillCurrentStep,
  fillOcaiAspect,
  form,
  gotoDiagnosis,
  next,
  q,
  rateWithKeys,
  slider,
  trackApiCalls,
  ui,
} from './helpers';

const CULTURE_NAMES = /\b(Clan|Adhocracy|Market|Hierarchy)\b/i;
/** Nothing from the prototype's result panel may reach respondents. */
const RESULT_UI = /Lihat hasil|Isi data contoh|Unduh CSV|Cetak|Profil relatif|Skor absolut/i;
const UNRATED = ui.ocai.unrated;

/** From a fresh page to the Bagian IV opening screen. */
async function gotoOcaiIntro(page: Page) {
  await gotoDiagnosis(page);
  for (let s = 2; s <= 6; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
}

async function gotoAspect1(page: Page) {
  await gotoOcaiIntro(page);
  await next(page);
  await expect(
    form(page).getByRole('heading', { level: 3, name: `1. ${q.dims[0].title}` }),
  ).toBeVisible();
}

/** The transparent pointer layer of the slider with this accessible name. */
const layerOf = (s: Locator) =>
  s.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " ocai-slider ")][1]').locator(
    '.ocai-slider-layer',
  );

/** Synthetic touch gesture on a layer: down at (x0, y0) → move by (dx, dy) → up. */
/** Waits until the page has stopped scrolling (step change scrolls to the top smoothly). */
async function scrollSettled(page: Page) {
  await page.waitForFunction(
    () =>
      new Promise<boolean>((done) => {
        const y = window.scrollY;
        setTimeout(() => done(window.scrollY === y), 300);
      }),
  );
}

async function touchGesture(layer: Locator, xRatio: number, dx: number, dy: number) {
  const box = (await layer.boundingBox())!;
  const x0 = box.x + box.width * xRatio;
  const y0 = box.y + box.height / 2;
  const base = { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, bubbles: true };
  await layer.dispatchEvent('pointerdown', { ...base, clientX: x0, clientY: y0 });
  if (dx || dy) {
    await layer.dispatchEvent('pointermove', { ...base, clientX: x0 + dx / 2, clientY: y0 + dy / 2 });
    await layer.dispatchEvent('pointermove', { ...base, clientX: x0 + dx, clientY: y0 + dy });
  }
  await layer.dispatchEvent('pointerup', { ...base, clientX: x0 + dx, clientY: y0 + dy });
}

test('OCAI opening screen: V5 guidance, no 100-point table, no results; axe', async ({ page }) => {
  await gotoOcaiIntro(page);
  await expect(page.getByText(q.ocaiPurpose, { exact: true })).toBeVisible();
  await expect(form(page).locator('ol.ocai-rules > li')).toHaveText(q.ocaiIntro);
  for (const c of [q.ocaiColumns.EKS, q.ocaiColumns.EXP]) {
    await expect(form(page).getByText(c.question, { exact: true })).toBeVisible();
    await expect(form(page).locator('.ocai-legend')).toContainText(`${c.label} ${c.note}`);
  }
  await expect(form(page).getByText(`${q.ocaiScale.minLabel} — ${q.ocaiScale.maxLabel}`)).toBeVisible();
  await expect(page.getByText(q.ocaiHelp, { exact: true })).toBeVisible();

  await expect(form(page).getByRole('table')).toHaveCount(0);
  await expect(form(page).getByRole('slider')).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toMatch(CULTURE_NAMES);
  expect(html).not.toMatch(RESULT_UI);
  expect(html).not.toMatch(/100 poin/);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});

test('aspect 1: unrated sliders hold Lanjutkan; errors + focus; counters; then continue', async ({
  page,
}) => {
  await gotoOcaiIntro(page);
  const calls = trackApiCalls(page);
  await next(page);

  const dim = q.dims[0];
  await expect(page.getByText(q.ocaiPageInstruction, { exact: true }).first()).toBeVisible();
  await expect(form(page).locator('.ocai-stmt')).toHaveText(
    dim.items.map((text, i) => `1${'ABCD'[i]} ${text}`),
  );
  // 8 sliders, 1–10, step 1, nothing pre-selected ("—" / "Belum dinilai"), labelled in full.
  await expect(form(page).getByRole('slider')).toHaveCount(8);
  for (const l of 'ABCD') {
    for (const col of [EKS, EXP]) {
      const s = slider(page, `1${l}`, col);
      await expect(s).toHaveAttribute('aria-valuetext', UNRATED);
      await expect(s).toHaveAttribute('min', '1');
      await expect(s).toHaveAttribute('max', '10');
      await expect(s).toHaveAttribute('step', '1');
    }
  }
  await expect(form(page).locator('.ocai-slider-value')).toHaveText(Array(8).fill('—'));
  const count = form(page).locator('.ocai-count');
  await expect(count).toHaveAttribute('aria-live', 'polite');
  await expect(count).toContainText('0/8 terisi');
  await expect(count).toContainText('0 dari 48 penilaian');
  await expect(page.getByRole('button', { name: ui.nav.showGuide })).toHaveCount(0);
  await expectNoSeriousAxe(page);

  // 1) All empty → 8 errors; focus on the first slider; still on aspect 1.
  await next(page);
  await expect(form(page).getByRole('alert').first()).toBeVisible();
  await expect(form(page).locator('.ocai-slider[data-invalid]')).toHaveCount(8);
  await expect(slider(page, '1A', EKS)).toBeFocused();
  await expect(form(page).getByText(ui.errors.ocaiEmpty).first()).toBeVisible();
  await expectNoSeriousAxe(page);

  // 2) Seven of eight rated by keyboard → only 1C Ekspektasi is flagged and focused.
  await rateWithKeys(page, '1A', EKS, 7);
  await rateWithKeys(page, '1A', EXP, 8);
  await rateWithKeys(page, '1B', EKS, 5);
  await rateWithKeys(page, '1B', EXP, 8);
  await rateWithKeys(page, '1C', EKS, 6);
  await rateWithKeys(page, '1D', EKS, 8);
  await rateWithKeys(page, '1D', EXP, 7);
  await expect(count).toContainText('7/8 terisi');
  await expect(count).toContainText('7 dari 48 penilaian');
  await next(page);
  await expect(form(page).locator('.ocai-slider[data-invalid]')).toHaveCount(1);
  await expect(slider(page, '1C', EXP)).toBeFocused();

  // 3) Last one: the same value as Eksisting is fine (no warning). Large value shown.
  await rateWithKeys(page, '1C', EXP, 6);
  await expect(form(page).locator('.ocai-slider-value').nth(5)).toHaveText('6');
  await expect(count).toContainText('8/8 terisi');
  await next(page);
  await expect(
    form(page).getByRole('heading', { level: 3, name: `2. ${q.dims[1].title}` }),
  ).toBeVisible();
  await expect(form(page).getByRole('alert')).toHaveCount(0);
  await expect(form(page).locator('.ocai-count')).toContainText('8 dari 48 penilaian');

  // Aspect 2: "Lihat petunjuk" reopens the guide (no example table in V5).
  const toggle = page.getByRole('button', { name: ui.nav.showGuide });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.getByRole('button', { name: ui.nav.hideGuide })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(form(page).locator('ol.ocai-rules > li')).toHaveText(q.ocaiIntro);

  // Back to aspect 1: values kept.
  await page.getByRole('button', { name: ui.nav.back }).click();
  await expect(slider(page, '1C', EXP)).toHaveAttribute('aria-valuetext', '6 dari 10');

  const html = await page.content();
  expect(html).not.toMatch(CULTURE_NAMES);
  expect(html).not.toMatch(RESULT_UI);
  // The anonymous start counter (mode only) is the one allowed call before submit.
  expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});

test('keyboard: from unrated any key gives 1 (End 10); arrows, PageUp/Down, Home/End', async ({
  page,
}) => {
  await gotoAspect1(page);
  const a = slider(page, '1A', EKS);
  await a.focus();
  await page.keyboard.press('ArrowRight');
  await expect(a).toHaveAttribute('aria-valuetext', '1 dari 10');
  await page.keyboard.press('PageUp');
  await expect(a).toHaveAttribute('aria-valuetext', '3 dari 10');
  await page.keyboard.press('ArrowUp');
  await expect(a).toHaveAttribute('aria-valuetext', '4 dari 10');
  await page.keyboard.press('End');
  await expect(a).toHaveAttribute('aria-valuetext', '10 dari 10');
  await page.keyboard.press('ArrowRight');
  await expect(a).toHaveAttribute('aria-valuetext', '10 dari 10');
  await page.keyboard.press('PageDown');
  await expect(a).toHaveAttribute('aria-valuetext', '8 dari 10');
  await page.keyboard.press('Home');
  await expect(a).toHaveAttribute('aria-valuetext', '1 dari 10');
  const b = slider(page, '1B', EKS);
  await b.focus();
  await page.keyboard.press('End');
  await expect(b).toHaveAttribute('aria-valuetext', '10 dari 10');
  // Tab moves on without rating anything.
  await page.keyboard.press('Tab');
  await expect(slider(page, '1B', EXP)).toBeFocused();
  await expect(slider(page, '1B', EXP)).toHaveAttribute('aria-valuetext', UNRATED);
});

test('pointer: tap/click rates; vertical swipe and wheel never change a value', async ({
  page,
  browserName,
}) => {
  await gotoAspect1(page);
  const a = slider(page, '1A', EKS);
  const layer = layerOf(a);
  await expect(layer).toHaveCSS('touch-action', 'pan-y');
  await scrollSettled(page);

  // Vertical swipe on an unrated slider (= page scroll): stays unrated, never 5.
  await touchGesture(layer, 0.5, 2, 60);
  await expect(a).toHaveAttribute('aria-valuetext', UNRATED);

  // Tap near the right end → 10; horizontal drag to the left end → 1.
  // A late scroll event (layout settling under load) can legitimately swallow a tap, as on a
  // real phone; tap again like a respondent would.
  await expect(async () => {
    await touchGesture(layer, 0.99, 0, 0);
    await expect(a).toHaveAttribute('aria-valuetext', '10 dari 10', { timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await touchGesture(layer, 0.99, -2000, 4);
  await expect(a).toHaveAttribute('aria-valuetext', '1 dari 10');

  // Vertical swipe on a rated slider: unchanged.
  await touchGesture(layer, 0.6, 3, -80);
  await expect(a).toHaveAttribute('aria-valuetext', '1 dari 10');

  // A tap while the page is still scrolling (momentum) is not counted.
  const b = slider(page, '1B', EKS);
  await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
  await touchGesture(layerOf(b), 0.5, 0, 0);
  await expect(b).toHaveAttribute('aria-valuetext', UNRATED);

  if (browserName !== 'webkit') {
    // Mouse click at the middle sets the nearest step; the wheel over it changes nothing.
    await layerOf(b).click({ position: { x: 1, y: 22 } });
    await expect(b).toHaveAttribute('aria-valuetext', '1 dari 10');
    await layerOf(b).hover();
    await page.mouse.wheel(0, 300);
    await page.mouse.wheel(0, -300);
    await expect(b).toHaveAttribute('aria-valuetext', '1 dari 10');
    const c = slider(page, '1C', EKS);
    await layerOf(c).hover();
    await page.mouse.wheel(0, 200);
    await expect(c).toHaveAttribute('aria-valuetext', UNRATED);
  }
});

test('reflow at 320 px and 44 px targets on OCAI screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoOcaiIntro(page);
  await expectNoHorizontalScroll(page);
  await next(page);
  await expect(slider(page, '1A', EKS)).toBeVisible();
  const box = (await layerOf(slider(page, '1A', EKS)).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await fillOcaiAspect(page, 1);
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);
});
