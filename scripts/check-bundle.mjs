// Fails when a survey page's initial JS exceeds the PRD §8 budget, when the Bagian IV (OCAI)
// chunk leaks into the initial bundle, or when the portal homepage loads survey code.
// Run after `next build`:
//   npm run build && npm run check:bundle
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Survives minification; only present in src/components/survey/steps/OcaiSection.tsx.
const OCAI_MARKER = 'data-step-kind';
// Survives minification; only present in the survey client (SurveyApp form marker).
const SURVEY_MARKER = 'data-ready';
const PAGES = [
  { page: 'budayakementrans', budget: 250, forbid: [OCAI_MARKER] },
  { page: 'budayakementrans/pilot', budget: 250, forbid: [OCAI_MARKER] },
  // Portal homepage: Server Components only, measured separately, must not load the survey.
  // ~180 KB is the React/Next runtime alone; the budget guards against survey code creeping in.
  { page: 'index', budget: 200, forbid: [OCAI_MARKER, SURVEY_MARKER] },
];

let failed = false;
for (const { page, budget: BUDGET_KB, forbid } of PAGES) {
  const htmlPath = `.next/server/app/${page}.html`;
  if (!existsSync(htmlPath)) {
    console.error(`${htmlPath} not found; run "npm run build" first.`);
    process.exit(1);
  }
  const html = readFileSync(htmlPath, 'utf8');
  // <script noModule> (legacy polyfills, ~39 KB) is never downloaded by browsers that
  // support modules, i.e. every browser the survey targets: not part of the initial JS.
  const legacy = new Set(
    [...html.matchAll(/<script[^>]*\bsrc="\/_next\/(static\/[^"]+?\.js)"[^>]*\bnoModule\b/gi)].map(
      (m) => m[1],
    ),
  );
  const scripts = [
    ...new Set([...html.matchAll(/\/_next\/(static\/[^"'\s]+?\.js)/g)].map((m) => m[1])),
  ].filter((src) => !legacy.has(src));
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
    `/${page === 'index' ? '' : page}: ${scripts.length} scripts, ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB; ${legacy.size} noModule skipped)`,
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
}
process.exit(failed ? 1 : 0);
