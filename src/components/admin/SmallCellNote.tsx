// n for one aggregate view + the small-cell warning (project rules "Pelaporan"). Shown on every
// card and chart. Icon + text, never colour alone.
import { formatInt } from '@/lib/monitoring/format';

export function SmallCellNote({ n, threshold }: { n: number; threshold: number }) {
  return (
    <>
      <p className="admin-n">
        <strong>n = {formatInt(n)}</strong>
      </p>
      {n < threshold && (
        <p className="admin-warn" role="note">
          <span aria-hidden="true">⚠ </span>n &lt; {threshold} — jangan disajikan terpisah dalam
          laporan.
        </p>
      )}
    </>
  );
}
