// n for one aggregate view + the small-cell warning (project rules "Pelaporan"). Shown on every
// card and chart. Icon + text, never colour alone.
import { TriangleAlert, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { formatInt } from '@/lib/monitoring/format';

export function NBadge({ n }: { n: number }) {
  return (
    <Badge variant="secondary" className="text-sm">
      <Users aria-hidden="true" />n = {formatInt(n)}
    </Badge>
  );
}

export function SmallCellAlert({ n, threshold }: { n: number; threshold: number }) {
  if (n >= threshold) return null;
  return (
    <Alert variant="warning">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>n &lt; {threshold} — jangan disajikan terpisah dalam laporan.</AlertTitle>
      <AlertDescription className="text-muted-foreground">
        Jumlah responden terlalu kecil untuk dilaporkan sendiri.
      </AlertDescription>
    </Alert>
  );
}

/** n badge + warning together (the old SmallCellNote). */
export function SmallCellNote({ n, threshold }: { n: number; threshold: number }) {
  return (
    <>
      <div>
        <NBadge n={n} />
      </div>
      <SmallCellAlert n={n} threshold={threshold} />
    </>
  );
}
