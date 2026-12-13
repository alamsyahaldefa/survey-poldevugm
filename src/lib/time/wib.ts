// WIB (UTC+7, no daylight saving) for everything shown to admins or exported:
// dashboard days, tables, settings form, and the WAKTU export column (PRD §7.2).
// The database stores UTC (src/lib/db/config.ts); conversion happens only here, with a fixed
// offset, so the result never depends on the server's or browser's time zone.

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Shifted copy whose UTC fields read as WIB wall-clock time. */
const shifted = (date: Date) => new Date(date.getTime() + WIB_OFFSET_MS);

/** Calendar day in WIB, "YYYY-MM-DD". 2027-01-05T16:30Z (23.30 WIB) → "2027-01-05". */
export function wibDayKey(date: Date): string {
  return shifted(date).toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" + n days (calendar arithmetic, no zone involved). */
export function addDays(dayKey: string, n: number): string {
  const m = DAY_RE.exec(dayKey);
  if (!m) throw new Error(`Invalid day key: ${dayKey}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Every day from `first` to `last` inclusive (both "YYYY-MM-DD"). */
export function dayRange(first: string, last: string): string[] {
  const days: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  return days;
}

/** "YYYY-MM-DDTHH:mm" in WIB (datetime-local value) → Date; null if not a real time. */
export function wibToDate(local: string): Date | null {
  const m = LOCAL_RE.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(utc);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  return new Date(utc - WIB_OFFSET_MS);
}

/** Date → "YYYY-MM-DDTHH:mm" in WIB; null → ''. */
export function dateToWib(date: Date | null): string {
  if (!date) return '';
  return shifted(date).toISOString().slice(0, 16);
}

/** "2027-01-05 23:30 WIB" for admin tables. */
export function formatWib(date: Date): string {
  return `${dateToWib(date).replace('T', ' ')} WIB`;
}

/** ISO 8601 with explicit offset for the WAKTU export column: "2027-01-05T23:30:00+07:00". */
export function wibIso(date: Date): string {
  return `${shifted(date).toISOString().slice(0, 19)}+07:00`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "2027-01-05" → "5 Jan" (chart axis). */
export function shortDayLabel(dayKey: string): string {
  const [, m, d] = dayKey.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

const MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** "5 Januari 2027 pukul 23.30 WIB" for respondent-facing schedule text. */
export function longWib(date: Date): string {
  const [day, time] = dateToWib(date).split('T');
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y} pukul ${time.replace(':', '.')} WIB`;
}
