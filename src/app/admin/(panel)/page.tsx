// Monitoring (R-22): summary cards, daily responses (WIB days), responses per D8/D9 vs
// population, population CSV upload. Default data: official mode, excluded left out.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { CalendarCheck, CheckCircle2, Percent, Timer, UserX, TriangleAlert } from 'lucide-react';
import { DailyChart } from '@/components/admin/DailyChart';
import { EmptyState } from '@/components/admin/EmptyState';
import { GetForm, SelectField } from '@/components/admin/FilterBar';
import { KpiCard, KpiGrid } from '@/components/admin/KpiCard';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { PopulationUpload } from '@/components/admin/PopulationUpload';
import { NBadge, SmallCellAlert } from '@/components/admin/SmallCellNote';
import { TableToggle } from '@/components/admin/TableToggle';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { loadMonitoring } from '@/lib/monitoring';
import { parseFilter, type MonitoringFilter } from '@/lib/monitoring/filter';
import { formatDuration, formatInt, formatRate } from '@/lib/monitoring/format';
import type { Monitoring } from '@/lib/monitoring/stats';
import { formatWib, wibDayKey } from '@/lib/time/wib';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Pemantauan — Panel admin' };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function MonitoringPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton kpis={5} />}>
      <Monitor searchParams={searchParams} />
    </Suspense>
  );
}

const MODE_LABEL: Record<MonitoringFilter['mode'], string> = {
  OFFICIAL: 'Resmi',
  PILOT: 'Pilot',
  ALL: 'Resmi + pilot',
};

