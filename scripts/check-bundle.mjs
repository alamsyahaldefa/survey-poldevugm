// Fails when the survey page's initial JS exceeds the PRD §8 budget, or when the
// Bagian IV (OCAI) chunk leaks into the initial bundle. Run after `next build`:
//   npm run build && npm run check:bundle
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 250;
// Survives minification; only present in src/components/survey/steps/OcaiSection.tsx.
const OCAI_MARKER = 'data-step-kind';
const PAGES = ['index']; // add 'pilot' when /pilot exists

let failed = false;
for (const page of PAGES) {
  const htmlPath = `.next/server/app/${page}.html`;
  if (!existsSync(htmlPath)) {
    console.error(`${htmlPath} not found; run "npm run build" first.`);
    process.exit(1);
  }
  const html = readFileSync(htmlPath, 'utf8');
  const scripts = [
    ...new Set([...html.matchAll(/\/_next\/(static\/[^"'\s]+?\.js)/g)].map((m) => m[1])),
  ];
  let total = 0;
  let ocaiLeak = false;
  for (const src of scripts) {
    const buf = readFileSync(`.next/${src}`);
    total += gzipSync(buf).length;
    if (buf.toString('utf8').includes(OCAI_MARKER)) ocaiLeak = true;
  }
  const kb = total / 1024;
  console.log(
    `/${page === 'index' ? '' : page}: ${scripts.length} scripts, ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`,
  );
  if (kb > BUDGET_KB) {
    console.error(`  FAIL: initial JS over budget by ${(kb - BUDGET_KB).toFixed(1)} KB`);
    failed = true;
  }
  if (ocaiLeak) {
    console.error('  FAIL: OCAI section is in the initial bundle; it must stay a dynamic import');
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
