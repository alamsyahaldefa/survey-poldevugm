// WCAG 2.1 contrast of the palette tokens actually used together (1.4.3 text ≥ 4.5,
// 1.4.11 UI components/graphics ≥ 3). Reads the tokens from tailwind.css, so a palette
// change that breaks a pair fails here.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/app/tailwind.css'), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --color-${name} missing`);
  return m[1];
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const WHITE = '#ffffff';
const ERROR_BG = '#fdf3f2'; // ErrorSummary / send-error panel

describe('palette contrast', () => {
  it('reference values', () => {
    expect(contrast('#000000', WHITE)).toBeCloseTo(21, 5);
    // Old V3 accent: below 4.5 for text; must not come back as a text colour.
    expect(contrast('#d87932', WHITE)).toBeLessThan(4.5);
  });

  const text: [string, string][] = [
    ['ink', 'white'],
    ['ink', 'brand-tint'],
    ['ink', 'surface'],
    ['muted', 'white'],
    ['muted', 'surface'],
    ['muted', 'brand-tint'],
    ['muted', 'ivory'],
    ['brand', 'white'],
    ['brand', 'brand-tint'],
    ['brand-dark', 'white'],
    ['brand-dark', 'brand-tint'],
    ['error', 'white'],
    ['valid', 'white'],
  ];
  it.each(text)('text %s on %s ≥ 4.5:1', (fg, bg) => {
    const b = bg === 'white' ? WHITE : token(bg);
    expect(contrast(token(fg), b)).toBeGreaterThanOrEqual(4.5);
  });

  it('white text on brand buttons and error text on its panel ≥ 4.5:1', () => {
    expect(contrast(WHITE, token('brand'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(WHITE, token('brand-dark'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('error'), ERROR_BG)).toBeGreaterThanOrEqual(4.5);
  });

  it('progress bar fill ≥ 3:1 against its track and the card', () => {
    expect(contrast(token('brand-light'), token('brand-tint'))).toBeGreaterThanOrEqual(3);
    expect(contrast(token('brand-light'), WHITE)).toBeGreaterThanOrEqual(3);
  });

  it('input borders, focus outline and stepper dots ≥ 3:1 on white', () => {
    expect(contrast(token('brand-light'), WHITE)).toBeGreaterThanOrEqual(3); // text inputs
    expect(contrast(token('brand'), WHITE)).toBeGreaterThanOrEqual(3); // focus outline
    expect(contrast(token('error'), WHITE)).toBeGreaterThanOrEqual(3); // invalid border
  });
});
