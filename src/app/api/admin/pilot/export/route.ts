// GET /api/admin/pilot/export?sep=semicolon|comma&version=V5|V4 — pilot evaluation CSV (one row per pilot
// response: duration, FV1–FV3 codes, FV_NOTE, OCAI_SAME). Same CSV rules as the main export
// (BOM, CRLF, quoted, formula guard). Never IP/UA. Audited as EXPORT.
import { connection } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { toCsv } from '@/lib/export/csv';
import type { ColumnKind } from '@/lib/export/columns';
import { parseVersion } from '@/lib/instrument/versions';
import { loadPilot } from '@/lib/pilot';
import { PILOT_CSV_HEADER, pilotCsvRows } from '@/lib/pilot/stats';
import { wibIso } from '@/lib/time/wib';

const KINDS: ColumnKind[] = ['text', 'text', 'int', 'int', 'int', 'int', 'text', 'int'];

export async function GET(request: Request) {
  await connection();
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const sep = url.searchParams.get('sep') === 'comma' ? 'comma' : 'semicolon';
  const version = parseVersion(url.searchParams.get('version'));
  const { rows } = await loadPilot(version);
  const body = toCsv(PILOT_CSV_HEADER, pilotCsvRows(rows, wibIso, version), {
    separator: sep === 'comma' ? ',' : ';',
    kinds: KINDS,
  });
  await prisma.auditLog.create({
    data: {
      adminId: auth.ctx.adminId,
      action: 'EXPORT',
      detail: { format: 'pilot-csv', mode: 'pilot', version, sep, rows: rows.length },
    },
  });
  const wib = new Date(Date.now() + 7 * 3600_000).toISOString();
  const stamp = `${wib.slice(0, 10).replace(/-/g, '')}-${wib.slice(11, 16).replace(':', '')}`;
  return new Response(new Uint8Array(Buffer.from(body, 'utf8')), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="survei-kementrans_${version}_pilot-evaluasi_${stamp}.csv"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
