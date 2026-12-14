// Steps 0–1 (R-01, R-02a, R-04, R-05) at 360×740 and 1280×800 (projects in playwright.config).
import { expect, test } from '@playwright/test';
import pg from 'pg';
import { e2eDatabaseUrl } from '../../scripts/e2e-db-url.mjs';
import {
  acceptConsent,
  consentNo,
  consentYes,
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  trackApiCalls,
  ui,
  v4,
  openSurvey,
} from './helpers';

async function countDeclines(): Promise<number> {
  const client = new pg.Client({ connectionString: e2eDatabaseUrl() });
  await client.connect();
  try {
    const r = await client.query<{ n: string }>(
      "SELECT count(*) AS n FROM consent_declines WHERE mode = 'OFFICIAL'",
    );
    return Number(r.rows[0].n);
  } finally {
    await client.end();
  }
}

test.describe('step 0 — intro and consent', () => {
  test('shows V4 text verbatim and passes axe', async ({ page }) => {
    await openSurvey(page);
    await expect(page.getByRole('heading', { level: 2, name: v4.sections[0] })).toBeVisible();
    for (const p of v4.intro) await expect(page.getByText(p, { exact: true })).toBeVisible();
    await expect(page.getByText(v4.consentAfter, { exact: true })).toBeVisible();
    await expect(page.getByRole('group', { name: v4.consent })).toBeVisible();
    await expect(page.getByRole('button', { name: ui.nav.back })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
    await expectNoSeriousAxe(page);
  });

  test('no consent → error summary and focus on the consent item', async ({ page }) => {
    await openSurvey(page);
    await page.getByRole('button', { name: ui.nav.next }).click();
    await expect(page.locator('form').getByRole('alert')).toContainText(ui.errors.summaryTitle);
    await expect(page.getByRole('radio', { name: consentYes })).toBeFocused();
    await expectNoSeriousAxe(page);
  });

  test('"Tidak" sends only the decline counter, then thanks', async ({ page }) => {
    const calls = trackApiCalls(page);
    const before = await countDeclines();
    await openSurvey(page);
    await page.getByRole('radio', { name: consentNo }).check();
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/consent-decline')),
      page.getByRole('button', { name: ui.nav.next }).click(),
    ]);
    expect(res.status()).toBe(204);
    expect(res.request().postDataJSON()).toEqual({ mode: 'OFFICIAL' });
    await expect(page.getByRole('heading', { name: ui.declined.title })).toBeVisible();
    await expect(page.getByText(ui.declined.body)).toBeVisible();
    expect(calls.every((u) => u.endsWith('/api/consent-decline'))).toBe(true);
    // Counted in the e2e database (projects run in parallel, so at least one more).
    expect(await countDeclines()).toBeGreaterThan(before);
    await expectNoSeriousAxe(page);
  });

  test('"Ya" sends the anonymous start counter once (mode only), not the decline', async ({
    page,
  }) => {
    const calls = trackApiCalls(page);
    await openSurvey(page);
    await page.getByRole('radio', { name: consentYes }).check();
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/survey-start')),
      page.getByRole('button', { name: ui.nav.next }).click(),
    ]);
    expect(res.status()).toBe(204);
    expect(res.request().postDataJSON()).toEqual({ mode: 'OFFICIAL' });
    // Back to the intro and forward again: still one call in this page load.
    await page.getByRole('button', { name: ui.nav.back }).click();
    await page.getByRole('button', { name: ui.nav.next }).click();
    await expect(page.getByRole('group', { name: v4.qs.D1.title, exact: true })).toBeVisible();
    expect(calls.filter((u) => u.endsWith('/api/survey-start'))).toHaveLength(1);
    expect(calls.every((u) => u.endsWith('/api/survey-start'))).toBe(true);
    // Table holds only id, mode and time (project rules "Privasi").
    const client = new pg.Client({ connectionString: e2eDatabaseUrl() });
    await client.connect();
    try {
      const r = await client.query(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'survey_starts' ORDER BY 1",
      );
      expect(r.rows.map((x) => x.column_name)).toEqual(['id', 'mode', 'startedAt']);
    } finally {
      await client.end();
    }
  });
});

test.describe('step 1 — profile D1–D9', () => {
  test('validates per item, focuses the first error, passes axe', async ({ page }) => {
    await openSurvey(page);
    await acceptConsent(page);
    await expect(page.getByText(v4.demoIntro, { exact: true })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoSeriousAxe(page);

    await page.getByRole('button', { name: ui.nav.next }).click();
    const alert = page.locator('form').getByRole('alert');
    await expect(alert).toBeVisible();
    for (const key of ['D1', 'D8']) {
      await expect(alert).toContainText(v4.qs[key as 'D1' | 'D8'].title);
      await expect(page.locator(`#field-${key}`)).toContainText(ui.errors.required);
    }
    await expect(
      page.getByRole('group', { name: v4.qs.D1.title }).getByRole('radio').first(),
    ).toBeFocused();
    await expectNoSeriousAxe(page);
  });

  test('D9 follows D8 and resets when D8 changes; full step advances', async ({ page }) => {
    const calls = trackApiCalls(page);
    await openSurvey(page);
    await acceptConsent(page);

    const d9 = page.getByRole('group', { name: v4.d9Instruction });
    await expect(d9).toHaveCount(0); // hidden until D8 is chosen

    const d8 = page.getByRole('group', { name: v4.qs.D8.title });
    await d8.getByRole('radio', { name: v4.qs.D8.options[0] }).check();
    await expect(d9.getByRole('radio')).toHaveCount(15);
    await d9.getByRole('radio', { name: v4.org[0][4], exact: true }).check();

    await d8.getByRole('radio', { name: v4.qs.D8.options[1] }).check();
    await expect(d9.getByRole('radio')).toHaveCount(7);
    for (const r of await d9.getByRole('radio').all()) await expect(r).not.toBeChecked();

    // Everything except D9 answered → only D9 is reported.
    for (const key of ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] as const) {
      await page.getByRole('group', { name: v4.qs[key].title }).getByRole('radio').first().check();
    }
    await page.getByRole('button', { name: ui.nav.next }).click();
    await expect(page.locator('#field-D9')).toContainText(ui.errors.required);
    await expect(d9.getByRole('radio').first()).toBeFocused();

    await d9.getByRole('radio', { name: v4.org[1][2], exact: true }).check();
    await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: ui.nav.next }).click();
    await expect(page.getByRole('heading', { level: 2, name: v4.sections[2] })).toBeVisible();

    // Back keeps answers (R-03).
    await page.getByRole('button', { name: ui.nav.back }).click();
    await expect(d9.getByRole('radio', { name: v4.org[1][2], exact: true })).toBeChecked();
    await expect(d8.getByRole('radio', { name: v4.qs.D8.options[1] })).toBeChecked();

    // The anonymous start counter (mode only) is the one allowed call before submit.
    expect(calls.filter((u) => !u.endsWith('/api/survey-start'))).toEqual([]); // no network on step changes
  });
});
