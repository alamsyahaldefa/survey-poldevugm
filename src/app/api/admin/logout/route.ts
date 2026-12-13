// POST /api/admin/logout (R-20): deletes the session row and the cookie. CSRF-protected.
import { cookies } from 'next/headers';
import { deleteSession, purgeExpiredSessions, requireAdmin } from '@/lib/auth/session';
import { SESSION_COOKIE } from '@/lib/auth/tokens';

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  await deleteSession(auth.ctx.token);
  await purgeExpiredSessions();
  (await cookies()).delete({
    name: SESSION_COOKIE,
    path: '/',
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
  });
  return Response.json({ ok: true });
}
