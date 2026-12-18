import { describe, expect, it } from 'vitest';
import instrument from '../../content/kuesioner_v4.json';
import instrumentV5 from '../../content/kuesioner_v5.json';
import ui from '../../content/ui_strings.json';
import { format } from '@/lib/instrument/ui';

function strings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === 'object') {
    return Object.entries(v)
      .filter(([k]) => !k.startsWith('_'))
      .flatMap(([, x]) => strings(x));
  }
  return [];
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const v4 = [...strings(instrument), ...strings(instrumentV5)].map(norm);
const isV4Text = (s: string) => {
  const n = norm(s);
  return v4.some((x) => x.includes(n) || (x.length >= 25 && n.includes(x)));
};

describe('ui_strings.json holds interface text only', () => {
  const uiTexts = strings(ui);

  // Short generic words (e.g. "Lanjutkan") may coincide with V4 wording; anything
  // sentence-length copied from V4 is a violation.
  it.each(uiTexts.filter((s) => s.length >= 25))('"%s" is not V4 text', (s) => {
    expect(isV4Text(s)).toBe(false);
  });

  it('guard detects copied V4 text (control)', () => {
    expect(isV4Text(instrument.d9Instruction)).toBe(true);
    expect(isV4Text(`Catatan: ${instrument.qs.A8.instruction}`)).toBe(true);
  });

  it('never names culture types', () => {
    expect(JSON.stringify(ui)).not.toMatch(/\b(Clan|Adhocracy|Market|Hierarchy)\b/);
  });

  it('format replaces placeholders', () => {
    expect(format(ui.ocai.valueText, { value: 7 })).toBe('7 dari 10');
    expect(format(ui.ocai.aspectCount, { filled: 3 })).toBe('3/8 terisi');
  });
});
