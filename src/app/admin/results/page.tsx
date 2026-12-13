// Aggregated results (R-23). Filter: mode + one code per D1–D9. Excluded responses are never
// included. Every card shows n and the small-cell warning. OCAI scores are "penekanan
// relatif" (relative emphasis), not percentages of staff. Bagian III: per item only, no
// composite index; negatively worded rows shown as answered.
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DistBar, ScaleLegend } from '@/components/admin/DistBar';
import { OcaiBars } from '@/components/admin/OcaiBars';
import { SmallCellNote } from '@/components/admin/SmallCellNote';
import { loadResults } from '@/lib/aggregation';
import {
  parseResultsFilter,
  type DemoFilterKey,
  type ResultsFilter,
} from '@/lib/aggregation/filter';
import type { DistRow, Results } from '@/lib/aggregation/results';
import { currentAdmin } from '@/lib/auth/session';
import { d9ByD8, demoItems, ocaiColumnLabels } from '@/lib/instrument';
import { formatInt, formatRate } from '@/lib/monitoring/format';
import { formatGap, formatScore, type OcaiScores } from '@/lib/scoring/ocai';
import { OCAI_TYPES } from '@/lib/scoring/types';

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ResultsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={null}>
      <ResultsView searchParams={searchParams} />
    </Suspense>
  );
}

const RELATIVE_NOTE =
  'Skor menunjukkan penekanan relatif antarpernyataan (0–100), bukan persentase pegawai atau penilaian baik/buruk.';

