// Client IP and duplicate fingerprint (arch §10). IP/UA go only to ResponseMeta and the
// HMAC below; they are never logged, exported or shown.
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

/** First address of X-Forwarded-For (set by Caddy), else X-Real-IP. Invalid → null. */
export function clientIp(headers: Headers): string | null {
  const raw =
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip')?.trim() || '';
  const ip = raw.startsWith('::ffff:') && isIP(raw.slice(7)) === 4 ? raw.slice(7) : raw;
  return isIP(ip) ? ip : null;
}

/** dupFingerprint = HMAC-SHA256(FINGERPRINT_SECRET, ip + '|' + ua). */
export function dupFingerprint(secret: string, ip: string | null, ua: string | null): string {
  return createHmac('sha256', secret)
    .update(`${ip ?? ''}|${ua ?? ''}`)
    .digest('hex');
}

const DEV_SECRET = 'dev-only-fingerprint-secret';

/** Required in production; development and e2e fall back to a fixed, non-secret value. */
export function fingerprintSecret(env: Record<string, string | undefined> = process.env): string {
  const s = env.FINGERPRINT_SECRET;
  if (s) return s;
  if (env.NODE_ENV === 'production') throw new Error('FINGERPRINT_SECRET is not set');
  return DEV_SECRET;
}
