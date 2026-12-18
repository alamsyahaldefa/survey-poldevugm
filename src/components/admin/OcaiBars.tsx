// OCAI result bars per culture type (decision 2026-12-18, prototype layout): one group per
// type with the signed gap on the right, then two horizontal bars, current/existing in
// Poldev blue and expected in green. Every bar has a text label and its value, so the two
// series never differ by colour alone. Type names arrive as data from the server page.
const fmt = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const OCAI_CUR_COLOR = 'var(--brand-primary)';
export const OCAI_PREF_COLOR = 'var(--ocai-exp)';

export interface OcaiBarDatum {
  type: string;
  CUR: number;
  PREF: number;
}

function signed(v: number) {
  const r = Math.round(v * 100) / 100;
  return `${r > 0 ? '+' : r < 0 ? '−' : '+'}${fmt.format(Math.abs(r))}`;
}

function Bar({
  label,
  value,
  max,
  color,
  suffix,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  suffix: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3">
      <span className="text-sm text-foreground">{label}</span>
      <span className="h-3 rounded-full bg-[#e6ebf3]" aria-hidden="true">
        <span className="block h-3 rounded-full" style={{ width: `${pct}%`, background: color }} />
      </span>
      <span className="text-right text-sm font-bold tabular-nums">
        {fmt.format(value)}
        {suffix}
      </span>
    </div>
  );
}

export function OcaiBars({
  data,
  labels,
  max = 100,
  unit,
  percent = false,
}: {
  data: OcaiBarDatum[];
  labels: { CUR: string; PREF: string };
  /** Scale ceiling: 100 (V4, V5 relative profile) or 10 (V5 absolute 1–10). */
  max?: number;
  /** Gap unit shown after the signed gap, e.g. "poin" or "p.p.". */
  unit: string;
  /** Show values with % (V5 relative profile only; V4 points are not percentages). */
  percent?: boolean;
}) {
  const suffix = percent ? '%' : '';
  return (
    <ul className="flex flex-col divide-y divide-border" aria-label="Skor OCAI per tipe budaya">
      {data.map((d) => {
        const gap = d.PREF - d.CUR;
        const up = Math.round(gap * 100) >= 0;
        return (
          <li key={d.type} className="flex flex-col gap-2 py-4 first:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-bold">{d.type}</span>
              <span className={`text-sm ${up ? 'text-[var(--ocai-exp)]' : 'text-[#a62f25]'}`}>
                Gap {signed(gap)} {unit}
              </span>
            </div>
            <Bar
              label={labels.CUR}
              value={d.CUR}
              max={max}
              color={OCAI_CUR_COLOR}
              suffix={suffix}
            />
            <Bar
              label={labels.PREF}
              value={d.PREF}
              max={max}
              color={OCAI_PREF_COLOR}
              suffix={suffix}
            />
          </li>
        );
      })}
    </ul>
  );
}

/** V5 absolute view: mean of the four type scores summed, out of 4 × 10 (not a target). */
export function OcaiTotals({
  cur,
  pref,
  labels,
}: {
  cur: number;
  pref: number;
  labels: { CUR: string; PREF: string };
}) {
  const card = (title: string, v: number, color: string) => (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm font-bold text-muted-foreground">{title}</p>
      <p className="text-3xl font-bold tabular-nums" style={{ color }}>
        {fmt.format(v)}/40
      </p>
      <p className="text-sm text-muted-foreground">Maksimum 40, bukan target</p>
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {card(`Rata-rata total ${labels.CUR.toLowerCase()}`, cur, OCAI_CUR_COLOR)}
      {card(`Rata-rata total ${labels.PREF.toLowerCase()}`, pref, OCAI_PREF_COLOR)}
    </div>
  );
}
