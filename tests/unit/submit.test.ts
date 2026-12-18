// POST /api/responses handler (arch §7): 201 / 200 / 409 / 422 / 429, honeypot,
// server-side duration, IP/UA only in meta + HMAC.
import { beforeEach, describe, expect, it } from 'vitest';
import { clientIp, dupFingerprint, fingerprintSecret } from '@/lib/responses/fingerprint';
import { createRateLimiter, submitLimitPerHour } from '@/lib/responses/rateLimit';
import {
  durationSec,
  handleSubmit,
  type NewResponse,
  type SubmitDeps,
} from '@/lib/responses/submit';
import type { StatusSettings } from '@/lib/settings/status';
import { validAnswersV4, validPayload } from './fixtures';

const OPEN: StatusSettings = { isOpen: true, openAt: null, closeAt: null, pilotEnabled: false };
const IP = '203.0.113.7';
const UA = 'Mozilla/5.0 test';

let rows: Map<
  string,
  { row: NewResponse; meta: { ipAddress: string | null; userAgent: string | null } }
>;
let settings: StatusSettings;

function deps(over: Partial<SubmitDeps> = {}): SubmitDeps {
  return {
    settings: async () => settings,
    insert: async (row, meta) => {
      if (rows.has(row.id)) return false; // ON CONFLICT DO NOTHING
      rows.set(row.id, { row, meta });
      return true;
    },
    limiter: createRateLimiter(1000, 3_600_000),
    secret: () => 'test-secret',
    now: () => new Date('2026-12-20T03:00:00Z'),
    ...over,
  };
}

function req(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/responses', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': `${IP}, 10.0.0.1`,
      'user-agent': UA,
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  rows = new Map();
  settings = { ...OPEN };
});

describe('POST /api/responses', () => {
  it('201 for a new response; stores server duration, meta and fingerprint', async () => {
    const d = deps();
    const res = await handleSubmit(req(validPayload()), d);
    expect(res.status).toBe(201);
    const { row, meta } = rows.get(validPayload().submissionId as string)!;
    expect(row.durationSec).toBe(14 * 30);
    expect(row.mode).toBe('OFFICIAL');
    expect(meta).toEqual({ ipAddress: IP, userAgent: UA });
    expect(row.dupFingerprint).toBe(dupFingerprint('test-secret', IP, UA));
    // No raw IP/UA in the response row itself.
    expect(JSON.stringify(row)).not.toContain(IP);
    expect(JSON.stringify(row)).not.toContain(UA);
  });

  it('200 for the same submissionId again; still one row (idempotent)', async () => {
    const d = deps();
    expect((await handleSubmit(req(validPayload()), d)).status).toBe(201);
    expect((await handleSubmit(req(validPayload()), d)).status).toBe(200);
    expect(rows.size).toBe(1);
  });

  it('409 when the survey is closed or not open yet', async () => {
    settings = { ...OPEN, isOpen: false };
    expect((await handleSubmit(req(validPayload()), deps())).status).toBe(409);
    settings = { ...OPEN, closeAt: new Date('2026-12-01T00:00:00Z') };
    expect((await handleSubmit(req(validPayload()), deps())).status).toBe(409);
    expect(rows.size).toBe(0);
  });

  it('409 for pilot responses while pilot mode is off', async () => {
    expect((await handleSubmit(req(validPayload('PILOT')), deps())).status).toBe(409);
    settings = { ...OPEN, pilotEnabled: true };
    expect((await handleSubmit(req(validPayload('PILOT')), deps())).status).toBe(201);
  });

  it.each([
    ['malformed JSON', '{"submissionId":'],
    [
      'OCAI rating outside 1–10',
      { ...validPayload(), answers: { ...(validPayload().answers as object), OCAI_1A_EKS: 11 } },
    ],
    [
      'unrated OCAI slider',
      { ...validPayload(), answers: { ...(validPayload().answers as object), OCAI_1A_EKS: '' } },
    ],
    ['client-sent durationSec', { ...validPayload(), durationSec: 1 }],
    [
      'identity field',
      { ...validPayload(), answers: { ...(validPayload().answers as object), NIP: '1985' } },
    ],
    ['submissionId not a UUID', { ...validPayload(), submissionId: 'abc' }],
  ])('422 for %s, nothing stored', async (_label, body) => {
    const res = await handleSubmit(req(body), deps());
    expect(res.status).toBe(422);
    expect(rows.size).toBe(0);
  });

  it.each(['V4', 'V3'])('409 version_mismatch for a %s payload, nothing stored', async (v) => {
    const res = await handleSubmit(req({ ...validPayload(), instrumentVersion: v }), deps());
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'version_mismatch', expected: 'V5' });
    expect(rows.size).toBe(0);
  });

  it('a V4 answer set under the V5 version label is 422', async () => {
    const res = await handleSubmit(req({ ...validPayload(), answers: validAnswersV4() }), deps());
    expect(res.status).toBe(422);
    expect(rows.size).toBe(0);
  });

  it('422 body lists field paths but never echoes values', async () => {
    const body = {
      ...validPayload(),
      answers: { ...(validPayload().answers as object), A8_OTHER: 'x'.repeat(301) },
    };
    const json = await (await handleSubmit(req(body), deps())).json();
    expect(json.fields).toContain('answers.A8_OTHER');
    expect(JSON.stringify(json)).not.toContain('xxx');
  });

  it('honeypot filled → looks like success, nothing stored', async () => {
    const res = await handleSubmit(req({ ...validPayload(), website: 'http://spam' }), deps());
    expect(res.status).toBe(201);
    expect(rows.size).toBe(0);
  });

  it('429 once the per-IP limit is reached; other IPs are not affected', async () => {
    const d = deps({ limiter: createRateLimiter(2, 3_600_000) });
    const body = (id: string) => ({ ...validPayload(), submissionId: id });
    expect((await handleSubmit(req(body('11111111-1111-4111-8111-111111111111')), d)).status).toBe(
      201,
    );
    expect((await handleSubmit(req(body('22222222-2222-4222-8222-222222222222')), d)).status).toBe(
      201,
    );
    const blocked = await handleSubmit(req(body('33333333-3333-4333-8333-333333333333')), d);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('3600');
    const other = await handleSubmit(
      req(body('44444444-4444-4444-8444-444444444444'), { 'x-forwarded-for': '198.51.100.9' }),
      d,
    );
    expect(other.status).toBe(201);
  });
});

