import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Card } from '@/components/ui/card';

/** One headline number. role="group" named by its label, so tests and AT can find it. */
export function KpiCard({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string;
  note?: string;
  icon: LucideIcon;
}) {
  const id = useId();
  return (
    <Card role="group" aria-labelledby={id} className="gap-2 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <p id={id} className="text-sm font-bold text-muted-foreground">
          {label}
        </p>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent">
          <Icon className="size-5 text-primary" aria-hidden="true" />
        </span>
      </div>
      <p data-kpi-value className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </Card>
  );
}

export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">{children}</div>;
}
