// Project rule: culture type names never reach the respondent side. They may live only in
// server-only modules (src/lib/scoring, src/lib/export) and the admin panel.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const NAMES = /\b(Clan|Adhocracy|Market|Hierarchy)\b/i;
const ROOTS = [
  'src/components',
  'src/app/(survey)',
  'src/app/page.tsx',
  'src/lib/instrument',
  'src/lib/validation',
  'src/lib/survey',
  'content/ui_strings.json',
  'content/kuesioner_v4.json',
];

function files(path: string): string[] {
  let st;
  try {
    st = statSync(path);
  } catch {
    return [];
  }
  if (st.isFile()) return [path];
  return readdirSync(path).flatMap((f) => files(join(path, f)));
}

describe('respondent-side sources', () => {
  it('contain no culture type names', () => {
    const hits = ROOTS.flatMap(files).filter((f) => NAMES.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
