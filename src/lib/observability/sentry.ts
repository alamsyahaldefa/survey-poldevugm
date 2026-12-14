// Optional error tracking (arch §12), active only when SENTRY_DSN is set.
// No SDK (bundle size): one envelope POST per server error. Scrubbing by
// construction: the event carries the error type, a scrubbed message, the stack
// frames and the route path. Never the request body, query, headers, cookies or IP.
import { formatLog } from './log';

type Dsn = { endpoint: string; key: string };

export function parseDsn(dsn: string | undefined): Dsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const project = u.pathname.replace(/^\/+/, '');
    if (!u.username || !project) return null;
    return { endpoint: `${u.protocol}//${u.host}/api/${project}/envelope/`, key: u.username };
  } catch {
    return null;
  }
}

// Strip anything that might be data: e-mail addresses, IPs, long digit runs, quoted values.
export function scrubText(s: string): string {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
    .replace(/[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}/gi, '[ip]')
    .replace(/\d{6,}/g, '[num]')
    .replace(/(["'`]).*?\1/g, '$1…$1')
    .slice(0, 500);
}

export function buildEvent(err: unknown, route: string, now = new Date()) {
  const e = err instanceof Error ? err : new Error('non-error thrown');
  const frames = (e.stack ?? '')
    .split('\n')
    .slice(1, 30)
    .map((l) => ({ function: l.trim().slice(0, 300) }))
    .reverse();
  return {
    event_id: crypto.randomUUID().replace(/-/g, ''),
    timestamp: now.toISOString(),
    platform: 'node',
    level: 'error',
    environment: process.env.NODE_ENV ?? 'production',
    transaction: route.split('?')[0],
    exception: { values: [{ type: e.name, value: scrubText(e.message), stacktrace: { frames } }] },
  };
}

export async function reportError(err: unknown, route: string): Promise<void> {
  const dsn = parseDsn(process.env.SENTRY_DSN);
  if (!dsn) return;
  const event = buildEvent(err, route);
  const body = `${JSON.stringify({ event_id: event.event_id, sent_at: event.timestamp })}\n${JSON.stringify({ type: 'event' })}\n${JSON.stringify(event)}\n`;
  try {
    await fetch(dsn.endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-sentry-envelope',
        'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=survei/1`,
      },
      body,
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    console.error(formatLog('warn', 'error report not sent'));
  }
}
