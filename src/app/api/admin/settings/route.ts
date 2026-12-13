// GET/PUT /api/admin/settings (R-21, arch §7). PUT is CSRF-protected and audited.
import { connection } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth/session';
import { getAdminSettings } from '@/lib/settings';
import { settingsSchema } from '@/lib/validation/settings';

export async function GET(request: Request) {
  await connection();
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  return Response.json(await getAdminSettings());
}

export async function PUT(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'validation', issues: [] }, { status: 422 });
  }
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return Response.json({ error: 'validation', issues }, { status: 422 });
  }
  const before = await getAdminSettings();
  const data = parsed.data;
  const changed = (Object.keys(data) as (keyof typeof data)[]).filter(
    (k) =>
      String(before[k] instanceof Date ? (before[k] as Date).toISOString() : before[k]) !==
      String(data[k] instanceof Date ? (data[k] as Date).toISOString() : data[k]),
  );
  await prisma.$transaction([
    prisma.surveySettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } }),
    prisma.auditLog.create({
      data: { adminId: auth.ctx.adminId, action: 'SETTINGS_UPDATE', detail: { changed } },
    }),
  ]);
  return Response.json(await getAdminSettings());
}
