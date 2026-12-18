// Accessibility sweep (todo Minggu 4 › Aksesibilitas): every respondent step and status
// page, empty and with errors, at 320 px (reflow) and 640 px (1280 at 200% zoom):
// axe 0 serious/critical, no horizontal scroll, touch targets ≥ 44×44 px.
// Plus a keyboard-only run through the whole survey (focus order + visible focus).
import { expect, test, type Page } from '@playwright/test';
import {
  acceptConsent,
  consentNo,
  audit,
  fillCurrentStep,
  fillDemo,
  EKS,
  fillOcaiAspect,
  form,
  rateWithKeys,
  SAMPLE_EKS,
  SAMPLE_EXP,
  next,
  openSurvey,
  ui,
  q,
} from './helpers';

// Viewports are set per test, so one project is enough.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'mobile-360', 'viewport set per test');
});

/** Clicks Lanjutkan on an empty step and audits the error state. */
async function auditErrors(page: Page, what: string) {
  await next(page);
  await expect(form(page).getByRole('alert').first()).toBeVisible();
  await audit(page, `${what} (errors)`);
}

const VIEWPORTS = [
  { name: '320 px', width: 320, height: 640 },
  { name: 'zoom 200%', width: 640, height: 400 },
];

for (const vp of VIEWPORTS) {
  test(`every survey step, empty, with errors and filled — ${vp.name}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openSurvey(page);
    await audit(page, 'step 0 consent');
    await auditErrors(page, 'step 0 consent');
    await acceptConsent(page);

    await audit(page, 'step 1 demographics');
    await auditErrors(page, 'step 1 demographics');
    await fillDemo(page);
    await audit(page, 'step 1 filled (D9 shown)');
    await next(page);

    for (let s = 2; s <= 6; s++) {
      await audit(page, `step ${s}`);
      await auditErrors(page, `step ${s}`);
      await fillCurrentStep(page);
      if (s === 5) await audit(page, `step ${s} filled`);
      await next(page);
    }

    await audit(page, 'OCAI opening screen');
    await next(page);
    // Aspect 1: empty, with errors, partially rated, complete.
    await audit(page, 'OCAI aspect 1');
    await auditErrors(page, 'OCAI aspect 1');
    await rateWithKeys(page, '1A', EKS, 6);
    await audit(page, 'OCAI aspect 1 partial');
    await fillOcaiAspect(page, 1);
    await next(page);
    await page.getByRole('button', { name: ui.nav.showGuide }).click();
    await audit(page, 'OCAI aspect 2 with guide open');
    for (let a = 2; a <= 6; a++) {
      await fillOcaiAspect(page, a);
      await next(page);
    }

    await expect(page.getByText(q.closing, { exact: true })).toBeVisible();
    await audit(page, 'review');
    await page.getByRole('button', { name: ui.nav.stopAndDelete }).click();
    await audit(page, 'stop confirmation');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: ui.nav.submit }).click();
    await expect(page.getByRole('heading', { name: ui.done.title })).toBeVisible();
    await audit(page, 'done');

    await page.reload();
    await expect(page.locator('[data-status=already]')).toBeVisible();
    await audit(page, 'already filled');
  });

  test(`consent declined and resume dialog — ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openSurvey(page);
    await page.getByRole('radio', { name: consentNo }).check();
    await next(page);
    await expect(page.getByRole('heading', { name: ui.declined.title })).toBeVisible();
    await audit(page, 'declined');

    await openSurvey(page);
    await acceptConsent(page);
    await fillDemo(page);
    await page.waitForTimeout(700); // draft debounce
    await page.reload();
    await expect(page.getByRole('heading', { name: ui.resume.title })).toBeVisible();
    await audit(page, 'resume dialog');
  });
}

// ── Keyboard only ─────────────────────────────────────────────────────────────

interface Focused {
  tag: string;
  type: string;
  name: string;
  label: string;
  top: number;
  checked: boolean;
  groupChecked: boolean;
  outline: number;
}

