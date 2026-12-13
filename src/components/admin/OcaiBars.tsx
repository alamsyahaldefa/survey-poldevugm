'use client';

// Grouped bars: mean OCAI score per culture type, Aktual vs Harapan (decision 2026-12-13).
// Two categorical series (validated: CVD ΔE 27.9, ≥ 3:1 on white), legend, tooltip.
// Type names arrive as data from the server page; none are written in this file.
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const SERIES = { CUR: '#1b64be', PREF: '#e0780f' } as const;
const AXIS = '#526a7d';
const GRID = '#e1e8ee';
const fmt = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface OcaiBarDatum {
  type: string;
  CUR: number;
  PREF: number;
}

export function OcaiBars({
  data,
  labels,
}: {
  data: OcaiBarDatum[];
  labels: { CUR: string; PREF: string };
}) {
  const max = Math.max(10, ...data.flatMap((d) => [d.CUR, d.PREF]));
  const top = Math.min(100, Math.ceil(max / 10) * 10);
  return (
    <div className="admin-chart">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          title="Skor OCAI per tipe budaya"
          desc="Batang berkelompok: penekanan relatif Aktual dan Harapan per tipe budaya. Nilai yang sama ada di tabel di bawah."
          margin={{ top: 8, right: 8, bottom: 0, left: -8 }}
          barGap={2}
        >
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="type"
            tick={{ fill: AXIS, fontSize: 13 }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
          />
          <YAxis
            domain={[0, top]}
            tick={{ fill: AXIS, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(v, name) => [fmt.format(Number(v)), name]}
            cursor={{ fill: 'rgba(36,101,140,0.08)' }}
          />
          <Legend
            wrapperStyle={{ fontSize: 14 }}
            formatter={(value) => <span style={{ color: '#183047' }}>{value}</span>}
          />
          <Bar
            dataKey="CUR"
            name={labels.CUR}
            fill={SERIES.CUR}
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
          <Bar
            dataKey="PREF"
            name={labels.PREF}
            fill={SERIES.PREF}
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
