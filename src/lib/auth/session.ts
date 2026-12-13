// Admin sessions in AdminSession (R-20). Server only.
import 'server-only';
import { prisma } from '@/lib/db';
import {
  CSRF_HEADER,
  csrfMatches,
  csrfTokenFor,
  hashSessionToken,
  newSessionToken,
  sameOrigin,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  sessionSecret,
} from './tokens';

export interface AdminContext {
  adminId: number;
  email: string;
  /** Raw cookie token; only used to derive the CSRF token. */
  token: string;
}

export async function createSession(adminId: number, now = new Date()) {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await prisma.adminSession.create({ data: { id: hashSessionToken(token), adminId, expiresAt } });
  return { token, expiresAt };
}

/** Valid, unexpired session for this cookie value, else null. */
export async function findSession(
  token: string | undefined,
  now = new Date(),
): Promise<AdminContext | null> {
  if (!token) return null;
  const row = await prisma.adminSession.findUnique({
    where: { id: hashSessionToken(token) },
    select: { expiresAt: true, admin: { select: { id: true, email: true } } },
  });
  if (!row || row.expiresAt <= now) return null;
  return { adminId: row.admin.id, email: row.admin.email, token };
}

export async function deleteSession(token: string) {
  await prisma.adminSession.deleteMany({ where: { id: hashSessionToken(token) } });
}

/** Removes expired sessions (arch §12 "Bersihkan sesi"); called on login/logout. */
export async function purgeExpiredSessions(now = new Date()) {
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lte: now } } });
}

export function csrfToken(ctx: AdminContext): string {
  return csrfTokenFor(sessionSecret(), ctx.token);
}

function cookieValue(request: Request): string | undefined {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === SESSION_COOKIE) return v.join('=');
  }
  return undefined;
}

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Guard for every /api/admin/* handler (the proxy checks too, but handlers must not rely on it).
 * Mutations also need the CSRF header and a same-origin request.
 */
export async function requireAdmin(
  request: Request,
): Promise<{ ok: true; ctx: AdminContext } | { ok: false; response: Response }> {
  const ctx = await findSession(cookieValue(request));
  if (!ctx)
    return { ok: false, response: Response.json({ error: 'unauthorized' }, { status: 401 }) };
  if (!SAFE.has(request.method)) {
    const csrfOk = csrfMatches(sessionSecret(), ctx.token, request.headers.get(CSRF_HEADER));
    if (!csrfOk || !sameOrigin(request.headers, request.url)) {
      return { ok: false, response: Response.json({ error: 'csrf' }, { status: 403 }) };
    }
  }
  return { ok: true, ctx };
}

/** Session of the current page request (Server Components), or null. */
export async function currentAdmin(): Promise<AdminContext | null> {
  const { cookies } = await import('next/headers');
  return findSession((await cookies()).get(SESSION_COOKIE)?.value);
}
