// Step 13 summary and sending (R-10, R-12, R-13) at 360×740 and 1280×800.
import { expect, test, type Page } from '@playwright/test';
import pg from 'pg';
import { e2eDatabaseUrl } from '../../scripts/e2e-db-url.mjs';
import {
  expectNoHorizontalScroll,
  expectNoSeriousAxe,
  form,
  gotoReview,
  next,
  ui,
  v4,
  openSurvey,
} from './helpers';

async function rowCounts(id: string) {
  const db = new pg.Client({ connectionString: e2eDatabaseUrl() });
  await db.connect();
  try {
    const r = await db.query('SELECT count(*)::int AS n FROM responses WHERE id = $1', [id]);
    const m = await db.query(
      'SELECT count(*)::int AS n FROM response_meta WHERE "responseId" = $1',
      [id],
    );
    return { responses: r.rows[0].n as number, meta: m.rows[0].n as number };
  } finally {
    await db.end();
  }
}

/** Bodies of every POST /api/responses made by the page; `ids` = their submissionIds. */
function trackSubmissions(page: Page) {
  const bodies: Record<string, unknown>[] = [];
  const ids: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/responses') {
      const body = JSON.parse(r.postData() ?? '{}');
      bodies.push(body);
      ids.push(body.submissionId);
    }
  });
  return Object.assign(ids, { bodies });
}

// First POST compiles the route in `next dev`; allow for that under parallel workers.
const SEND_TIMEOUT = 30_000;
const submitButton = (page: Page) => page.getByRole('button', { name: ui.nav.submit });
const thankYou = (page: Page) => page.getByRole('heading', { level: 2, name: ui.done.title });

test('summary shows every part complete, "ubah" jumps back, closing text, axe', async ({
  page,
}) => {
  await gotoReview(page);
  await expect(form(page).getByRole('heading', { level: 3, name: ui.review.title })).toBeVisible();
  for (const sec of [1, 2, 3]) {
    await expect(
      form(page).getByRole('heading', { level: 4, name: v4.sections[sec] }),
    ).toBeVisible();
  }
  // Profile + 5 diagnosis pages + 6 OCAI aspects.
  await expect(form(page).locator('.review-row')).toHaveCount(12);
  await expect(form(page).locator('.review-row[data-complete="true"]')).toHaveCount(12);
  await expect(form(page).getByText(`6. ${v4.dims[5].title}`)).toBeVisible();
  await expect(submitButton(page)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoSeriousAxe(page);

  // "ubah" on aspect 6 → back on that aspect with answers kept → Lanjutkan → summary again.
  await form(page).getByRole('button', { name: ui.nav.edit }).last().click();
  await expect(
    form(page).getByRole('heading', { level: 3, name: `6. ${v4.dims[5].title}` }),
  ).toBeVisible();
  await expect(form(page).getByRole('textbox', { name: `6A ${v4.ocaiColumns.CUR}` })).toHaveValue(
    '40',
  );
  await next(page);
  await expect(page.getByText(v4.closing, { exact: true })).toBeVisible();
});

test('clicking Kirim twice stores exactly one response', async ({ page }) => {
  const ids = trackSubmissions(page);
  await gotoReview(page);
  await submitButton(page).dblclick();
  await expect(thankYou(page)).toBeVisible({ timeout: SEND_TIMEOUT });
  await expect(page.getByText(ui.done.body)).toBeVisible();
  expect(ids.length).toBeGreaterThanOrEqual(1);
  expect(new Set(ids).size).toBe(1);
  expect(await rowCounts(ids[0])).toEqual({ responses: 1, meta: 1 });
  await expectNoSeriousAxe(page);

  // The same id sent again by the browser is a 200 duplicate, still one row.
  const again = await page.request.post('/api/responses', { data: ids.bodies[0] });
  expect(again.status()).toBe(200);
  expect(await rowCounts(ids[0])).toEqual({ responses: 1, meta: 1 });

  // R-13: reopening the link in this browser shows the "already filled" page, no form.
  await page.reload();
  await expect(page.getByText(ui.status.alreadyBody)).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});

test('network failure → message + Coba lagi with the same submissionId', async ({ page }) => {
  const ids = trackSubmissions(page);
  await gotoReview(page);
  await page.route('**/api/responses', (route) => route.abort('internetdisconnected'));
  await submitButton(page).click();
  const alert = form(page).getByRole('alert');
  await expect(alert).toContainText(ui.errors.network);
  // Answers kept: the summary is still complete.
  await expect(form(page).locator('.review-row[data-complete="true"]')).toHaveCount(12);

  await page.unroute('**/api/responses');
  await alert.getByRole('button', { name: ui.nav.retry }).click();
  await expect(thankYou(page)).toBeVisible({ timeout: SEND_TIMEOUT });
  expect(ids.length).toBe(2);
  expect(ids[1]).toBe(ids[0]);
  expect(await rowCounts(ids[0])).toEqual({ responses: 1, meta: 1 });
});

test('honeypot stays empty and out of reach', async ({ page }) => {
  await openSurvey(page);
  const hp = page.locator('input[name="website"]');
  await expect(hp).toHaveValue('');
  await expect(hp).toHaveAttribute('tabindex', '-1');
});

test('GET /api/config and /api/health', async ({ request }) => {
  const config = await request.get('/api/config');
  expect(config.status()).toBe(200);
  expect(await config.json()).toMatchObject({ status: 'open', instrumentVersion: 'V4' });
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ ok: true });
});
