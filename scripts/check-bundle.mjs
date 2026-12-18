// Fails when a survey page's initial JS exceeds the PRD §8 budget, when the Bagian IV (OCAI)
// chunk leaks into the initial bundle, when the portal homepage loads survey code, or when
// admin-only libraries (shadcn/ui on Radix, TanStack Table, Sonner, lucide) reach the survey
// or the homepage.
// Run after `next build`:
//   npm run build && npm run check:bundle
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Survives minification; only present in src/components/survey/steps/OcaiSection.tsx.
const OCAI_MARKER = 'data-step-kind';
// Survives minification; only present in the survey client (SurveyApp form marker).
const SURVEY_MARKER = 'data-ready';
// Admin-only libraries, by strings that survive minification. Each must be present in the
// admin panel's chunks (checked below), so a renamed marker cannot pass silently.
const ADMIN_MARKERS = {
  'radix-ui': '--radix-',
  'shadcn sidebar': 'data-sidebar',
  'TanStack Table': 'getHeaderGroups',
  sonner: 'data-sonner-toaster',
  'lucide-react': 'lucide-',
};
const ADMIN = Object.values(ADMIN_MARKERS);
const PAGES = [
  { page: 'budayakementrans', budget: 250, forbid: [OCAI_MARKER, ...ADMIN] },
  { page: 'budayakementrans/pilotv5', budget: 250, forbid: [OCAI_MARKER, ...ADMIN] },
  // Portal homepage: Server Components only, measured separately, must not load the survey.
  // ~180 KB is the React/Next runtime alone; the budget guards against survey code creeping in.
  { page: 'index', budget: 200, forbid: [OCAI_MARKER, SURVEY_MARKER, ...ADMIN] },
];

/** First-party JS a prerendered page loads (module scripts only). */
function pageScripts(html) {
  // <script noModule> (legacy polyfills, ~39 KB) is never downloaded by browsers that
  // support modules, i.e. every browser the survey targets: not part of the initial JS.
  const legacy = new Set(
    [...html.matchAll(/<script[^>]*\bsrc="\/_next\/(static\/[^"]+?\.js)"[^>]*\bnoModule\b/gi)].map(
      (m) => m[1],
    ),
  );
  return [
    ...new Set([...html.matchAll(/\/_next\/(static\/[^"'\s]+?\.js)/g)].map((m) => m[1])),
  ].filter((src) => !legacy.has(src));
}

let failed = false;
for (const { page, budget: BUDGET_KB, forbid } of PAGES) {
  const htmlPath = `.next/server/app/${page}.html`;
  if (!existsSync(htmlPath)) {
    console.error(`${htmlPath} not found; run "npm run build" first.`);
    process.exit(1);
  }
  const scripts = pageScripts(readFileSync(htmlPath, 'utf8'));
  let total = 0;
  const leaks = new Set();
  for (const src of scripts) {
    const buf = readFileSync(`.next/${src}`);
    total += gzipSync(buf).length;
    const text = buf.toString('utf8');
    for (const m of forbid) if (text.includes(m)) leaks.add(m);
  }
  const kb = total / 1024;
  console.log(
    `/${page === 'index' ? '' : page}: ${scripts.length} scripts, ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB; noModule skipped)`,
  );
  if (kb > BUDGET_KB) {
    console.error(`  FAIL: initial JS over budget by ${(kb - BUDGET_KB).toFixed(1)} KB`);
    failed = true;
  }
  if (leaks.has(OCAI_MARKER)) {
    console.error('  FAIL: OCAI section is in the initial bundle; it must stay a dynamic import');
    failed = true;
  }
  if (leaks.has(SURVEY_MARKER)) {
    console.error('  FAIL: survey client code is in the homepage bundle');
    failed = true;
  }
  for (const [lib, marker] of Object.entries(ADMIN_MARKERS)) {
    if (leaks.has(marker)) {
      console.error(`  FAIL: ${lib} (admin only) is in this page's bundle`);
      failed = true;
    }
  }
}

// Self-test: every admin marker must occur somewhere in the client chunks (the admin pages
// load theirs through the RSC payload, not the prerendered shell), otherwise the per-page
// check above proves nothing.
{
  const seen = new Set();
  const files = readdirSync('.next/static/chunks', { recursive: true }).filter((f) =>
    String(f).endsWith('.js'),
  );
  for (const f of files) {
    const text = readFileSync(`.next/static/chunks/${f}`, 'utf8');
    for (const m of ADMIN) if (text.includes(m)) seen.add(m);
  }
  for (const [lib, marker] of Object.entries(ADMIN_MARKERS)) {
    if (!seen.has(marker)) {
      console.error(
        `FAIL: marker for ${lib} ("${marker}") not found in any admin chunk; update ADMIN_MARKERS`,
      );
      failed = true;
    }
  }
  if (seen.size === ADMIN.length)
    console.log(`admin-only markers found in admin chunks: ${ADMIN.length}/${ADMIN.length}`);
}
process.exit(failed ? 1 : 0);
