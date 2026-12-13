import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { codebookRows } from '@/lib/export/codebook';
import { columnKind, exportColumns } from '@/lib/export/columns';
import { BOM, formatCell, guardFormula, toCsv } from '@/lib/export/csv';
import { exportTable, type ExportSource } from '@/lib/export/records';
import { exportFileName, parseExportQuery } from '@/lib/export/request';
import { toXlsx } from '@/lib/export/xlsx';
import { validAnswers } from './fixtures';

/** Minimal RFC 4180 parser for the tests (quoted cells, "" escapes, CRLF). */
function parseCsv(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let i = 0;
  let quoted = false;
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 2;
      } else {
        if (c === '"') quoted = false;
        else cell += c;
        i++;
      }
    } else if (c === '"') {
      quoted = true;
      i++;
    } else if (c === sep) {
      row.push(cell);
      cell = '';
      i++;
    } else if (c === '\r' && text[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 2;
    } else throw new Error(`Unquoted char ${JSON.stringify(c)} at ${i}`);
  }
  return rows;
}

const pageTimes = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i), 30 + i]));
function source(over: Partial<ExportSource> = {}): ExportSource {
  return {
    id: '3f1c2a8e-9b7d-4c1e-8f2a-6d5e4c3b2a10',
    mode: 'OFFICIAL',
    instrumentVersion: 'V4',
    submittedAt: new Date('2027-01-05T16:30:00Z'), // 23.30 WIB
    durationSec: 609,
    pageTimes,
    answers: validAnswers(),
    excluded: false,
    excludedReason: null,
    dupFingerprint: 'fp',
    ...over,
  };
}

describe('export row from the fixture (PRD §7.2)', () => {
  const t = exportTable([source()], { mode: 'official', excluded: 'exclude' }, 300);
  const rec = Object.fromEntries(t.columns.map((c, i) => [c, t.rows[0][i]]));

  it('header = exportColumns, no IP/UA anywhere', () => {
    expect(t.columns).toEqual(exportColumns({ includePilot: false }));
    expect(t.columns.join(',')).not.toMatch(/ip|user.?agent|\bUA\b|fingerprint/i);
    expect(JSON.stringify(t.rows)).not.toContain('fp');
  });

  it('metadata, WAKTU in WIB, codes and dummies', () => {
    expect(rec).toMatchObject({
      ID: '3f1c2a8e-9b7d-4c1e-8f2a-6d5e4c3b2a10',
      MODE: 'OFFICIAL',
      VERSION: 'V4',
      WAKTU: '2027-01-05T23:30:00+07:00',
      DURASI_DETIK: 609,
      D1: 2,
      D8: 1,
      D9: 105,
      A1_1: 3,
      A7: 4,
      A8: '1|4|12',
      A8_OPT_1: 1,
      A8_OPT_2: 0,
      A8_OPT_12: 1,
      A8_OTHER: 'Rapat koordinasi mingguan',
      A9: '13',
      A9_OTHER: '',
      OCAI_1A_CUR: 40,
      OCAI_6D_PREF: 20,
      TIME_PAGE_0: 30,
      TIME_PAGE_13: 43,
    });
  });

  it('scores 4 decimals as numbers; flags; OCAI_SAME; exclusion', () => {
    expect(rec).toMatchObject({
      Clan_CUR: 40,
      Clan_PREF: 25,
      Clan_GAP: -15,
      Market_GAP: 10,
      FLAG_DUP: 0,
      FLAG_SPEED: 0,
      FLAG_STRAIGHT: 1, // fixture: every matrix row = 3
      OCAI_SAME: 0,
      EXCLUDED: 0,
      EXCLUDED_REASON: '',
    });
    const odd = { ...validAnswers() };
    [40, 25, 10, 50, 30, 0].forEach((v, i) => {
      odd[`OCAI_${i + 1}A_CUR`] = v;
      odd[`OCAI_${i + 1}B_CUR`] = 100 - v - 20;
      odd[`OCAI_${i + 1}C_CUR`] = 10;
      odd[`OCAI_${i + 1}D_CUR`] = 10;
    });
    const t2 = exportTable(
      [source({ answers: odd })],
      { mode: 'official', excluded: 'exclude' },
      300,
    );
    const clan = t2.rows[0][t2.columns.indexOf('Clan_CUR')];
    expect(clan).toBe(25.8333); // 155/6 rounded at export only
  });

  it('filters mode/excluded; pilot adds FV columns; DUP across rows; SPEED from settings', () => {
    const rows = [
      source({ id: 'a', dupFingerprint: 'same' }),
      source({ id: 'b', dupFingerprint: 'same', submittedAt: new Date('2027-01-05T18:00:00Z') }),
      source({ id: 'c', excluded: true, excludedReason: 'Uji', durationSec: 100 }),
      source({ id: 'd', mode: 'PILOT', answers: validAnswers('PILOT') }),
    ];
    const ids = (t: ReturnType<typeof exportTable>) => t.rows.map((r) => r[0]);
    expect(ids(exportTable(rows, { mode: 'official', excluded: 'exclude' }, 300))).toEqual([
      'a',
      'b',
    ]);
    const inc = exportTable(rows, { mode: 'official', excluded: 'include' }, 300);
    expect(ids(inc)).toEqual(['a', 'c', 'b']);
    const c = inc.rows[1];
    expect([c[inc.columns.indexOf('EXCLUDED')], c[inc.columns.indexOf('EXCLUDED_REASON')]]).toEqual(
      [1, 'Uji'],
    );
    expect(c[inc.columns.indexOf('FLAG_SPEED')]).toBe(1);
    expect(inc.rows[0][inc.columns.indexOf('FLAG_DUP')]).toBe(1);
    const pilot = exportTable(rows, { mode: 'pilot', excluded: 'exclude' }, 300);
    expect(pilot.columns.slice(-4)).toEqual(['FV1', 'FV2', 'FV3', 'FV_NOTE']);
    expect(ids(pilot)).toEqual(['d']);
    const all = exportTable(rows, { mode: 'all', excluded: 'exclude' }, 300);
    expect(all.rows[0][all.columns.indexOf('FV_NOTE')]).toBeNull(); // official row: not applicable
  });
});

