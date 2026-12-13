// CSV `d8,d9,populasi` → UnitPopulation rows (R-22). Pure; unit codes come from the
// instrument loader (d9ByD8), so the file can only name units that exist in V4.
//
// Rules: header `d8,d9,populasi` (comma or semicolon, as Excel id-ID saves it), optional
// UTF-8 BOM, CRLF or LF, blank lines ignored; whole numbers only; D9 must belong to D8;
// each unit once; every unit present (the sum replaces N = 746, so a partial file would
// understate the population and overstate the response rate).
import { d9ByD8 } from '@/lib/instrument';

export interface PopulationRow {
  d8Code: number;
  d9Code: number;
  population: number;
}

export interface CsvError {
  /** 1-based line in the file; 0 = file-level. */
  line: number;
  message: string;
}

export const POPULATION_MAX_BYTES = 64 * 1024;
export const POPULATION_MAX_PER_UNIT = 100_000;
const MAX_ERRORS = 50;

export function parsePopulationCsv(
  text: string,
): { ok: true; rows: PopulationRow[] } | { ok: false; errors: CsvError[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const errors: CsvError[] = [];
  const fail = (line: number, message: string) => {
    if (errors.length < MAX_ERRORS) errors.push({ line, message });
  };

  const headerIndex = lines.findIndex((l) => l.trim() !== '');
  if (headerIndex < 0) return { ok: false, errors: [{ line: 0, message: 'Berkas kosong.' }] };
  const header = lines[headerIndex];
  const sep = header.includes(';') ? ';' : ',';
  const cols = header.split(sep).map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase());
  if (cols.join(',') !== 'd8,d9,populasi') {
    return {
      ok: false,
      errors: [{ line: headerIndex + 1, message: 'Baris judul harus: d8,d9,populasi' }],
    };
  }

  const rows: PopulationRow[] = [];
  const seen = new Map<number, number>(); // d9 → line
  for (let i = headerIndex + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim() === '') continue;
    const line = i + 1;
    const cells = raw.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length !== 3) {
      fail(line, `Harus 3 kolom, ditemukan ${cells.length}.`);
      continue;
    }
    if (!cells.every((c) => /^\d+$/.test(c))) {
      fail(line, 'Semua kolom harus bilangan bulat tanpa tanda, titik, atau koma.');
      continue;
    }
    const [d8, d9, population] = cells.map(Number);
    const units = d9ByD8.get(d8);
    if (!units) {
      fail(line, `Kode d8 ${d8} tidak dikenal (1–${d9ByD8.size}).`);
      continue;
    }
    if (!units.some((u) => u.code === d9)) {
      const codes = units.map((u) => u.code);
      fail(
        line,
        `Kode d9 ${d9} bukan unit milik d8 ${d8} (${codes[0]}–${codes[codes.length - 1]}).`,
      );
      continue;
    }
    if (population > POPULATION_MAX_PER_UNIT) {
      fail(line, `Populasi maksimal ${POPULATION_MAX_PER_UNIT.toLocaleString('id-ID')}.`);
      continue;
    }
    const prev = seen.get(d9);
    if (prev) {
      fail(line, `Unit d9 ${d9} sudah ada di baris ${prev}.`);
      continue;
    }
    seen.set(d9, line);
    rows.push({ d8Code: d8, d9Code: d9, population });
  }

  if (errors.length === 0) {
    const missing = [...d9ByD8.values()].flat().filter((u) => !seen.has(u.code));
    if (missing.length) {
      fail(
        0,
        `Unit belum ada di berkas (${missing.length}): ${missing.map((u) => u.code).join(', ')}.`,
      );
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, rows };
}
