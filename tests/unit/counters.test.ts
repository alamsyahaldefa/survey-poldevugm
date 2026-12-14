import { describe, expect, it, vi } from 'vitest';
import { handleCounter } from '@/lib/counters/handler';
import { createRateLimiter } from '@/lib/responses/rateLimit';

const req = (body: unknown, ip = '203.0.113.5') =>
  new Request('http://x/api/survey-start', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

function deps(limit = 3) {
  return {
    limiter: createRateLimiter(limit, 3_600_000),
    now: () => 1_000,
    insert: vi.fn(async () => {}),
  };
}

describe('handleCounter', () => {
  it('stores the mode only and answers 204', async () => {
    const d = deps();
    expect((await handleCounter(req({ mode: 'PILOT' }), d)).status).toBe(204);
    expect(d.insert).toHaveBeenCalledWith('PILOT');
  });

  it('rejects anything but { mode } with 422', async () => {
    const d = deps(10);
    for (const b of ['nope', {}, { mode: 'X' }, { mode: 'PILOT', ip: '1.2.3.4' }]) {
      expect((await handleCounter(req(b), d)).status).toBe(422);
    }
    expect(d.insert).not.toHaveBeenCalled();
  });

  it('rate-limits per IP: over the limit → 429, nothing stored; other IPs unaffected', async () => {
    const d = deps(3);
    for (let i = 0; i < 3; i++)
      expect((await handleCounter(req({ mode: 'OFFICIAL' }), d)).status).toBe(204);
    const blocked = await handleCounter(req({ mode: 'OFFICIAL' }), d);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('3600');
    expect(d.insert).toHaveBeenCalledTimes(3);
    expect((await handleCounter(req({ mode: 'OFFICIAL' }, '198.51.100.7'), d)).status).toBe(204);
  });
});
