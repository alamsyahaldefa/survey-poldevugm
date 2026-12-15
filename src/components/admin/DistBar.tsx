// 100% stacked bar for one ordinal item (A1–A7). Plain HTML/CSS: one-hue ordinal ramp
// (validated light→dark), 2 px surface gaps, labels only where the segment is wide enough,
// label ink picked for ≥ 4.5:1 contrast. The exact numbers are also in a table.
import { formatRate } from '@/lib/monitoring/format';

// Light→dark steps of the Poldev blue (PRD §5.4); ink picked for ≥ 4.5:1 on each fill.
const RAMP: Record<number, { fill: string; ink: string }[]> = {
  4: [
    { fill: '#c4cde6', ink: '#1a2433' },
    { fill: '#93a3d0', ink: '#1a2433' },
    { fill: '#576ead', ink: '#ffffff' },
    { fill: '#1f3570', ink: '#ffffff' },
  ],
  5: [
    { fill: '#d3daee', ink: '#1a2433' },
    { fill: '#a6b3d9', ink: '#1a2433' },
    { fill: '#576ead', ink: '#ffffff' },
    { fill: '#2f4e9d', ink: '#ffffff' },
    { fill: '#1f3570', ink: '#ffffff' },
  ],
};
const LABEL_MIN = 0.12;

export function rampFor(steps: number) {
  const r = RAMP[steps];
  if (!r) throw new Error(`No ordinal ramp for ${steps} steps`);
  return r;
}

export function ScaleLegend({ scale }: { scale: { code: number; label: string }[] }) {
  const ramp = rampFor(scale.length);
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-foreground"
      aria-label="Keterangan skala"
    >
      {scale.map((s, i) => (
        <li key={s.code} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block size-3.5 rounded-sm border border-[#576ead]"
            style={{ background: ramp[i].fill }}
            aria-hidden="true"
          />
          {s.code} = {s.label}
        </li>
      ))}
    </ul>
  );
}

export function DistBar({
  dist,
  label,
}: {
  dist: { code: number; label: string; pct: number | null }[];
  label: string;
}) {
  const ramp = rampFor(dist.length);
  const summary = dist.map((d) => `${d.code}: ${formatRate(d.pct)}`).join(', ');
  return (
    <div
      className="flex h-8 w-full gap-0.5 overflow-hidden rounded-md bg-background"
      role="img"
      aria-label={`${label}. ${summary}`}
    >
      {dist.map((d, i) =>
        d.pct ? (
          <span
            key={d.code}
            className="flex min-w-0 items-center justify-center text-xs font-bold tabular-nums first:rounded-l-md last:rounded-r-md"
            style={{ width: `${d.pct * 100}%`, background: ramp[i].fill, color: ramp[i].ink }}
            title={`${d.code} ${d.label}: ${formatRate(d.pct)}`}
          >
            {d.pct >= LABEL_MIN ? formatRate(d.pct) : ''}
          </span>
        ) : null,
      )}
    </div>
  );
}
