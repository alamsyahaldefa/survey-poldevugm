// Pilot evaluation (mode = PILOT only; excluded responses left out): FV1–FV3, FV_NOTE notes,
// duration quartiles, consent declines vs responses, and the anchoring check (aspects with
// Aktual = Harapan per respondent). Every block shows n and the small-cell warning.
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { DistBar, ScaleLegend } from '@/components/admin/DistBar';
import { SmallCellNote } from '@/components/admin/SmallCellNote';
import { currentAdmin } from '@/lib/auth/session';
import { formatDuration, formatInt, formatRate } from '@/lib/monitoring/format';
import { loadPilot } from '@/lib/pilot';
import { computePilot, type PilotStats } from '@/lib/pilot/stats';
import { formatWib } from '@/lib/time/wib';

export default function PilotPage() {
  return (
    <Suspense fallback={null}>
      <PilotView />
    </Suspense>
  );
}

async function PilotView() {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/pilot');
  const { rows, counts, threshold } = await loadPilot();
  const s = computePilot(rows, counts, threshold);

  return (
    <>
      <section className="card" aria-labelledby="pilot-title">
        <h2 id="pilot-title">Evaluasi pilot</h2>
        <p className="admin-hint">
          Data: mode pilot saja, tanpa respons yang dikecualikan. Data pilot tidak masuk ke
          pemantauan, hasil, dan ekspor resmi.
        </p>
        <SmallCellNote n={s.n} threshold={s.threshold} />
        <Summary s={s} />
        <form method="get" action="/api/admin/pilot/export" className="admin-form">
          <fieldset className="admin-group">
            <legend>Ekspor CSV pilot</legend>
            <p className="admin-hint">
              Satu baris per respons pilot: ID, WAKTU (WIB), DURATION_SEC, FV1–FV3 (kode), FV_NOTE,
              OCAI_SAME (0–6). Data lengkap pilot ada di halaman Ekspor (mode Pilot saja).
            </p>
            <div className="admin-field">
              <label htmlFor="p-sep">Pemisah kolom</label>
              <select id="p-sep" name="sep" defaultValue="semicolon" className="min-h-11">
                <option value="semicolon">Titik koma (;)</option>
                <option value="comma">Koma (,)</option>
              </select>
            </div>
          </fieldset>
          <button type="submit">Unduh CSV pilot</button>
        </form>
      </section>

      <section className="card" aria-labelledby="pilot-fv">
        <h2 id="pilot-fv">Face validity (FV1–FV3)</h2>
        {s.fv.map((item) => (
          <div key={item.key} className="admin-dist-item">
            <p className="admin-dist-label">
              <span className="admin-code">{item.key}</span> {item.title}
            </p>
            <SmallCellNote n={item.n} threshold={s.threshold} />
            <ScaleLegend scale={item.dist} />
            <DistBar dist={item.dist} label={`${item.key} ${item.title}`} />
          </div>
        ))}
        <CountTable
          caption="FV1–FV3: jumlah per pilihan"
          head={['1', '2', '3', '4', '5']}
          rows={s.fv.map((f) => ({ key: f.key, counts: f.dist.map((d) => d.count), n: f.n }))}
        />
      </section>

      <section className="card" aria-labelledby="pilot-dur">
        <h2 id="pilot-dur">Durasi pengisian</h2>
        <SmallCellNote n={s.duration.n} threshold={s.threshold} />
        <dl className="admin-cards">
          {(
            [
              ['P25', formatDuration(s.duration.p25)],
              ['Median', formatDuration(s.duration.median)],
              ['P75', formatDuration(s.duration.p75)],
              [
                'Tercepat – terlama',
                `${formatDuration(s.duration.min)} – ${formatDuration(s.duration.max)}`,
              ],
              ['Dalam target 16–25 menit', formatRate(s.duration.inTarget)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="admin-stat">
              <dt>{label}</dt>
              <dd>
                <span className="admin-stat-value">{value}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="admin-hint">
          Durasi = jumlah waktu per halaman (termasuk ringkasan). Kuartil dihitung dengan
          interpolasi linear.
        </p>
      </section>

      <section className="card" aria-labelledby="pilot-anchor">
        <h2 id="pilot-anchor">Evaluasi anchoring (Aktual = Harapan)</h2>
        <SmallCellNote n={s.anchoring.n} threshold={s.threshold} />
        <p>
          Jumlah aspek OCAI (0–6) yang kolom Aktual dan Harapannya identik, per responden. Nilai
          identik sah dan tidak pernah diberi peringatan kepada responden; angka ini hanya untuk
          menilai kemungkinan anchoring.
        </p>
        <p>
          Aspek identik: <strong>{formatRate(s.anchoring.aspectShare)}</strong> dari semua aspek ·
          responden dengan ≥ 1 aspek identik: <strong>{formatRate(s.anchoring.anyShare)}</strong>
        </p>
        <ul className="m-0 list-none p-0" aria-label="Sebaran jumlah aspek identik">
          {s.anchoring.dist.map((d) => (
            <li key={d.code} className="flex items-center gap-3 py-1">
              <span className="w-16 shrink-0">{d.label}</span>
              <span className="h-4 flex-1 rounded bg-surface" aria-hidden="true">
                <span
                  className="block h-4 rounded bg-brand-dark"
                  style={{ width: `${(d.pct ?? 0) * 100}%` }}
                />
              </span>
              <span className="w-28 shrink-0 text-right">
                {formatInt(d.count)} ({formatRate(d.pct)})
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="pilot-funnel">
        <h2 id="pilot-funnel">Mulai, selesai, dan putus di tengah</h2>
        <dl className="admin-cards">
          {(
            [
              ['Mulai mengisi', formatInt(s.funnel.starts)],
              ['Selesai (terkirim)', formatInt(s.funnel.completed)],
              [
                'Putus di tengah (perkiraan)',
                `${formatInt(s.funnel.dropout)} (${formatRate(s.funnel.dropoutRate)})`,
              ],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="admin-stat">
              <dt>{label}</dt>
              <dd>
                <span className="admin-stat-value">{value}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="admin-hint">
          Mulai = responden yang memilih &quot;Ya&quot; pada persetujuan lalu lanjut (dihitung tanpa
          IP, perangkat, atau jawaban). Selesai = semua respons pilot yang terkirim, termasuk yang
          dikecualikan. Putus di tengah = mulai − selesai, persentase terhadap mulai. Angka ini
          perkiraan: responden yang mulai lagi di browser atau perangkat lain, atau yang drafnya
          terhapus, terhitung mulai lebih dari sekali, sehingga angka putus bisa sedikit lebih
          tinggi dari kenyataan. Draf yang dilanjutkan di browser yang sama tidak dihitung ulang.
          Penghitung ini baru berjalan sejak 14 Desember 2026.
        </p>
      </section>

      <section className="card" aria-labelledby="pilot-consent">
        <h2 id="pilot-consent">Persetujuan ditolak vs respons</h2>
        <p>
          Menolak persetujuan: <strong>{formatInt(s.consent.declines)}</strong> · respons terkirim:{' '}
          <strong>{formatInt(s.consent.responses)}</strong> · proporsi menolak:{' '}
          <strong>{formatRate(s.consent.declineRate)}</strong>
        </p>
        <p className="admin-hint">
          Proporsi = menolak ÷ (menolak + respons). Pengisian yang berhenti di tengah jalan tidak
          terhitung karena draf hanya tersimpan di perangkat responden.
        </p>
      </section>

      <section className="card" aria-labelledby="pilot-notes">
        <h2 id="pilot-notes">Catatan peserta (FV_NOTE)</h2>
        <p className="admin-n">
          <strong>{formatInt(s.notes.length)}</strong> catatan dari {formatInt(s.n)} respons
        </p>
        {s.notes.length === 0 ? (
          <p>Belum ada catatan.</p>
        ) : (
          <ol className="m-0 grid list-none gap-3 p-0">
            {s.notes.map((note, i) => (
              <li key={i} className="rounded border border-line p-3">
                <p className="m-0 text-sm text-muted">{formatWib(note.submittedAt)} WIB</p>
                <p className="m-0 whitespace-pre-wrap break-words">{note.text}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function Summary({ s }: { s: PilotStats }) {
  return (
    <p>
      Respons pilot: <strong>{formatInt(s.n)}</strong> · median durasi:{' '}
      <strong>{formatDuration(s.duration.median)}</strong> · catatan:{' '}
      <strong>{formatInt(s.notes.length)}</strong>
    </p>
  );
}

function CountTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: { key: string; counts: number[]; n: number }[];
}) {
  return (
    <details>
      <summary className="py-2.5">Tampilkan sebagai tabel</summary>
      <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={caption}>
        <table className="admin-table">
          <caption>{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Butir</th>
              {head.map((h) => (
                <th key={h} scope="col" className="num">
                  {h}
                </th>
              ))}
              <th scope="col" className="num">
                n
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.key}</th>
                {r.counts.map((c, i) => (
                  <td key={i} className="num">
                    {formatInt(c)}
                  </td>
                ))}
                <td className="num">{formatInt(r.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
