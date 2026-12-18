// GET /api/admin/export (R-25, arch §5.5). CSV / XLSX / codebook CSV. Audited (R-26).
// Never includes IP or user agent (see src/lib/export/load.ts).
import { connection } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { codebookRows, CODEBOOK_HEADER } from '@/lib/export/codebook';
import { columnKind } from '@/lib/export/columns';
import { toCsv } from '@/lib/export/csv';
import { loadExportTable } from '@/lib/export/load';
import { exportFileName, parseExportQuery } from '@/lib/export/request';
import { toXlsx } from '@/lib/export/xlsx';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function GET(request: Request) {
  await connection();
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const q = parseExportQuery(new URL(request.url));
  const now = new Date();
  const separator = q.sep === 'comma' ? ',' : ';';
  const includePilot = q.mode !== 'official';

  let body: string | Buffer;
  let type: string;
  let name: string;
  let rowCount = 0;
  if (q.format === 'codebook') {
    body = toCsv(CODEBOOK_HEADER, codebookRows({ includePilot, version: q.version }), { separator });
    type = 'text/csv; charset=utf-8';
    name = exportFileName(q, now, 'csv');
  } else {
    const table = await loadExportTable({ mode: q.mode, excluded: q.excluded, version: q.version });
    const kinds = table.columns.map(columnKind);
    rowCount = table.rows.length;
    if (q.format === 'csv') {
      body = toCsv(table.columns, table.rows, { separator, kinds });
      type = 'text/csv; charset=utf-8';
      name = exportFileName(q, now, 'csv');
    } else {
      body = await toXlsx(table.columns, table.rows, kinds, codebookRows({ includePilot, version: q.version }));
      type = XLSX_TYPE;
      name = exportFileName(q, now, 'xlsx');
    }
  }

  await prisma.auditLog.create({
    data: {
      adminId: auth.ctx.adminId,
      action: 'EXPORT',
      detail: {
        format: q.format,
        version: q.version,
        mode: q.mode,
        excluded: q.excluded,
        sep: q.sep,
        rows: rowCount,
      },
    },
  });

  return new Response(new Uint8Array(typeof body === 'string' ? Buffer.from(body, 'utf8') : body), {
    headers: {
      'Content-Type': type,
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