async function Monitor({ searchParams }: { searchParams: Search }) {
  await connection();
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login');
  const filter = parseFilter(await searchParams);
  const now = new Date();
  const { stats, smallCellThreshold, populationUploaded } = await loadMonitoring(filter, now);

  return (
    <>
      <PageHeader
        title="Pemantauan partisipasi"
        description={
          <>
            Data: <strong className="text-foreground">{MODE_LABEL[filter.mode]}</strong>,{' '}
            {filter.excluded === 'exclude'
              ? 'tanpa respons dikecualikan'
              : 'termasuk respons dikecualikan'}{' '}
            · per {formatWib(now)}
          </>
        }
        actions={<NBadge n={stats.n} />}
      />
      <Card>
        <CardContent>
          <FilterForm filter={filter} />
        </CardContent>
      </Card>
      <SmallCellAlert n={stats.n} threshold={smallCellThreshold} />
      <section aria-labelledby="mon-kpi">
        <h2 id="mon-kpi" className="sr-only">
          Ringkasan
        </h2>
        <Cards stats={stats} today={wibDayKey(now)} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle id="daily-title">Respons lengkap per hari (WIB)</CardTitle>
          {stats.daily.length > 0 && (
            <CardDescription>
              Jumlah respons per hari kalender WIB, {stats.daily[0].day} s.d.{' '}
              {stats.daily.at(-1)!.day}. Total {formatInt(stats.n)}.
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {stats.daily.length === 0 ? (
            <EmptyState>Grafik harian muncul setelah respons pertama masuk.</EmptyState>
          ) : (
            <>
              <DailyChart data={stats.daily} />
              <TableToggle>
                <Table region={{ 'aria-label': 'Tabel respons per hari' }}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Tanggal (WIB)</TableHead>
                      <TableHead scope="col" className="text-right">
                        Respons
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.daily.map((d) => (
                      <TableRow key={d.day}>
                        <TableCell>{d.day}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatInt(d.count)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableToggle>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="unit-title">Respons per unit (D8/D9)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <UnitTable
            stats={stats}
            withPopulation={populationUploaded && filter.mode === 'OFFICIAL'}
            note={
              populationUploaded && filter.mode !== 'OFFICIAL'
                ? 'Populasi dan persentase per unit hanya ditampilkan untuk mode Resmi.'
                : null
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle id="pop-title">Populasi per unit</CardTitle>
          <CardDescription>
            {populationUploaded
              ? `Populasi per unit sudah diunggah: Σ ${formatInt(stats.effectivePopulation.value)} pegawai menggantikan total populasi di Pengaturan.`
              : `Belum ada data populasi per unit. Tingkat respons memakai total populasi di Pengaturan (${formatInt(stats.effectivePopulation.value)}).`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PopulationUpload csrf={csrfToken(admin)} uploaded={populationUploaded} />
        </CardContent>
      </Card>
    </>
  );
}

function FilterForm({ filter }: { filter: MonitoringFilter }) {
  return (
    <GetForm action="/admin" className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
      <SelectField
        id="f-mode"
        label="Mode"
        name="mode"
        defaultValue={filter.mode}
        options={[
          { value: 'OFFICIAL', label: 'Resmi' },
          { value: 'PILOT', label: 'Pilot' },
          { value: 'ALL', label: 'Resmi + pilot' },
        ]}
      />
      <SelectField
        id="f-excluded"
        label="Respons dikecualikan"
        name="excluded"
        defaultValue={filter.excluded}
        options={[
          { value: 'exclude', label: 'Tidak disertakan' },
          { value: 'include', label: 'Disertakan' },
        ]}
      />
      <Button type="submit" variant="outline">
        Terapkan
      </Button>
    </GetForm>
  );
}

function Cards({ stats, today }: { stats: Monitoring; today: string }) {
  const pop = stats.effectivePopulation;
  return (
    <KpiGrid>
      <KpiCard icon={CheckCircle2} label="Respons lengkap" value={formatInt(stats.n)} />
      <KpiCard
        icon={UserX}
        label="Menolak persetujuan"
        value={formatInt(stats.declined)}
        note="Hanya penghitung; tanpa data lain."
      />
      <KpiCard
        icon={CalendarCheck}
        label="Respons hari ini"
        value={formatInt(stats.today)}
        note={`${today} (WIB)`}
      />
      <KpiCard icon={Timer} label="Median durasi" value={formatDuration(stats.medianDurationSec)} />
      <KpiCard
        icon={Percent}
        label="Tingkat respons"
        value={formatRate(stats.responseRate)}
        note={
          stats.rateNote === 'pilot'
            ? 'Tidak berlaku untuk pilot.'
            : `${stats.rateNote === 'officialOnly' ? 'Hanya respons resmi. ' : ''}Pembagi ${formatInt(pop.value)} (${pop.source === 'units' ? 'Σ populasi unit' : 'total populasi'}).`
        }
      />
    </KpiGrid>
  );
}

function UnitTable({
  stats,
  withPopulation,
  note,
}: {
  stats: Monitoring;
  withPopulation: boolean;
  note: string | null;
}) {
  const num = 'text-right tabular-nums';
  return (
    <>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {!withPopulation && !note && (
        <p className="text-sm text-muted-foreground">
          Unggah populasi per unit untuk menampilkan populasi dan persentase per unit.
        </p>
      )}
      <Table region={{ 'aria-labelledby': 'unit-title' }} wrapperClassName="max-h-[32rem]">
        <TableHeader className="sticky top-0 z-10">
          <TableRow>
            <TableHead scope="col">Unit</TableHead>
            <TableHead scope="col" className="text-right">
              Respons
            </TableHead>
            {withPopulation && (
              <>
                <TableHead scope="col" className="text-right">
                  Populasi
                </TableHead>
                <TableHead scope="col" className="text-right">
                  % respons
                </TableHead>
              </>
            )}
          </TableRow>
        </TableHeader>
        {stats.byD8.map((g) => (
          <TableBody key={g.code}>
            <TableRow className="bg-background font-bold">
              <th scope="rowgroup" className="px-3 py-2.5 text-left">
                {g.code}. {g.label}
              </th>
              <TableCell className={num}>{formatInt(g.count)}</TableCell>
              {withPopulation && (
                <>
                  <TableCell className={num}>{formatInt(g.population ?? 0)}</TableCell>
                  <TableCell className={num}>{formatRate(g.rate)}</TableCell>
                </>
              )}
            </TableRow>
            {g.units.map((u) => (
              <TableRow key={u.code}>
                <th scope="row" className="px-3 py-2.5 pl-6 text-left font-normal">
                  <span className="mr-1 font-mono text-xs text-muted-foreground">{u.code}</span>{' '}
                  {u.label}
                </th>
                <TableCell className={num}>{formatInt(u.count)}</TableCell>
                {withPopulation && (
                  <>
                    <TableCell className={num}>{formatInt(u.population ?? 0)}</TableCell>
                    <TableCell className={num}>{formatRate(u.rate)}</TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        ))}
      </Table>
      {stats.unknownUnit > 0 && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>
            {formatInt(stats.unknownUnit)} respons tanpa kode unit yang dikenal.
          </AlertTitle>
        </Alert>
      )}
    </>
  );
}
