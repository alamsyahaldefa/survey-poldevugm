// PATCH /api/admin/responses/:id (R-24, arch §7): exclude or include again, with a reason.
// Never deletes. CSRF via proxy + requireAdmin. Audited (EXCLUDE / INCLUDE).
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { exclusionSchema } from '@/lib/validation/exclusion';

const idSchema = z.uuid();

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const id = idSchema.safeParse((await ctx.params).id);
  if (!id.success) return Response.json({ error: 'not_found' }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'validation', issues: [] }, { status: 422 });
  }
  const parsed = exclusionSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return Response.json({ error: 'validation', issues }, { status: 422 });
  }
  const { excluded, reason } = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.response.updateMany({
      where: { id: id.data },
      data: { excluded, excludedReason: excluded ? reason : null },
    });
    if (res.count === 0) return false;
    await tx.auditLog.create({
      data: {
        adminId: auth.ctx.adminId,
        action: excluded ? 'EXCLUDE' : 'INCLUDE',
        detail: { responseId: id.data, reason },
      },
    });
    return true;
  });
  if (!updated) return Response.json({ error: 'not_found' }, { status: 404 });
  return Response.json({ id: id.data, excluded, excludedReason: excluded ? reason : null });
}
