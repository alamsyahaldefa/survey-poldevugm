'use client';

// Daily complete responses per WIB day (R-22). One series: one colour, no legend; hover
// tooltip (mouse, or arrow keys via Recharts' accessibility layer); same numbers as a table.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { formatInt } from '@/lib/monitoring/format';
import { shortDayLabel } from '@/lib/time/wib';

const config: ChartConfig = { count: { label: 'Respons', color: 'var(--chart-2)' } };

export function DailyChart({ data }: { data: { day: string; count: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: shortDayLabel(d.day) }));
  return (
    <ChartContainer config={config} className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          title="Respons lengkap per hari (WIB)"
          desc="Grafik batang; data yang sama tersedia sebagai tabel di bawah grafik. Gunakan panah kiri/kanan untuk membaca nilai per hari."
          data={rows}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          barCategoryGap={2}
        >
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(47,78,157,0.08)' }}
            content={
              <ChartTooltipContent
                formatValue={formatInt}
                formatLabel={(_, p) =>
                  (p?.[0] as { payload?: { day?: string } } | undefined)?.payload?.day ?? ''
                }
              />
            }
          />
          <Bar
            dataKey="count"
            fill="var(--color-count)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
