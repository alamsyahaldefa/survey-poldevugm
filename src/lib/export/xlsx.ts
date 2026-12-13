// XLSX (R-25): sheet `data` + sheet `codebook`. Numbers are number cells (scores with a
// 0.0000 format), text stays text: a value such as "=SUM(A1)" is stored as a string cell,
// never as a formula.
import 'server-only';
import ExcelJS from 'exceljs';
import type { ColumnKind } from './columns';
import { CODEBOOK_HEADER, type CodebookRow } from './codebook';
import type { Cell } from './records';

export async function toXlsx(
  header: string[],
  rows: Cell[][],
  kinds: ColumnKind[],
  codebook: CodebookRow[],
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Survei Budaya Organisasi';
  wb.created = new Date(0); // deterministic file; export time is in the audit log

  const data = wb.addWorksheet('data', { views: [{ state: 'frozen', ySplit: 1 }] });
  data.addRow(header).font = { bold: true };
  for (const r of rows) data.addRow(r.map((c) => c ?? null));
  kinds.forEach((k, i) => {
    const col = data.getColumn(i + 1);
    if (k === 'decimal') col.numFmt = '0.0000';
    if (k === 'text') col.numFmt = '@';
  });

  const cb = wb.addWorksheet('codebook', { views: [{ state: 'frozen', ySplit: 1 }] });
  cb.addRow(CODEBOOK_HEADER).font = { bold: true };
  for (const r of codebook) cb.addRow(r);
  cb.getColumn(2).width = 80;
  cb.getColumn(4).width = 50;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
