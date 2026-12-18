// Aggregated results (R-23). Filter: mode + one code per D1–D9. Excluded responses are never
// included. Every card shows n and the small-cell warning. OCAI scores are "penekanan
// relatif" (relative emphasis), not percentages of staff. Bagian III: per item only, no
// composite index; negatively worded rows shown as answered.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { Info, ListOrdered, TriangleAlert } from 'lucide-react';
import { DistBar, ScaleLegend } from '@/components/admin/DistBar';
import { EmptyState } from '@/components/admin/EmptyState';
import { GetForm, SelectField } from '@/components/admin/FilterBar';
import { FilterPanel } from '@/components/admin/FilterPanel';
import { OcaiBars, OcaiTotals } from '@/components/admin/OcaiBars';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { ResultTabs } from '@/components/admin/ResultTabs';
import { NBadge, SmallCellAlert } from '@/components/admin/SmallCellNote';
import { TableToggle } from '@/components/admin/TableToggle';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { loadResults } from '@/lib/aggregation';
import {
  parseResultsFilter,
  type DemoFilterKey,
  type ResultsFilter,
} from '@/lib/aggregation/filter';
import type { DistRow, Results } from '@/lib/aggregation/results';
import { currentAdmin } from '@/lib/auth/session';
import { d9ByD8, demoItems } from '@/lib/instrument';
import { VersionField } from '@/components/admin/VersionField';
import { OCAI_VERSIONS, V5_SCORE_NOTE } from '@/lib/instrument/versions';
import { formatInt, formatRate } from '@/lib/monitoring/format';
import { formatGap, formatScore, type ScoreSet } from '@/lib/scoring/ocai';
import { OCAI_TYPES } from '@/lib/scoring/types';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Hasil — Panel admin' };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ResultsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton kpis={0} blocks={3} />}>
      <ResultsView searchParams={searchParams} />
    </Suspense>
  );
}

const RELATIVE_NOTE =
  'Skor menunjukkan penekanan relatif antarpernyataan (0–100), bukan persentase pegawai atau penilaian baik/buruk.';

/** V5 display: absolute 1–10 scores or the relative profile 0–100. */
type OcaiView = 'abs' | 'rel';
const NUM = 'text-right tabular-nums';

