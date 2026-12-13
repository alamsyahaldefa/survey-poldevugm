// In-memory sliding-window rate limit (arch §10). Enough for one app instance. Loose on
// purpose: many employees share one office IP (project rules), so never block on IP alone.

export interface RateLimiter {
  /** Records one attempt for `key`; false when the limit for the window is exceeded. */
  hit(key: string, nowMs: number): boolean;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = 0;
  return {
    hit(key, nowMs) {
      const since = nowMs - windowMs;
      // Drop idle keys now and then so the map does not grow without bound.
      if (nowMs - lastSweep > windowMs) {
        for (const [k, list] of hits) if (list[list.length - 1] <= since) hits.delete(k);
        lastSweep = nowMs;
      }
      const list = (hits.get(key) ?? []).filter((t) => t > since);
      if (list.length >= limit) {
        hits.set(key, list);
        return false;
      }
      list.push(nowMs);
      hits.set(key, list);
      return true;
    },
  };
}

/** RATE_LIMIT_SUBMIT_PER_HOUR, default 60 (decision 2026-12-08, arch §10). */
export function submitLimitPerHour(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.RATE_LIMIT_SUBMIT_PER_HOUR);
  return Number.isInteger(n) && n > 0 ? n : 60;
}
