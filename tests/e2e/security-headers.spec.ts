// Security headers are sent on pages and API routes, and the survey runs under the CSP.
import { expect, test } from '@playwright/test';
import { openSurvey } from './helpers';

test('headers on /, survey page and API', async ({ request }) => {
  for (const path of ['/', '/budayakementrans', '/api/health']) {
    const res = await request.get(path);
    const h = res.headers();
    expect(h['content-security-policy'], path).toContain("default-src 'self'");
    expect(h['x-content-type-options'], path).toBe('nosniff');
    expect(h['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options'], path).toBe('DENY');
    expect(h['x-powered-by'], path).toBeUndefined();
  }
});

test('survey hydrates with no CSP violation', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text());
  });
  await openSurvey(page);
  await page.goto('/');
  expect(violations).toEqual([]);
});
