// Monitoring (R-22): summary cards, daily responses (WIB days), responses per D8/D9 vs
// population, population CSV upload. Default data: official mode, excluded left out.
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DailyChart } from '@/components/admin/DailyChart';
import { PopulationUpload } from '@/components/admin/PopulationUpload';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { loadMonitoring } from '@/lib/monitoring';
import { parseFilter, type MonitoringFilter } from '@/lib/monitoring/filter';
import { formatDuration, formatInt, formatRate } from '@/lib/monitoring/format';
import type { Monitoring } from '@/lib/monitoring/stats';
import { formatWib, wibDayKey } from '@/lib/time/wib';

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function MonitoringPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={null}>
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
      <section className="card" aria-labelledby="mon-title">
        <h2 id="mon-title">Pemantauan partisipasi</h2>
        <FilterForm filter={filter} />
        <p className="admin-n">
          Data: <strong>{MODE_LABEL[filter.mode]}</strong>,{' '}
          {filter.excluded === 'exclude'
            ? 'tanpa respons dikecualikan'
            : 'termasuk respons dikecualikan'}{' '}
          · <strong>n = {formatInt(stats.n)}</strong> · per {formatWib(now)}
        </p>
        {stats.n < smallCellThreshold && (
          <p className="admin-warn" role="note">
            <span aria-hidden="true">⚠ </span>n &lt; {smallCellThreshold} — jangan disajikan
            terpisah dalam laporan.
          </p>
        )}
        <Cards stats={stats} today={wibDayKey(now)} />
      </section>

      <section className="card" aria-labelledby="daily-title">
        <h2 id="daily-title">Respons lengkap per hari (WIB)</h2>
        {stats.daily.length === 0 ? (
          <p>Belum ada respons.</p>
        ) : (
          <figure className="admin-figure">
            <figcaption className="admin-hint">
              Jumlah respons per hari kalender WIB, {stats.daily[0].day} s.d.{' '}
              {stats.daily.at(-1)!.day}. Total {formatInt(stats.n)}.
            </figcaption>
            <DailyChart data={stats.daily} />
            <details>
              <summary>Tampilkan sebagai tabel</summary>
              <div
                className="admin-table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Tabel respons per hari"
              >
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Tanggal (WIB)</th>
                      <th scope="col" className="num">
                        Respons
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.daily.map((d) => (
                      <tr key={d.day}>
                        <td>{d.day}</td>
                        <td className="num">{formatInt(d.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </figure>
        )}
      </section>

      <section className="card" aria-labelledby="unit-title">
        <h2 id="unit-title">Respons per unit (D8/D9)</h2>
        <UnitTable
          stats={stats}
          withPopulation={populationUploaded && filter.mode === 'OFFICIAL'}
          note={
            populationUploaded && filter.mode !== 'OFFICIAL'
              ? 'Populasi dan persentase per unit hanya ditampilkan untuk mode Resmi.'
              : null
          }
        />
      </section>

      <section className="card" aria-labelledby="pop-title">
        <h2 id="pop-title">Populasi per unit</h2>
        <p>
          {populationUploaded
            ? `Populasi per unit sudah diunggah: Σ ${formatInt(stats.effectivePopulation.value)} pegawai menggantikan total populasi di Pengaturan.`
            : `Belum ada data populasi per unit. Tingkat respons memakai total populasi di Pengaturan (${formatInt(stats.effectivePopulation.value)}).`}
        </p>
        <PopulationUpload csrf={csrfToken(admin)} uploaded={populationUploaded} />
      </section>
    </>
  );
}

function FilterForm({ filter }: { filter: MonitoringFilter }) {
  return (
    <form method="get" className="admin-filter">
      <div className="admin-field">
        <label htmlFor="f-mode">Mode</label>
        <select id="f-mode" name="mode" defaultValue={filter.mode}>
          <option value="OFFICIAL">Resmi</option>
          <option value="PILOT">Pilot</option>
          <option value="ALL">Resmi + pilot</option>
        </select>
      </div>
      <div className="admin-field">
        <label htmlFor="f-excluded">Respons dikecualikan</label>
        <select id="f-excluded" name="excluded" defaultValue={filter.excluded}>
          <option value="exclude">Tidak disertakan</option>
          <option value="include">Disertakan</option>
        </select>
      </div>
      <button type="submit" className="secondary">
        Terapkan
      </button>
    </form>
  );
}

function Cards({ stats, today }: { stats: Monitoring; today: string }) {
  const pop = stats.effectivePopulation;
  const cards: [string, string, string?][] = [
    ['Respons lengkap', formatInt(stats.n)],
    ['Menolak persetujuan', formatInt(stats.declined), 'Hanya penghitung; tanpa data lain.'],
    ['Respons hari ini', formatInt(stats.today), `${today} (WIB)`],
    ['Median durasi', formatDuration(stats.medianDurationSec)],
    [
      'Tingkat respons',
      formatRate(stats.responseRate),
      stats.rateNote === 'pilot'
        ? 'Tidak berlaku untuk pilot.'
        : `${stats.rateNote === 'officialOnly' ? 'Hanya respons resmi. ' : ''}Pembagi ${formatInt(pop.value)} (${pop.source === 'units' ? 'Σ populasi unit' : 'total populasi'}).`,
    ],
  ];
  return (
    <dl className="admin-cards">
      {cards.map(([label, value, note]) => (
        <div key={label} className="admin-stat">
          <dt>{label}</dt>
          <dd>
            <span className="admin-stat-value">{value}</span>
            {note && <span className="admin-hint">{note}</span>}
          </dd>
        </div>
      ))}
    </dl>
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
  return (
    <>
      {note && <p className="admin-hint">{note}</p>}
      {!withPopulation && !note && (
        <p className="admin-hint">
          Unggah populasi per unit untuk menampilkan populasi dan persentase per unit.
        </p>
      )}
      <div className="admin-table-wrap" tabIndex={0} role="region" aria-labelledby="unit-title">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Unit</th>
              <th scope="col" className="num">
                Respons
              </th>
              {withPopulation && (
                <>
                  <th scope="col" className="num">
                    Populasi
                  </th>
                  <th scope="col" className="num">
                    % respons
                  </th>
                </>
              )}
            </tr>
          </thead>
          {stats.byD8.map((g) => (
            <tbody key={g.code}>
              <tr className="admin-group-row">
                <th scope="rowgroup">
                  {g.code}. {g.label}
                </th>
                <td className="num">{formatInt(g.count)}</td>
                {withPopulation && (
                  <>
                    <td className="num">{formatInt(g.population ?? 0)}</td>
                    <td className="num">{formatRate(g.rate)}</td>
                  </>
                )}
              </tr>
              {g.units.map((u) => (
                <tr key={u.code}>
                  <th scope="row" className="admin-unit">
                    <span className="admin-code">{u.code}</span> {u.label}
                  </th>
                  <td className="num">{formatInt(u.count)}</td>
                  {withPopulation && (
                    <>
                      <td className="num">{formatInt(u.population ?? 0)}</td>
                      <td className="num">{formatRate(u.rate)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {stats.unknownUnit > 0 && (
        <p className="admin-warn">
          <span aria-hidden="true">⚠ </span>
          {formatInt(stats.unknownUnit)} respons tanpa kode unit yang dikenal.
        </p>
      )}
    </>
  );
}
