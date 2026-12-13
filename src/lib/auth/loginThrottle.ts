// Login rate limit + progressive delay (R-20, arch §10). In memory: one app instance.
//
// Failures are counted per email and per client IP within a 15-minute window:
// - from the 4th failure for an email, each answer is delayed 1 s, 2 s, 4 s … (max 30 s);
// - 10 failures for an email → 429 until the window passes;
// - 100 failures from one IP → 429 (loose: many staff share one office IP, project rules).
// A successful login clears the email counter. The IP is never stored elsewhere or logged.

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const EMAIL_LOCK_AFTER = 10;
export const IP_LOCK_AFTER = 100;
const FREE_FAILURES = 3;
const MAX_DELAY_MS = 30_000;

export interface LoginThrottle {
  /** `delayMs`: allowed after waiting that long; `retryAfterSec`: locked out. */
  check(
    email: string,
    ip: string | null,
    nowMs: number,
  ): { delayMs: number } | { retryAfterSec: number };
  fail(email: string, ip: string | null, nowMs: number): void;
  succeed(email: string): void;
}

export function delayForFailures(failures: number): number {
  if (failures <= FREE_FAILURES) return 0;
  return Math.min(1000 * 2 ** (failures - FREE_FAILURES - 1), MAX_DELAY_MS);
}

export function createLoginThrottle(): LoginThrottle {
  const byEmail = new Map<string, number[]>();
  const byIp = new Map<string, number[]>();

  const recent = (map: Map<string, number[]>, key: string, nowMs: number) => {
    const list = (map.get(key) ?? []).filter((t) => t > nowMs - LOGIN_WINDOW_MS);
    if (list.length) map.set(key, list);
    else map.delete(key);
    return list;
  };
  const retryAfter = (list: number[], nowMs: number) =>
    Math.max(1, Math.ceil((list[0] + LOGIN_WINDOW_MS - nowMs) / 1000));

  return {
    check(email, ip, nowMs) {
      const e = recent(byEmail, email, nowMs);
      if (e.length >= EMAIL_LOCK_AFTER) return { retryAfterSec: retryAfter(e, nowMs) };
      if (ip) {
        const i = recent(byIp, ip, nowMs);
        if (i.length >= IP_LOCK_AFTER) return { retryAfterSec: retryAfter(i, nowMs) };
      }
      return { delayMs: delayForFailures(e.length) };
    },
    fail(email, ip, nowMs) {
      byEmail.set(email, [...recent(byEmail, email, nowMs), nowMs]);
      if (ip) byIp.set(ip, [...recent(byIp, ip, nowMs), nowMs]);
    },
    succeed(email) {
      byEmail.delete(email);
    },
  };
}
