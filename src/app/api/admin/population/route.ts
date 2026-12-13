// POST /api/admin/population: CSV `d8,d9,populasi` replaces all UnitPopulation rows (R-22).
// DELETE: removes them (rate falls back to SurveySettings.totalPopulation). CSRF via proxy +
// requireAdmin. Audited.
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { parsePopulationCsv, POPULATION_MAX_BYTES } from '@/lib/monitoring/population';

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > POPULATION_MAX_BYTES) {
    return Response.json(
      { errors: [{ line: 0, message: 'Berkas terlalu besar (maks. 64 KB).' }] },
      { status: 422 },
    );
  }
  const parsed = parsePopulationCsv(text);
  if (!parsed.ok) return Response.json({ errors: parsed.errors }, { status: 422 });

  const total = parsed.rows.reduce((a, r) => a + r.population, 0);
  await prisma.$transaction([
    prisma.unitPopulation.deleteMany({}),
    prisma.unitPopulation.createMany({ data: parsed.rows }),
    prisma.auditLog.create({
      data: {
        adminId: auth.ctx.adminId,
        action: 'POPULATION_UPLOAD',
        detail: { units: parsed.rows.length, total },
      },
    }),
  ]);
  return Response.json({ units: parsed.rows.length, total });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  await prisma.$transaction([
    prisma.unitPopulation.deleteMany({}),
    prisma.auditLog.create({
      data: { adminId: auth.ctx.adminId, action: 'POPULATION_CLEAR', detail: {} },
    }),
  ]);
  return Response.json({ ok: true });
}
