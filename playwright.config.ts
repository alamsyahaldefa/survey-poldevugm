import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;

/** Respondent specs that also run on WebKit (iPhone) and Chromium mobile (Pixel). */
const COMPAT_SPECS = ['**/portal.spec.ts', '**/consent-gate.spec.ts', '**/survey-*.spec.ts'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Local machine: 7 GB RAM and a nearly full C: drive; 6+ Chromium workers next to
  // `next dev` crash the browser ("Target crashed"). CI uses Playwright's default.
  workers: process.env.CI ? undefined : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  // *.settings.spec.ts change SurveySettings in the test DB, so they run alone, last.
  testIgnore: '**/*.settings.spec.ts',
  projects: [
    {
      name: 'mobile-360',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop-1280',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    // Compatibility (todo Minggu 4): respondent flow on a phone engine other than desktop
    // Chromium. WebKit stands in for Safari iOS; Pixel 7 is Chromium with mobile UA, touch,
    // DPR 2.6. Only the respondent specs; the a11y sweep and admin specs stay on the two above.
    {
      name: 'webkit-iphone',
      testMatch: COMPAT_SPECS,
      timeout: 90_000, // WebKit on Windows runs the long flows ~3× slower than Chromium
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'chromium-pixel',
      testMatch: COMPAT_SPECS,
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'settings',
      testIgnore: [],
      testMatch: '**/*.settings.spec.ts',
      dependencies: ['mobile-360', 'desktop-1280'],
      workers: 1, // several files share the one survey_settings row
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    // Prepares survei_kementrans_test and runs Next against it (never the dev DB).
    command: `node scripts/e2e-server.mjs ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false, // a reused server could be pointed at the dev DB
    timeout: 180_000,
  },
});
