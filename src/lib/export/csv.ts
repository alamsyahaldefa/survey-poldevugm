// CSV writer (R-25, project rules "Ekspor"): UTF-8 with BOM, CRLF, every cell quoted,
// formula-injection guard. Separator: semicolon (default; Excel with Indonesian locale) or
// comma. Decimals always use a dot, whatever the separator (documented in the codebook).
import type { ColumnKind } from './columns';
import type { Cell } from './records';

export type CsvSeparator = ';' | ',';
export const BOM = '﻿';
const RISKY = /^[=+\-@\t\r]/;
const NUMERIC = /^-?\d+(\.\d+)?$/;

/** Text starting with = + - @ TAB CR gets a leading apostrophe, unless it is a number. */
export function guardFormula(value: string): string {
  return RISKY.test(value) && !NUMERIC.test(value) ? `'${value}` : value;
}

export function formatCell(cell: Cell, kind: ColumnKind = 'text'): string {
  if (cell === null) return '';
  if (typeof cell === 'number') return kind === 'decimal' ? cell.toFixed(4) : String(cell);
  return guardFormula(cell);
}

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function toCsv(
  header: string[],
  rows: Cell[][],
  options: { separator: CsvSeparator; kinds?: ColumnKind[] },
): string {
  const line = (cells: string[]) => cells.map(quote).join(options.separator);
  const body = rows.map((r) => line(r.map((c, i) => formatCell(c, options.kinds?.[i]))));
  return BOM + [line(header.map(guardFormula)), ...body].join('\r\n') + '\r\n';
}