async function focused(page: Page): Promise<Focused | null> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const input = el as HTMLInputElement;
    const label = input.labels?.[0]?.textContent?.trim() ?? el.getAttribute('aria-label') ?? '';
    const group = el.closest('fieldset');
    // The tile around a radio/checkbox carries the ring (has-focus-visible).
    const ringOn = el.matches('input[type=radio], input[type=checkbox]')
      ? (input.labels?.[0] ?? el)
      : el;
    const s = getComputedStyle(ringOn);
    return {
      tag: el.tagName.toLowerCase(),
      type: input.type ?? '',
      name: (el.textContent ?? '').trim(),
      label,
      top: el.getBoundingClientRect().top + window.scrollY,
      checked: !!input.checked,
      groupChecked: !!group?.querySelector('input:checked'),
      outline: s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth),
    };
  });
}


/**
 * Tabs through the current step from the top, answering every group with Space / typing,
 * and presses Enter on Lanjutkan (or Kirim). Asserts focus is visible (≥ 3 px outline)
 * and that form controls are reached top to bottom.
 */
async function keyboardStep(page: Page, nextName: string) {
  await page
    .locator('#konten')
    .focus()
    .catch(() => undefined);
  let lastTop = -Infinity;
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab');
    const f = await focused(page);
    if (!f) continue;
    if (f.tag === 'button' && f.name === nextName) {
      expect(f.outline, 'focus ring on Lanjutkan').toBeGreaterThanOrEqual(3);
      await page.keyboard.press('Enter');
      return;
    }
    const inForm = await page.evaluate(() => !!document.activeElement?.closest('form'));
    if (!inForm) continue;
    expect(f.outline, `focus ring on ${f.tag} "${f.label || f.name}"`).toBeGreaterThanOrEqual(3);
    // Order: each control sits at or below the previous one (allow sticky bar / same row).
    if (f.tag === 'input') {
      expect(f.top, `tab order at "${f.label}"`).toBeGreaterThanOrEqual(lastTop - 2);
      lastTop = Math.max(lastTop, f.top);
    }
    if ((f.type === 'radio' || f.type === 'checkbox') && !f.groupChecked) {
      await page.keyboard.press('Space');
    } else if (f.type === 'range') {
      // OCAI slider "1A, Kondisi Eksisting": Home = 1, then ArrowRight to the sample value.
      const m = f.label.match(/^(\d)([A-D]), (.+)$/);
      if (m) {
        const idx = 'ABCD'.indexOf(m[2]);
        const v = (m[3] === EKS ? SAMPLE_EKS : SAMPLE_EXP)[Number(m[1]) - 1][idx];
        await page.keyboard.press('Home');
        for (let k = 1; k < v; k++) await page.keyboard.press('ArrowRight');
      }
    }
  }
  throw new Error(`never reached "${nextName}"`);
}

test('keyboard only: whole survey from consent to submit', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSurvey(page);
  // Skip link is the first Tab stop and moves focus to the content.
  await page.keyboard.press('Tab');
  expect((await focused(page))?.tag).toBe('a');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toBe('#konten');

  // 1 consent + 1 demographics + 5 diagnosis + OCAI opening + 6 aspects = 14 steps.
  for (let s = 0; s < 14; s++) await keyboardStep(page, ui.nav.next);
  await expect(page.getByText(q.closing, { exact: true })).toBeVisible();
  await keyboardStep(page, ui.nav.submit);
  await expect(page.getByRole('heading', { name: ui.done.title })).toBeVisible();
});

test('keyboard only: errors move focus to the first invalid item', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSurvey(page);
  await acceptConsent(page);
  await page.getByRole('button', { name: ui.nav.next }).focus();
  await page.keyboard.press('Enter');
  const inFirst = await page.evaluate(() => {
    const first = document.querySelector('form fieldset.item');
    return !!first && (first === document.activeElement || first.contains(document.activeElement));
  });
  const onSummary = await page.evaluate(
    () => document.activeElement?.closest('[role=alert]') !== null,
  );
  expect(inFirst || onSummary).toBe(true);
});
