import { log } from '@/lib/observability/log';
import { reportError } from '@/lib/observability/sentry';
// POST /api/admin/login (R-20, arch §7): 200 + session cookie · 401 · 422 · 429.
// Nothing about the attempt (email, password, IP) is logged; the audit row holds only adminId.
import { setTimeout as sleep } from 'node:timers/promises';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { handleLogin, type LoginDeps } from '@/lib/auth/login';
import { createLoginThrottle } from '@/lib/auth/loginThrottle';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSession, purgeExpiredSessions } from '@/lib/auth/session';
import { sessionCookie } from '@/lib/auth/tokens';
import { randomBytes } from 'node:crypto';

const throttle = createLoginThrottle();
let dummy: Promise<string> | null = null;

const deps: LoginDeps = {
  throttle,
  findAdmin: (email) =>
    prisma.adminUser.findUnique({ where: { email }, select: { id: true, passwordHash: true } }),
  verify: verifyPassword,
  dummyHash: () => (dummy ??= hashPassword(randomBytes(16).toString('hex'))),
  startSession: async (adminId) => {
    await purgeExpiredSessions();
    const session = await createSession(adminId);
    await prisma.$transaction([
      prisma.adminUser.update({ where: { id: adminId }, data: { lastLoginAt: new Date() } }),
      prisma.auditLog.create({ data: { adminId, action: 'LOGIN', detail: {} } }),
    ]);
    return session;
  },
  sleep: (ms) => sleep(ms),
  now: () => Date.now(),
};

export async function POST(request: Request) {
  try {
    const result = await handleLogin(request, deps);
    if (result.status === 200) {
      (await cookies()).set(sessionCookie(result.session.token, result.session.expiresAt));
      return Response.json({ ok: true });
    }
    if (result.status === 429) {
      return Response.json(
        { error: 'rate_limited', retryAfterSec: result.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(result.retryAfterSec) } },
      );
    }
    return Response.json(
      { error: result.status === 401 ? 'invalid' : 'validation' },
      { status: result.status },
    );
  } catch (err) {
    log.error('request failed', {
      route: '/api/admin/login',
      method: 'POST',
      errorName: err instanceof Error ? err.name : 'unknown',
    });
    void reportError(err, '/api/admin/login');
    return Response.json({ error: 'server' }, { status: 500 });
  }
}
