// Next.js server hook: every uncaught server error becomes one JSON log line
// (route + error type, no body/IP) and, when SENTRY_DSN is set, one scrubbed report.
import type { Instrumentation } from 'next';

export function register() {}

export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { log } = await import('./lib/observability/log');
  const { reportError } = await import('./lib/observability/sentry');
  const route = request.path.split('?')[0];
  const e = err as Error & { digest?: string };
  log.error('request failed', {
    route,
    method: request.method,
    errorName: e?.name,
    digest: e?.digest,
  });
  await reportError(err, route);
};
