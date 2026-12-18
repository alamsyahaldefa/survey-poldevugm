'use client';

// Grouped bars: mean OCAI score per culture type, Aktual vs Harapan (decision 2026-12-13).
// Aktual = solid dark blue; Harapan = lighter blue with diagonal hatching, and every bar
// carries its value label, so the two series differ by more than colour.
// Type names arrive as data from the server page; none are written in this file.
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';

const fmt = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const HATCH = 'ocai-pref-hatch';

export interface OcaiBarDatum {
  type: string;
  CUR: number;
  PREF: number;
}

function Swatch({ hatched }: { hatched: boolean }) {
  return (
    <svg width="14" height="14" aria-hidden="true" className="inline-block">
      <rect
        width="14"
        height="14"
        rx="2"
        fill={hatched ? `url(#${HATCH})` : 'var(--color-CUR)'}
        stroke="var(--color-PREF)"
      />
    </svg>
  );
}

export function OcaiBars({
  data,
  labels,
  max: scaleMax = 100,
}: {
  data: OcaiBarDatum[];
  labels: { CUR: string; PREF: string };
  /** Scale ceiling: 100 (V4, V5 relative profile) or 10 (V5 absolute 1–10). */
  max?: number;
}) {
  const config: ChartConfig = {
    CUR: { label: labels.CUR, color: 'var(--chart-1)' },
    PREF: { label: labels.PREF, color: 'var(--chart-3)' },
  };
  const max = Math.max(scaleMax / 10, ...data.flatMap((d) => [d.CUR, d.PREF]));
  const step = scaleMax / 10;
  const top = Math.min(scaleMax, Math.ceil((max + step / 2) / step) * step);
  return (
    <ChartContainer config={config} className="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          title="Skor OCAI per tipe budaya"
          desc={`Batang berkelompok: ${labels.CUR} dan ${labels.PREF} per tipe budaya. Nilai yang sama ada di tabel di bawah.`}
          margin={{ top: 20, right: 8, bottom: 0, left: -8 }}
          barGap={4}
        >
          <defs>
            <pattern
              id={HATCH}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="var(--color-PREF)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeWidth="2" />
            </pattern>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="type" tickLine={false} axisLine={false} tick={{ fontSize: 13 }} />
          <YAxis domain={[0, top]} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(47,78,157,0.08)' }}
            content={<ChartTooltipContent formatValue={(v) => fmt.format(v)} />}
          />
          <Legend
            wrapperStyle={{ fontSize: 14 }}
            content={() => (
              <ul className="flex justify-center gap-5 pt-2 text-sm text-foreground">
                <li className="inline-flex items-center gap-1.5">
                  <Swatch hatched={false} /> {labels.CUR} (polos)
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Swatch hatched /> {labels.PREF} (arsir)
                </li>
              </ul>
            )}
          />
          <Bar
            dataKey="CUR"
            name={labels.CUR}
            fill="var(--color-CUR)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="CUR"
              position="top"
              formatter={(v: unknown) => fmt.format(Number(v))}
              className="fill-[#1a2433] text-xs font-bold"
            />
          </Bar>
          <Bar
            dataKey="PREF"
            name={labels.PREF}
            fill={`url(#${HATCH})`}
            stroke="var(--color-PREF)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="PREF"
              position="top"
              formatter={(v: unknown) => fmt.format(Number(v))}
              className="fill-[#1a2433] text-xs font-bold"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
