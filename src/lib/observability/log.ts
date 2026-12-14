// Structured app log (arch §12): one JSON object per line on stdout/stderr.
// Never pass IPs, user agents, answers, request bodies, cookies or tokens here:
// `fields` keeps only primitive values under an allow-list of safe key names.
const SAFE_KEY = /^(route|method|status|code|errorName|digest|job|count|rows|ms|mode|format|kind)$/;

export type LogFields = Record<string, string | number | boolean | null | undefined>;

export function formatLog(
  level: 'info' | 'warn' | 'error',
  msg: string,
  fields: LogFields = {},
  now = new Date(),
): string {
  const out: Record<string, unknown> = { ts: now.toISOString(), level, msg };
  for (const [k, v] of Object.entries(fields)) {
    if (!SAFE_KEY.test(k) || v === undefined) continue;
    out[k] = typeof v === 'string' ? v.slice(0, 200) : v;
  }
  return JSON.stringify(out);
}

export const log = {
  info: (msg: string, f?: LogFields) => console.log(formatLog('info', msg, f)),
  warn: (msg: string, f?: LogFields) => console.warn(formatLog('warn', msg, f)),
  error: (msg: string, f?: LogFields) => console.error(formatLog('error', msg, f)),
};
