'use client';

// shadcn/ui "chart" pattern, trimmed: a container that sets per-series CSS colours
// (--color-<key>) and a consistent text style for Recharts, plus a tooltip body.
import * as React from 'react';
import { cn } from '@/lib/utils';

export type ChartConfig = Record<string, { label: string; color: string }>;

const ChartContext = React.createContext<ChartConfig | null>(null);

export function useChart() {
  const ctx = React.useContext(ChartContext);
  if (!ctx) throw new Error('useChart must be used inside ChartContainer');
  return ctx;
}

export function ChartContainer({
  config,
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & { config: ChartConfig }) {
  const style = Object.fromEntries(
    Object.entries(config).map(([k, v]) => [`--color-${k}`, v.color]),
  ) as React.CSSProperties;
  return (
    <ChartContext.Provider value={config}>
      <div
        data-slot="chart"
        style={style}
        className={cn(
          'w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-[#4a5468] [&_.recharts-cartesian-grid_line]:stroke-[#c9d0e4] [&_.recharts-surface]:outline-none',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </ChartContext.Provider>
  );
}

interface TooltipItem {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string | (number | string)[];
}

/** Tooltip body for Recharts' <Tooltip content={…} />: label, then one line per series. */
export function ChartTooltipContent({
  active,
  payload,
  label,
  formatValue = (v) => String(v),
  formatLabel,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string | number;
  formatValue?: (v: number) => string;
  formatLabel?: (label: string | number | undefined, payload: TooltipItem[]) => React.ReactNode;
}) {
  const config = useChart();
  if (!active || !payload?.length) return null;
  return (
    <div className="grid min-w-[9rem] gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground shadow-md">
      <div className="font-bold">{formatLabel ? formatLabel(label, payload) : label}</div>
      {payload.map((p) => {
        const key = String(p.dataKey ?? '');
        const c = config[key];
        return (
          <div key={key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-sm"
                style={{ background: c?.color }}
              />
              {c?.label ?? p.name}
            </span>
            <span className="font-bold tabular-nums">{formatValue(Number(p.value))}</span>
          </div>
        );
      })}
    </div>
  );
}