async function ResultsView({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/results');
  const params = await searchParams;
  const filter = parseResultsFilter(params);
  const view: OcaiView = params.view === 'rel' ? 'rel' : 'abs';
  const r = await loadResults(filter);

  return (
    <>
      <PageHeader
        title="Hasil agregat"
        description="Respons yang dikecualikan tidak pernah dihitung."
        actions={<NBadge n={r.n} />}
      />
      <FilterPanel summary={`Data: ${describeFilter(filter)}`}>
        <FilterForm filter={filter} />
      </FilterPanel>
      {filter.d9Ignored && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>
            Unit D9 yang dipilih bukan bagian dari D8 yang dipilih, sehingga filter D9 diabaikan.
          </AlertTitle>
        </Alert>
      )}
      <SmallCellAlert n={r.n} threshold={r.threshold} />

      <ResultTabs
        tabs={[
          {
            value: 'ocai',
            label: 'OCAI',
            content: <OcaiSection r={r} view={view} params={params} />,
          },
          {
            value: 'matrix',
            label: 'A1–A6',
            content: r.matrices.map((m) => (
              <ResultCard
                key={m.key}
                id={`res-${m.key}`}
                title={m.title}
                n={m.n}
                threshold={r.threshold}
              >
                <ScaleLegend scale={m.scale} />
                <div className="flex flex-col gap-4">
                  {m.rows.map((row) => (
                    <DistItem key={row.key} row={row} />
                  ))}
                </div>
                <DistTable rows={m.rows} scale={m.scale} caption={`${m.key}: jumlah per pilihan`} />
              </ResultCard>
            )),
          },
          {
            value: 'a7',
            label: 'A7',
            content: (
              <ResultCard id="res-A7" title={r.a7.title} n={r.a7.n} threshold={r.threshold}>
                <ScaleLegend scale={r.a7.row.dist} />
                <DistItem row={r.a7.row} />
                <DistTable
                  rows={[r.a7.row]}
                  scale={r.a7.row.dist}
                  caption="A7: jumlah per pilihan"
                />
              </ResultCard>
            ),
          },
          {
            value: 'multi',
            label: 'A8–A10',
            content: r.multi.map((m) => (
              <ResultCard
                key={m.key}
                id={`res-${m.key}`}
                title={m.title}
                n={m.n}
                threshold={r.threshold}
              >
                <p className="text-sm text-muted-foreground">
                  Persentase = responden valid yang memilih opsi itu (n = {formatInt(m.n)}).
                  Responden boleh memilih hingga 3 opsi, sehingga total dapat melebihi 100%.
                </p>
                <Table region={{ 'aria-label': `Peringkat ${m.key}` }}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="w-12 text-right">
                        #
                      </TableHead>
                      <TableHead scope="col">Opsi</TableHead>
                      <TableHead scope="col" className="text-right">
                        Responden
                      </TableHead>
                      <TableHead scope="col" className="w-40">
                        %
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {m.ranking.map((o, i) => (
                      <TableRow key={o.code}>
                        <TableCell className={NUM}>{i + 1}</TableCell>
                        <th scope="row" className="px-3 py-2.5 text-left font-normal">
                          {o.label}
                        </th>
                        <TableCell className={NUM}>{formatInt(o.count)}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2 flex-1 overflow-hidden rounded-full bg-accent"
                              aria-hidden="true"
                            >
                              <span
                                className="block h-2 rounded-full bg-primary"
                                style={{ width: `${(o.pct ?? 0) * 100}%` }}
                              />
                            </span>
                            <span className="w-14 text-right tabular-nums">
                              {formatRate(o.pct)}
                            </span>
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TableToggle label={`Isian “Lainnya” (${formatInt(m.others.length)})`}>
                  {m.others.length ? (
                    <ul className="flex flex-col gap-2">
                      {m.others.map((t, i) => (
                        <li
                          key={i}
                          className="rounded-md border border-border bg-background px-3 py-2 text-sm break-words whitespace-pre-wrap"
                        >
                          {t}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Tidak ada isian.</p>
                  )}
                </TableToggle>
              </ResultCard>
            )),
          },
        ]}
      />
    </>
  );
}

function ResultCard({
  id,
  title,
  n,
  threshold,
  children,
}: {
  id: string;
  title: string;
  n: number;
  threshold: number;
  children: React.ReactNode;
}) {
  return (
    <Card aria-labelledby={id} role="region">
      <CardHeader>
        <CardTitle id={id}>{title}</CardTitle>
        <CardAction>
          <NBadge n={n} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <SmallCellAlert n={n} threshold={threshold} />
        {children}
      </CardContent>
    </Card>
  );
}

function describeFilter(f: ResultsFilter): string {
  const mode = { OFFICIAL: 'Resmi', PILOT: 'Pilot', ALL: 'Resmi + pilot' }[f.mode];
  const parts = Object.entries(f.demo).map(([k, v]) => `${k} = ${v}`);
  return [`Instrumen ${f.version}`, mode, ...parts].join(', ');
}

function FilterForm({ filter }: { filter: ResultsFilter }) {
  const d8 = demoItems.find((i) => i.key === 'D8')!;
  return (
    <GetForm action="/admin/results" className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <VersionField defaultValue={filter.version} />
        <SelectField
          id="r-mode"
          label="Mode"
          name="mode"
          defaultValue={filter.mode}
          options={[
            { value: 'OFFICIAL', label: 'Resmi' },
            { value: 'PILOT', label: 'Pilot' },
            { value: 'ALL', label: 'Resmi + pilot' },
          ]}
        />
        {demoItems.map((item) => (
          <SelectField
            key={item.key}
            id={`r-${item.key}`}
            label={item.title}
            name={item.key}
            defaultValue={String(filter.demo[item.key as DemoFilterKey] ?? '')}
            options={[
              { value: '', label: 'Semua' },
              ...item.options.map((o) => ({ value: String(o.code), label: o.label })),
            ]}
          />
        ))}
        <SelectField
          id="r-D9"
          label="D9. Unit"
          name="D9"
          defaultValue={String(filter.demo.D9 ?? '')}
          options={[{ value: '', label: 'Semua' }]}
          groups={[...d9ByD8.entries()].map(([code, units]) => ({
            label: d8.options[code - 1].label,
            options: units.map((u) => ({ value: String(u.code), label: `${u.code} ${u.label}` })),
          }))}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Terapkan</Button>
        <Button variant="outline" asChild>
          <a href="/admin/results">Hapus filter</a>
        </Button>
      </div>
    </GetForm>
  );
}

function viewHref(params: Record<string, string | string[] | undefined>, view: OcaiView) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (k !== 'view' && typeof v === 'string' && v !== '') q.set(k, v);
  }
  if (view === 'rel') q.set('view', 'rel');
  const qs = q.toString();
  return qs ? `/admin/results?${qs}` : '/admin/results';
}

function OcaiSection({
  r,
  view,
  params,
}: {
  r: Results;
  view: OcaiView;
  params: Record<string, string | string[] | undefined>;
}) {
  const def = OCAI_VERSIONS[r.version];
  const rel = def.relative && view === 'rel';
  const overall = r.ocai.overall;
  const s: ScoreSet | null = overall ? (rel ? overall.rel! : overall) : null;
  const scale = def.relative
    ? rel
      ? 'Profil relatif 0–100'
      : 'Skor absolut 1–10'
    : 'penekanan relatif';
  const unit = def.relative && !rel ? 'poin' : rel ? 'p.p.' : '';
  return (
    <ResultCard
      id="res-ocai"
      title={`Skor OCAI ${r.version} — ${scale}`}
      n={r.ocai.n}
      threshold={r.threshold}
    >
      <Alert>
        <Info aria-hidden="true" />
        <AlertDescription>{def.relative ? V5_SCORE_NOTE : RELATIVE_NOTE}</AlertDescription>
      </Alert>
      {def.relative && (
        <nav aria-label="Tampilan skor OCAI" className="flex flex-wrap gap-2">
          {(['abs', 'rel'] as const).map((v) => (
            <Button key={v} variant={view === v ? 'default' : 'outline'} size="sm" asChild>
              <a href={viewHref(params, v)} aria-current={view === v ? 'true' : undefined}>
                {v === 'abs' ? 'Skor absolut 1–10' : 'Profil relatif 0–100'}
              </a>
            </Button>
          ))}
        </nav>
      )}
      {s ? (
        <>
          {def.relative && !rel && (
            <OcaiTotals
              cur={OCAI_TYPES.reduce((t, k) => t + s.CUR[k], 0)}
              pref={OCAI_TYPES.reduce((t, k) => t + s.PREF[k], 0)}
              labels={def.labels}
            />
          )}
          <figure className="flex flex-col gap-2">
            <figcaption className="text-sm text-muted-foreground">
              Rata-rata skor per tipe budaya ({def.labels.CUR} dan {def.labels.PREF}),{' '}
              {def.relative
                ? rel
                  ? 'profil relatif 0–100 (normalisasi deskriptif per aspek).'
                  : 'skor absolut 1–10.'
                : 'skala penekanan relatif 0–100.'}
            </figcaption>
            <OcaiBars
              data={OCAI_TYPES.map((t) => ({ type: t, CUR: s.CUR[t], PREF: s.PREF[t] }))}
              labels={def.labels}
              max={def.relative && !rel ? 10 : 100}
              unit={unit || 'poin'}
              percent={rel}
            />
          </figure>
          <ScoreTable
            scores={s}
            labels={def.labels}
            unit={unit}
            caption="Rata-rata seluruh aspek (1–6)"
          />
          <h3 className="flex items-center gap-2 pt-2 text-base font-bold">
            <ListOrdered className="size-5 text-icon" aria-hidden="true" />
            Per aspek
          </h3>
          <p className="text-sm text-muted-foreground">
            Gap = {def.labels.PREF} − {def.labels.CUR}
            {unit ? ` (${unit})` : ''}.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {r.ocai.aspects.map((a) =>
              a.scores ? (
                <ScoreTable
                  key={a.aspect}
                  scores={rel ? a.scores.rel! : a.scores}
                  labels={def.labels}
                  unit={unit}
                  caption={`Aspek ${a.aspect}. ${a.title}`}
                />
              ) : null,
            )}
          </div>
        </>
      ) : (
        <EmptyState title="Belum ada respons untuk filter ini" />
      )}
    </ResultCard>
  );
}

function ScoreTable({
  scores,
  labels,
  unit,
  caption,
}: {
  scores: ScoreSet;
  labels: Record<'CUR' | 'PREF', string>;
  unit: string;
  caption: string;
}) {
  return (
    <Table region={{ 'aria-label': caption }}>
      <TableCaption className="px-3 pt-3">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Tipe</TableHead>
          <TableHead scope="col" className="text-right">
            {labels.CUR}
          </TableHead>
          <TableHead scope="col" className="text-right">
            {labels.PREF}
          </TableHead>
          <TableHead scope="col" className="text-right">
            <abbr
              title={`${labels.PREF} − ${labels.CUR}${unit ? `, ${unit}` : ''}`}
              className="no-underline"
            >
              Gap
            </abbr>
            <span className="sr-only">
              {' '}
              ({labels.PREF} − {labels.CUR}){unit ? `, ${unit}` : ''}
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {OCAI_TYPES.map((t) => (
          <TableRow key={t}>
            <th scope="row" className="px-3 py-2.5 text-left font-bold">
              {t}
            </th>
            <TableCell className={NUM}>{formatScore(scores.CUR[t])}</TableCell>
            <TableCell className={NUM}>{formatScore(scores.PREF[t])}</TableCell>
            <TableCell className={NUM}>
              <span aria-hidden="true">
                {scores.GAP[t] > 0.005 ? '↑ ' : scores.GAP[t] < -0.005 ? '↓ ' : ''}
              </span>
              {formatGap(scores.GAP[t])}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function DistItem({ row }: { row: DistRow }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm">
        <span className="mr-1 font-mono text-xs font-bold text-muted-foreground">{row.key}</span>{' '}
        {row.label}
        {row.negative && (
          <span className="text-muted-foreground">
            {' '}
            (pernyataan bernada negatif; skor tidak dibalik)
          </span>
        )}
      </p>
      <DistBar dist={row.dist} label={`${row.key} ${row.label}`} />
      <p className="text-xs text-muted-foreground">
        {row.summary.map((s) => `${s.label}: ${formatRate(s.pct)}`).join(' · ')}
      </p>
    </div>
  );
}

function DistTable({
  rows,
  scale,
  caption,
}: {
  rows: DistRow[];
  scale: { code: number; label: string }[];
  caption: string;
}) {
  return (
    <TableToggle>
      <Table region={{ 'aria-label': caption }}>
        <TableCaption className="px-3 pt-3">{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Butir</TableHead>
            {scale.map((s) => (
              <TableHead key={s.code} scope="col" className="text-right" title={s.label}>
                {s.code}
              </TableHead>
            ))}
            <TableHead scope="col" className="text-right">
              n
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <th scope="row" className="px-3 py-2.5 text-left font-bold">
                {row.key}
              </th>
              {row.dist.map((d) => (
                <TableCell key={d.code} className={NUM}>
                  {formatInt(d.count)} ({formatRate(d.pct)})
                </TableCell>
              ))}
              <TableCell className={NUM}>{formatInt(row.n)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableToggle>
  );
}
