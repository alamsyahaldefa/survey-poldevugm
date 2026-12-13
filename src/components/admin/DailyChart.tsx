'use client';

// Daily complete responses per WIB day (R-22). One series: one colour, no legend; hover
// tooltip (mouse, or arrow keys via Recharts' accessibility layer); same numbers as a table below.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatInt } from '@/lib/monitoring/format';
import { shortDayLabel } from '@/lib/time/wib';

const BAR = '#24658c';
const AXIS = '#526a7d';
const GRID = '#e1e8ee';

export function DailyChart({ data }: { data: { day: string; count: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: shortDayLabel(d.day) }));
  return (
    <div className="admin-chart">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          title="Respons lengkap per hari (WIB)"
          desc="Grafik batang; data yang sama tersedia sebagai tabel di bawah grafik. Gunakan panah kiri/kanan untuk membaca nilai per hari."
          data={rows}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          barCategoryGap={2}
        >
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="label"
            tick={{ fill: AXIS, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            interval="preserveStartEnd"
            minTickGap={16}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: AXIS, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(36,101,140,0.08)' }}
            formatter={(v) => [formatInt(Number(v)), 'Respons']}
            labelFormatter={(_, p) => (p?.[0]?.payload as { day?: string } | undefined)?.day ?? ''}
          />
          <Bar
            dataKey="count"
            fill={BAR}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
