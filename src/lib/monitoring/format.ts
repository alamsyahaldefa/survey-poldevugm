// Indonesian number formats for the admin panel.
const int = new Intl.NumberFormat('id-ID');
const pct = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatInt = (n: number) => int.format(n);

/** 0.1234 → "12,3%"; null → "—". */
export const formatRate = (r: number | null) => (r === null ? '—' : `${pct.format(r * 100)}%`);

/** 754.5 → "12 mnt 35 dtk"; null → "—". */
export function formatDuration(sec: number | null): string {
  if (sec === null) return '—';
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  return m ? `${m} mnt ${s % 60} dtk` : `${s} dtk`;
}
