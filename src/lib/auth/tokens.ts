// Session and CSRF token primitives (R-20, arch §10). Pure functions, no DB.
// The raw session token lives only in the cookie; the DB keeps its SHA-256 (AdminSession.id),
// so a leaked table cannot be replayed. The CSRF token is HMAC(SESSION_SECRET, raw token):
// bound to the session, needs no extra column, and cannot be forged without the secret.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'admin_session';
export const CSRF_HEADER = 'x-csrf-token';
/** Absolute session lifetime: one working day. */
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function newSessionToken(): string {
  return randomBytes(32).toString('base64url'); // 256 bits
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function csrfTokenFor(secret: string, sessionToken: string): string {
  return createHmac('sha256', secret).update(`csrf|${sessionToken}`).digest('base64url');
}

export function csrfMatches(secret: string, sessionToken: string, given: string | null): boolean {
  if (!given) return false;
  const expected = Buffer.from(csrfTokenFor(secret, sessionToken));
  const actual = Buffer.from(given);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const DEV_SECRET = 'dev-only-session-secret';

/** Required in production; development and e2e fall back to a fixed, non-secret value. */
export function sessionSecret(env: Record<string, string | undefined> = process.env): string {
  const s = env.SESSION_SECRET;
  if (s) return s;
  if (env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set');
  return DEV_SECRET;
}

/** Cookie attributes required by R-20. Secure is always on (Chromium accepts it on localhost). */
export function sessionCookie(token: string, expires: Date) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: true,
    sameSite: 'lax' as const,
    path: '/',
    expires,
  };
}

/**
 * Mutations must also come from our own origin (defence in depth next to the CSRF token).
 * A missing Origin header (some non-browser clients) is left to the token check.
 */
export function sameOrigin(headers: Headers, requestUrl: string): boolean {
  const origin = headers.get('origin');
  if (!origin) return true;
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? new URL(requestUrl).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