async function ResultsView({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/results');
  const filter = parseResultsFilter(await searchParams);
  const r = await loadResults(filter);

  return (
    <>
      <section className="card" aria-labelledby="res-title">
        <h2 id="res-title">Hasil agregat</h2>
        <FilterForm filter={filter} />
        <p className="admin-hint">
          Respons yang dikecualikan tidak pernah dihitung. Data: {describeFilter(filter)}.
        </p>
        {filter.d9Ignored && (
          <p className="admin-warn" role="note">
            <span aria-hidden="true">⚠ </span>Unit D9 yang dipilih bukan bagian dari D8 yang
            dipilih, sehingga filter D9 diabaikan.
          </p>
        )}
        <SmallCellNote n={r.n} threshold={r.threshold} />
      </section>

      <OcaiSection r={r} />
      {r.matrices.map((m) => (
        <section key={m.key} className="card" aria-labelledby={`res-${m.key}`}>
          <h2 id={`res-${m.key}`}>{m.title}</h2>
          <SmallCellNote n={m.n} threshold={r.threshold} />
          <ScaleLegend scale={m.scale} />
          {m.rows.map((row) => (
            <DistItem key={row.key} row={row} />
          ))}
          <DistTable rows={m.rows} scale={m.scale} caption={`${m.key}: jumlah per pilihan`} />
        </section>
      ))}
      <section className="card" aria-labelledby="res-A7">
        <h2 id="res-A7">{r.a7.title}</h2>
        <SmallCellNote n={r.a7.n} threshold={r.threshold} />
        <ScaleLegend scale={r.a7.row.dist} />
        <DistItem row={r.a7.row} />
        <DistTable rows={[r.a7.row]} scale={r.a7.row.dist} caption="A7: jumlah per pilihan" />
      </section>
      {r.multi.map((m) => (
        <section key={m.key} className="card" aria-labelledby={`res-${m.key}`}>
          <h2 id={`res-${m.key}`}>{m.title}</h2>
          <SmallCellNote n={m.n} threshold={r.threshold} />
          <p className="admin-hint">
            Persentase = responden valid yang memilih opsi itu (n = {formatInt(m.n)}). Responden
            boleh memilih hingga 3 opsi, sehingga total dapat melebihi 100%.
          </p>
          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-label={`Peringkat ${m.key}`}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col" className="num">
                    #
                  </th>
                  <th scope="col">Opsi</th>
                  <th scope="col" className="num">
                    Responden
                  </th>
                  <th scope="col" className="num">
                    %
                  </th>
                </tr>
              </thead>
              <tbody>
                {m.ranking.map((o, i) => (
                  <tr key={o.code}>
                    <td className="num">{i + 1}</td>
                    <th scope="row">{o.label}</th>
                    <td className="num">{formatInt(o.count)}</td>
                    <td className="num">{formatRate(o.pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details>
            <summary>Isian “Lainnya” ({formatInt(m.others.length)})</summary>
            {m.others.length ? (
              <ul className="admin-others">
                {m.others.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            ) : (
              <p>Tidak ada isian.</p>
            )}
          </details>
        </section>
      ))}
    </>
  );
}

function describeFilter(f: ResultsFilter): string {
  const mode = { OFFICIAL: 'Resmi', PILOT: 'Pilot', ALL: 'Resmi + pilot' }[f.mode];
  const parts = Object.entries(f.demo).map(([k, v]) => `${k} = ${v}`);
  return [mode, ...parts].join(', ');
}

function FilterForm({ filter }: { filter: ResultsFilter }) {
  return (
    <form method="get" className="admin-filter admin-filter-grid">
      <div className="admin-field">
        <label htmlFor="r-mode">Mode</label>
        <select id="r-mode" name="mode" defaultValue={filter.mode}>
          <option value="OFFICIAL">Resmi</option>
          <option value="PILOT">Pilot</option>
          <option value="ALL">Resmi + pilot</option>
        </select>
      </div>
      {demoItems.map((item) => (
        <div className="admin-field" key={item.key}>
          <label htmlFor={`r-${item.key}`}>{item.title}</label>
          <select
            id={`r-${item.key}`}
            name={item.key}
            defaultValue={filter.demo[item.key as DemoFilterKey] ?? ''}
          >
            <option value="">Semua</option>
            {item.options.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      <div className="admin-field">
        <label htmlFor="r-D9">D9. Unit</label>
        <select id="r-D9" name="D9" defaultValue={filter.demo.D9 ?? ''}>
          <option value="">Semua</option>
          {[...d9ByD8.entries()].map(([d8, units]) => (
            <optgroup key={d8} label={demoItems.find((i) => i.key === 'D8')!.options[d8 - 1].label}>
              {units.map((u) => (
                <option key={u.code} value={u.code}>
                  {u.code} {u.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="admin-filter-actions">
        <button type="submit">Terapkan</button>
        <a href="/admin/results" className="admin-link-button">
          Hapus filter
        </a>
      </div>
    </form>
  );
}

function OcaiSection({ r }: { r: Results }) {
  const s = r.ocai.overall;
  return (
    <section className="card" aria-labelledby="res-ocai">
      <h2 id="res-ocai">Skor OCAI — penekanan relatif</h2>
      <SmallCellNote n={r.ocai.n} threshold={r.threshold} />
      <p className="admin-hint">{RELATIVE_NOTE}</p>
      {s ? (
        <>
          <figure className="admin-figure">
            <figcaption className="admin-hint">
              Rata-rata skor per tipe budaya ({ocaiColumnLabels.CUR} dan {ocaiColumnLabels.PREF}),
              skala penekanan relatif 0–100.
            </figcaption>
            <OcaiBars
              data={OCAI_TYPES.map((t) => ({ type: t, CUR: s.CUR[t], PREF: s.PREF[t] }))}
              labels={ocaiColumnLabels}
            />
          </figure>
          <ScoreTable scores={s} caption="Rata-rata seluruh aspek (1–6)" />
          <h3>Per aspek</h3>
          <div className="admin-aspects">
            {r.ocai.aspects.map((a) =>
              a.scores ? (
                <ScoreTable
                  key={a.aspect}
                  scores={a.scores}
                  caption={`Aspek ${a.aspect}. ${a.title}`}
                />
              ) : null,
            )}
          </div>
        </>
      ) : (
        <p>Belum ada respons untuk filter ini.</p>
      )}
    </section>
  );
}

function ScoreTable({ scores, caption }: { scores: OcaiScores; caption: string }) {
  return (
    <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={caption}>
      <table className="admin-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Tipe</th>
            <th scope="col" className="num">
              {ocaiColumnLabels.CUR}
            </th>
            <th scope="col" className="num">
              {ocaiColumnLabels.PREF}
            </th>
            <th scope="col" className="num">
              Gap ({ocaiColumnLabels.PREF} − {ocaiColumnLabels.CUR})
            </th>
          </tr>
        </thead>
        <tbody>
          {OCAI_TYPES.map((t) => (
            <tr key={t}>
              <th scope="row">{t}</th>
              <td className="num">{formatScore(scores.CUR[t])}</td>
              <td className="num">{formatScore(scores.PREF[t])}</td>
              <td className="num">
                <span aria-hidden="true">
                  {scores.GAP[t] > 0.005 ? '↑ ' : scores.GAP[t] < -0.005 ? '↓ ' : ''}
                </span>
                {formatGap(scores.GAP[t])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DistItem({ row }: { row: DistRow }) {
  return (
    <div className="admin-dist-item">
      <p className="admin-dist-label">
        <span className="admin-code">{row.key}</span> {row.label}
        {row.negative && (
          <span className="admin-neg"> (pernyataan bernada negatif; skor tidak dibalik)</span>
        )}
      </p>
      <DistBar dist={row.dist} label={`${row.key} ${row.label}`} />
      <p className="admin-dist-summary">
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
    <details>
      <summary>Tampilkan sebagai tabel</summary>
      <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={caption}>
        <table className="admin-table">
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Butir</th>
              {scale.map((s) => (
                <th key={s.code} scope="col" className="num" title={s.label}>
                  {s.code}
                </th>
              ))}
              <th scope="col" className="num">
                n
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.key}</th>
                {row.dist.map((d) => (
                  <td key={d.code} className="num">
                    {formatInt(d.count)} ({formatRate(d.pct)})
                  </td>
                ))}
                <td className="num">{formatInt(row.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
