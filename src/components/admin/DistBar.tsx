// 100% stacked bar for one ordinal item (A1–A7). Plain HTML/CSS: one-hue ordinal ramp
// (validated light→dark), 2 px surface gaps, labels only where the segment is wide enough,
// label ink picked for ≥ 4.5:1 contrast. The exact numbers are also in a table.
import { formatRate } from '@/lib/monitoring/format';

const RAMP: Record<number, { fill: string; ink: string }[]> = {
  4: [
    { fill: '#84b9f3', ink: '#0b1d2b' },
    { fill: '#338ced', ink: '#0b1d2b' },
    { fill: '#1b64be', ink: '#ffffff' },
    { fill: '#0e3d7e', ink: '#ffffff' },
  ],
  5: [
    { fill: '#84b9f3', ink: '#0b1d2b' },
    { fill: '#519ced', ink: '#0b1d2b' },
    { fill: '#2370cd', ink: '#ffffff' },
    { fill: '#1757ac', ink: '#ffffff' },
    { fill: '#0e3d7e', ink: '#ffffff' },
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
    <ul className="admin-legend" aria-label="Keterangan skala">
      {scale.map((s, i) => (
        <li key={s.code}>
          <span className="admin-swatch" style={{ background: ramp[i].fill }} aria-hidden="true" />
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
    <div className="admin-dist" role="img" aria-label={`${label}. ${summary}`}>
      {dist.map((d, i) =>
        d.pct ? (
          <span
            key={d.code}
            className="admin-dist-seg"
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