describe('helpers', () => {
  it('durationSec sums TIME_PAGE_0..13 only', () => {
    const t = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i), i]));
    expect(durationSec(t)).toBe(91);
  });

  it('rate limiter window slides', () => {
    const l = createRateLimiter(2, 1000);
    expect([l.hit('a', 0), l.hit('a', 10), l.hit('a', 20)]).toEqual([true, true, false]);
    expect(l.hit('a', 1001)).toBe(true); // first hit left the window
  });

  it('limit defaults to 60/hour and is configurable', () => {
    expect(submitLimitPerHour({})).toBe(60);
    expect(submitLimitPerHour({ RATE_LIMIT_SUBMIT_PER_HOUR: '120' })).toBe(120);
    expect(submitLimitPerHour({ RATE_LIMIT_SUBMIT_PER_HOUR: 'abc' })).toBe(60);
  });

  it('clientIp takes the first forwarded address and rejects junk', () => {
    const h = (v: Record<string, string>) => new Headers(v);
    expect(clientIp(h({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientIp(h({ 'x-forwarded-for': '::ffff:203.0.113.7' }))).toBe('203.0.113.7');
    expect(clientIp(h({ 'x-real-ip': '2001:db8::1' }))).toBe('2001:db8::1');
    expect(clientIp(h({ 'x-forwarded-for': 'not-an-ip' }))).toBeNull();
    expect(clientIp(h({}))).toBeNull();
  });

  it('fingerprint is a keyed hash, not the raw values', () => {
    const f = dupFingerprint('s', IP, UA);
    expect(f).toMatch(/^[0-9a-f]{64}$/);
    expect(f).not.toBe(dupFingerprint('other', IP, UA));
    expect(f).toBe(dupFingerprint('s', IP, UA));
  });

  it('FINGERPRINT_SECRET is required in production', () => {
    expect(() => fingerprintSecret({ NODE_ENV: 'production' })).toThrow();
    expect(fingerprintSecret({ NODE_ENV: 'production', FINGERPRINT_SECRET: 'k' })).toBe('k');
    expect(fingerprintSecret({ NODE_ENV: 'development' })).toBeTruthy();
  });
});