describe('CSV', () => {
  const header = ['ID', 'A8_OTHER', 'Clan_GAP', 'DURASI_DETIK'];
  const kinds = header.map(columnKind);
  const rows = [
    ['x1', 'Rapat; koordinasi, "mingguan"\nbaris 2', -0.8333, 609],
    ['x2', '=HYPERLINK("http://evil")', 25.8333, 0],
    ['x3', '+62 812', 0, null],
    ['x4', '-5', 1.5, 1],
    ['x5', '@SUM(A1)', -15, 2],
    ['x6', '\tcmd', 0.1, 3],
  ];

  it('semicolon (default): BOM, CRLF, every cell quoted, ; and , inside text survive', () => {
    const csv = toCsv(header, rows, { separator: ';', kinds });
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    const body = csv.slice(1);
    expect(body.split('\r\n')[0]).toBe('"ID";"A8_OTHER";"Clan_GAP";"DURASI_DETIK"');
    expect(body.replace(/"[^"]*(""[^"]*)*"/g, '').replace(/[;\r\n]/g, '')).toBe(''); // all quoted
    const parsed = parseCsv(body, ';');
    expect(parsed).toHaveLength(7);
    expect(parsed[1]).toEqual(['x1', 'Rapat; koordinasi, "mingguan"\nbaris 2', '-0.8333', '609']);
  });

  it('comma separator parses to the same cells', () => {
    const a = parseCsv(toCsv(header, rows, { separator: ';', kinds }).slice(1), ';');
    const b = parseCsv(toCsv(header, rows, { separator: ',', kinds }).slice(1), ',');
    expect(b).toEqual(a);
  });

  it('decimals use a dot and 4 places, also with the semicolon separator', () => {
    const parsed = parseCsv(toCsv(header, rows, { separator: ';', kinds }).slice(1), ';');
    expect(parsed.slice(1).map((r) => r[2])).toEqual([
      '-0.8333',
      '25.8333',
      '0.0000',
      '1.5000',
      '-15.0000',
      '0.1000',
    ]);
  });

  it('formula injection: = + - @ TAB CR get an apostrophe, numbers do not; empty stays empty', () => {
    const parsed = parseCsv(toCsv(header, rows, { separator: ';', kinds }).slice(1), ';');
    expect(parsed[2][1]).toBe(`'=HYPERLINK("http://evil")`);
    expect(parsed[3][1]).toBe("'+62 812");
    expect(parsed[3][3]).toBe('');
    expect(parsed[4][1]).toBe('-5'); // numeric text
    expect(parsed[5][1]).toBe("'@SUM(A1)");
    expect(parsed[6][1]).toBe("'\tcmd");
    expect(guardFormula('\rx')).toBe("'\rx");
    expect(formatCell(-3, 'int')).toBe('-3');
  });
});

describe('XLSX', () => {
  it('sheets data + codebook; numbers stay numbers; formula-like text stays text', async () => {
    const t = exportTable(
      [source({ answers: { ...validAnswers(), A8_OTHER: '=1+1' } })],
      { mode: 'official', excluded: 'exclude' },
      300,
    );
    const buf = await toXlsx(
      t.columns,
      t.rows,
      t.columns.map(columnKind),
      codebookRows({ includePilot: false }),
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['data', 'codebook']);
    const data = wb.getWorksheet('data')!;
    const header = (data.getRow(1).values as unknown[]).slice(1);
    expect(header).toEqual(t.columns);
    const cell = (name: string) => data.getRow(2).getCell(t.columns.indexOf(name) + 1);
    expect(cell('Clan_GAP').value).toBe(-15);
    expect(cell('Clan_GAP').type).toBe(ExcelJS.ValueType.Number);
    expect(cell('Clan_GAP').numFmt).toBe('0.0000');
    expect(cell('D9').value).toBe(105);
    expect(cell('A8_OTHER').value).toBe('=1+1');
    expect(cell('A8_OTHER').type).toBe(ExcelJS.ValueType.String);
    expect(cell('WAKTU').value).toBe('2027-01-05T23:30:00+07:00');
    expect(header.join(',')).not.toMatch(/ip|agent/i);
    expect(wb.getWorksheet('codebook')!.getRow(1).values).toEqual([
      undefined,
      'VARIABEL',
      'LABEL',
      'NILAI',
      'LABEL_NILAI',
    ]);
  });
});

describe('codebook', () => {
  it('covers every export column, in order, and documents the decimal dot', () => {
    for (const includePilot of [false, true]) {
      const rows = codebookRows({ includePilot });
      const vars = [...new Set(rows.map((r) => r[0]).filter((v) => v !== '(catatan)'))];
      expect(vars).toEqual(exportColumns({ includePilot }));
    }
    const rows = codebookRows({ includePilot: false });
    expect(rows[0][1]).toContain('Pemisah desimal selalu titik');
    expect(rows.find((r) => r[0] === 'Clan_GAP')![3]).toContain('pemisah desimal TITIK');
    expect(rows.filter((r) => r[0] === 'D9')).toHaveLength(33);
    expect(rows.find((r) => r[0] === 'A8_OPT_1')![1]).toMatch(/^A8 — /);
    expect(JSON.stringify(rows)).not.toMatch(/user.?agent|ip_address/i);
  });
});

describe('export request', () => {
  it('defaults: xlsx, official, exclude, semicolon', () => {
    expect(parseExportQuery(new URL('http://x/api/admin/export'))).toEqual({
      format: 'xlsx',
      mode: 'official',
      excluded: 'exclude',
      sep: 'semicolon',
    });
    expect(
      parseExportQuery(new URL('http://x/?format=csv&mode=all&excluded=include&sep=comma')),
    ).toEqual({
      format: 'csv',
      mode: 'all',
      excluded: 'include',
      sep: 'comma',
    });
  });

  it('file name carries the WIB time', () => {
    const q = parseExportQuery(new URL('http://x/?format=csv'));
    expect(exportFileName(q, new Date('2027-01-05T16:30:00Z'), 'csv')).toBe(
      'survei-kementrans_official_20270105-2330.csv',
    );
  });
});
