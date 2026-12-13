import { describe, expect, it, vi } from 'vitest';
import { handleLogin, type LoginDeps } from '@/lib/auth/login';
import {
  createLoginThrottle,
  delayForFailures,
  EMAIL_LOCK_AFTER,
  IP_LOCK_AFTER,
  LOGIN_WINDOW_MS,
} from '@/lib/auth/loginThrottle';
import {
  csrfMatches,
  csrfTokenFor,
  hashSessionToken,
  newSessionToken,
  sameOrigin,
  sessionCookie,
  sessionSecret,
} from '@/lib/auth/tokens';
import { safeNext } from '@/components/admin/LoginForm';

describe('session tokens (R-20)', () => {
  it('are 256-bit random and stored only as SHA-256', () => {
    const a = newSessionToken();
    expect(Buffer.from(a, 'base64url')).toHaveLength(32);
    expect(a).not.toBe(newSessionToken());
    expect(hashSessionToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(a)).not.toContain(a);
  });

  it('cookie is HttpOnly, Secure, SameSite=Lax', () => {
    const c = sessionCookie('t', new Date(0));
    expect(c).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  });

  it('CSRF token is bound to session and secret', () => {
    const t = newSessionToken();
    const csrf = csrfTokenFor('s', t);
    expect(csrfMatches('s', t, csrf)).toBe(true);
    expect(csrfMatches('s', newSessionToken(), csrf)).toBe(false);
    expect(csrfMatches('other', t, csrf)).toBe(false);
    expect(csrfMatches('s', t, null)).toBe(false);
    expect(csrfMatches('s', t, '')).toBe(false);
    expect(csrfMatches('s', t, csrf.slice(1))).toBe(false);
  });

  it('SESSION_SECRET is required in production only', () => {
    expect(() => sessionSecret({ NODE_ENV: 'production' })).toThrow();
    expect(sessionSecret({ NODE_ENV: 'production', SESSION_SECRET: 'x' })).toBe('x');
    expect(sessionSecret({ NODE_ENV: 'development' })).toBeTruthy();
  });

  it('sameOrigin rejects a foreign Origin', () => {
    const h = (o: Record<string, string>) => new Headers(o);
    const url = 'http://app.test/api/admin/settings';
    expect(sameOrigin(h({ host: 'app.test', origin: 'http://app.test' }), url)).toBe(true);
    expect(sameOrigin(h({ host: 'app.test', origin: 'https://evil.test' }), url)).toBe(false);
    expect(sameOrigin(h({ host: 'app.test', origin: 'null' }), url)).toBe(false);
    expect(sameOrigin(h({ host: 'app.test' }), url)).toBe(true);
  });
});

describe('login throttle', () => {
  it('progressive delay: 3 free failures, then 1 s doubling to 30 s', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 8, 20].map(delayForFailures)).toEqual([
      0, 0, 0, 0, 1000, 2000, 4000, 16000, 30000,
    ]);
  });

  it('locks an email after 10 failures, until the window passes', () => {
    const t = createLoginThrottle();
    for (let i = 0; i < EMAIL_LOCK_AFTER; i++) t.fail('a@x', null, 1000 + i);
    expect(t.check('a@x', null, 2000)).toHaveProperty('retryAfterSec');
    expect(t.check('b@x', null, 2000)).toEqual({ delayMs: 0 });
    expect(t.check('a@x', null, 1000 + EMAIL_LOCK_AFTER + LOGIN_WINDOW_MS)).toEqual({ delayMs: 0 });
  });

  it('success clears the email counter', () => {
    const t = createLoginThrottle();
    for (let i = 0; i < 5; i++) t.fail('a@x', null, 0);
    expect(t.check('a@x', null, 1)).toEqual({ delayMs: 2000 });
    t.succeed('a@x');
    expect(t.check('a@x', null, 1)).toEqual({ delayMs: 0 });
  });

  it('IP limit is loose (shared office IP)', () => {
    const t = createLoginThrottle();
    for (let i = 0; i < IP_LOCK_AFTER - 1; i++) t.fail(`u${i}@x`, '10.0.0.1', 0);
    expect(t.check('new@x', '10.0.0.1', 1)).toEqual({ delayMs: 0 });
    t.fail('last@x', '10.0.0.1', 0);
    expect(t.check('new@x', '10.0.0.1', 1)).toHaveProperty('retryAfterSec');
    expect(t.check('new@x', '10.0.0.2', 1)).toEqual({ delayMs: 0 });
  });
});

function deps(over: Partial<LoginDeps> = {}): LoginDeps {
  return {
    throttle: createLoginThrottle(),
    findAdmin: async (email) => (email === 'admin@x.id' ? { id: 7, passwordHash: 'H' } : null),
    verify: async (hash, pw) => hash === 'H' && pw === 'right',
    dummyHash: async () => 'DUMMY',
    startSession: async () => ({ token: 'tok', expiresAt: new Date(1) }),
    sleep: async () => {},
    now: () => 0,
    ...over,
  };
}
const req = (body: unknown) =>
  new Request('http://x/api/admin/login', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('handleLogin', () => {
  it('200 with session for valid credentials (email normalised)', async () => {
    const r = await handleLogin(req({ email: ' Admin@X.id ', password: 'right' }), deps());
    expect(r).toEqual({ status: 200, session: { token: 'tok', expiresAt: new Date(1) } });
  });

  it('401 for wrong password and for unknown email (dummy hash still verified)', async () => {
    const verify = vi.fn(async () => false);
    const d = deps({ verify });
    expect(await handleLogin(req({ email: 'admin@x.id', password: 'no' }), d)).toEqual({
      status: 401,
    });
    expect(await handleLogin(req({ email: 'who@x.id', password: 'no' }), d)).toEqual({
      status: 401,
    });
    expect(verify).toHaveBeenLastCalledWith('DUMMY', 'no');
  });

  it('422 for bad body', async () => {
    expect(await handleLogin(req('{'), deps())).toEqual({ status: 422 });
    expect(await handleLogin(req({ email: 'a', password: '' }), deps())).toEqual({ status: 422 });
    expect(await handleLogin(req({ email: 'a', password: 'b', x: 1 }), deps())).toEqual({
      status: 422,
    });
  });

  it('delays after repeated failures, then 429', async () => {
    const sleep = vi.fn(async () => {});
    const d = deps({ sleep });
    for (let i = 0; i < EMAIL_LOCK_AFTER; i++) {
      await handleLogin(req({ email: 'admin@x.id', password: 'no' }), d);
    }
    expect(sleep).toHaveBeenCalledWith(1000);
    const r = await handleLogin(req({ email: 'admin@x.id', password: 'right' }), d);
    expect(r.status).toBe(429);
  });
});

describe('safeNext (no open redirect)', () => {
  it.each([
    ['/admin/settings', '/admin/settings'],
    ['/admin', '/admin'],
    [null, '/admin'],
    ['//evil.test', '/admin'],
    ['https://evil.test/admin', '/admin'],
    ['/adminx', '/admin'],
    ['/admin/../x', '/admin'],
  ])('%s → %s', (input, out) => expect(safeNext(input)).toBe(out));
});
