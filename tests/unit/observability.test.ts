import { describe, expect, it } from 'vitest';
import { formatLog } from '@/lib/observability/log';
import { buildEvent, parseDsn, scrubText } from '@/lib/observability/sentry';

describe('formatLog', () => {
  it('writes one JSON line and drops keys outside the allow-list', () => {
    const line = formatLog(
      'error',
      'request failed',
      {
        route: '/api/responses',
        errorName: 'TypeError',
        ip: '10.1.2.3',
        userAgent: 'Mozilla',
        answers: 'x',
        token: 'secret',
      } as never,
      new Date('2026-12-14T00:00:00Z'),
    );
    expect(JSON.parse(line)).toEqual({
      ts: '2026-12-14T00:00:00.000Z',
      level: 'error',
      msg: 'request failed',
      route: '/api/responses',
      errorName: 'TypeError',
    });
    expect(line).not.toMatch(/10\.1\.2\.3|Mozilla|secret/);
  });
});

describe('sentry', () => {
  it('parses a DSN into the envelope endpoint', () => {
    expect(parseDsn('https://abc@o1.ingest.sentry.io/42')).toEqual({
      endpoint: 'https://o1.ingest.sentry.io/api/42/envelope/',
      key: 'abc',
    });
    expect(parseDsn('')).toBeNull();
    expect(parseDsn('nonsense')).toBeNull();
  });

  it('scrubs e-mails, IPs, long numbers and quoted values', () => {
    const s = scrubText(
      'user a.b@x.go.id from 192.168.1.9 nip 198001012005011001 value "Sangat setuju"',
    );
    expect(s).not.toMatch(/a\.b@|192\.168|1980010|Sangat/);
  });

  it('builds an event without request data', () => {
    const ev = buildEvent(new TypeError('bad "secret" 10.0.0.1'), '/api/responses?x=1');
    expect(ev.transaction).toBe('/api/responses');
    const json = JSON.stringify(ev);
    expect(json).not.toMatch(/secret|10\.0\.0\.1|x=1/);
    expect(ev).not.toHaveProperty('request');
    expect(ev).not.toHaveProperty('user');
  });
});
