// Shared e2e helpers. Text comes from the content files, never retyped.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Active questionnaire (V5). Parts I–III are identical to V4.
import q from '../../content/kuesioner_v5.json';
import ui from '../../content/ui_strings.json';
import pg from 'pg';
import { e2eDatabaseUrl } from '../../scripts/e2e-db-url.mjs';

export { q, ui };

export async function expectNoSeriousAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** API requests made by the page (step changes must not touch the network). */
export function trackApiCalls(page: Page) {
  const calls: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) calls.push(r.url());
  });
  return calls;
}

export const consentYes = q.consentOptions[0];
export const consentNo = q.consentOptions[1];

export const form = (page: Page) => page.locator('form');

/** Opens the survey and waits until React has hydrated the streamed form. */
export const SURVEY = '/budayakementrans';
export const PILOT = '/budayakementrans/pilotv5';

export async function openSurvey(page: Page, path = SURVEY) {
  await page.goto(path);
  await page.locator('form[data-ready]').waitFor();
}
export const next = (page: Page) => page.getByRole('button', { name: ui.nav.next }).click();
export const back = (page: Page) => page.getByRole('button', { name: ui.nav.back }).click();

export async function expectSection(page: Page, section: number) {
  await expect(page.getByRole('heading', { level: 2, name: q.sections[section] })).toBeVisible();
}

export async function acceptConsent(page: Page) {
  await page.getByRole('radio', { name: consentYes }).check();
  await next(page);
  await expectSection(page, 1);
}

/** Answers every unanswered radio/checkbox group on the current step with its first option. */
export async function fillCurrentStep(page: Page) {
  const groups = form(page).locator('fieldset.item, fieldset.matrix-row');
  for (const g of await groups.all()) {
    const inputs = g.locator('input[type=radio], input[type=checkbox]');
    if ((await g.locator('input:checked').count()) === 0) await inputs.first().check();
  }
}

/** From a fresh page to Bagian III step 2 (A1, A2). */
export async function gotoDiagnosis(page: Page, path = SURVEY) {
  await openSurvey(page, path);
  await acceptConsent(page);
  await fillDemo(page);
  await next(page);
  await expectSection(page, 2);
}

export async function fillDemo(page: Page) {
  for (const key of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'] as const) {
    await page.getByRole('group', { name: q.qs[key].title }).getByRole('radio').first().check();
  }
  await page.getByRole('group', { name: q.d9Instruction }).getByRole('radio').first().check();
}

/** OCAI V5 sample data (prototype "Isi data contoh"), per aspect A–D. */
export const SAMPLE_EKS = [
  [7, 5, 6, 8],
  [6, 5, 7, 8],
  [7, 5, 6, 7],
  [7, 4, 6, 8],
  [6, 5, 7, 8],
  [6, 5, 7, 8],
];
export const SAMPLE_EXP = [
  [8, 8, 8, 7],
  [8, 8, 8, 8],
  [9, 8, 8, 8],
  [8, 8, 8, 7],
  [8, 9, 9, 8],
  [8, 9, 9, 8],
];

export const EKS = q.ocaiColumns.EKS.label;
export const EXP = q.ocaiColumns.EXP.label;

/** The slider for e.g. "1A, Kondisi Eksisting". */
export const slider = (page: Page, code: string, col: string) =>
  form(page).getByRole('slider', { name: `${code}, ${col}`, exact: true });

/** Sets a slider with the keyboard only: Home = 1, then ArrowRight (v − 1) times. */
export async function rateWithKeys(page: Page, code: string, col: string, v: number) {
  const s = slider(page, code, col);
  await s.focus();
  await page.keyboard.press('Home');
  for (let i = 1; i < v; i++) await page.keyboard.press('ArrowRight');
  await expect(s).toHaveAttribute('aria-valuetext', `${v} dari 10`);
}

/** Fills one OCAI aspect (8 sliders) with the sample data, by keyboard. */
export async function fillOcaiAspect(page: Page, aspect: number) {
  for (const [i, l] of ['A', 'B', 'C', 'D'].entries()) {
    await rateWithKeys(page, `${aspect}${l}`, EKS, SAMPLE_EKS[aspect - 1][i]);
    await rateWithKeys(page, `${aspect}${l}`, EXP, SAMPLE_EXP[aspect - 1][i]);
  }
}

/** Through OCAI aspect 6 (official: lands on the summary; pilot: on FV). */
export async function fillThroughOcai(page: Page, path = SURVEY) {
  await gotoDiagnosis(page, path);
  for (let s = 2; s <= 6; s++) {
    await fillCurrentStep(page);
    await next(page);
  }
  await expectSection(page, 3);
  await next(page); // OCAI opening screen
  for (let a = 1; a <= 6; a++) {
    await fillOcaiAspect(page, a);
    await next(page);
  }
}

/** From a fresh page to step 13 (summary), every step answered. */
export async function gotoReview(page: Page) {
  await fillThroughOcai(page);
  await expect(page.getByText(q.closing, { exact: true })).toBeVisible();
}

/** Direct access to the e2e database (never the dev DB). */
export async function withDb<T>(fn: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = new pg.Client({ connectionString: e2eDatabaseUrl() });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}

const MIN_TARGET = 44;

/** Interactive elements smaller than 44×44 (radio/checkbox: their label tile is the target). */
export async function smallTargets(page: Page) {
  return page.evaluate((min) => {
    const sel =
      'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button]';
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      if (el.closest('[aria-hidden=true], .hp')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden') continue;
      let box = el.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue; // not rendered
      // Skip link: only on screen while focused.
      if (el.matches('a[href="#konten"]') && box.top < 0) continue;
      if (el.matches('input[type=radio], input[type=checkbox]')) {
        const label = (el as HTMLInputElement).labels?.[0];
        if (label) box = label.getBoundingClientRect();
      }
      // Inline links in running text are exempt (WCAG 2.5.5 exception "inline").
      if (el.tagName === 'A' && el.closest('p, li') && style.display === 'inline') continue;
      if (box.width < min - 0.5 || box.height < min - 0.5) {
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40);
        out.push(
          `${el.tagName.toLowerCase()} "${name}" ${box.width.toFixed(0)}×${box.height.toFixed(0)}`,
        );
      }
    }
    return out;
  }, MIN_TARGET);
}

/** axe 0 serious/critical + no horizontal scroll + touch targets ≥ 44 px. */
export async function audit(page: Page, what: string) {
  await test.step(what, async () => {
    await expectNoSeriousAxe(page);
    await expectNoHorizontalScroll(page);
    expect(await smallTargets(page), `${what}: targets < 44 px`).toEqual([]);
  });
}
