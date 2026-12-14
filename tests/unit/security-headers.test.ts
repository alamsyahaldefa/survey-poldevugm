import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from '@/lib/security/headers';

const get = (dev: boolean, key: string) => securityHeaders(dev).find((h) => h.key === key)?.value;

describe('security headers', () => {
  it('production: CSP, HSTS, nosniff, Referrer-Policy, no framing', () => {
    expect(get(false, 'X-Content-Type-Options')).toBe('nosniff');
    expect(get(false, 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(get(false, 'Strict-Transport-Security')).toBe('max-age=31536000');
    expect(get(false, 'X-Frame-Options')).toBe('DENY');
    const csp = get(false, 'Content-Security-Policy')!;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it("production CSP has no 'unsafe-eval' and no third-party origins", () => {
    const csp = contentSecurityPolicy(false);
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/https?:\/\//);
    expect(csp).not.toContain('ws:');
  });

  it('dev: eval and websocket allowed for HMR, no HSTS on http://localhost', () => {
    expect(contentSecurityPolicy(true)).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(true)).toContain('ws:');
    expect(get(true, 'Strict-Transport-Security')).toBeUndefined();
  });
});
