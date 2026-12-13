// Response list (R-24): time (WIB), duration, mode, quality flags computed when read,
// exclusion status. Never shows IP, user agent, fingerprint or answers.
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { ExclusionControl } from '@/components/admin/ExclusionControl';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { formatDuration, formatInt } from '@/lib/monitoring/format';
import { loadResponseList } from '@/lib/responses/loadList';
import {
  parseListFilter,
  type FlagKey,
  type ListFilter,
  type ListShow,
} from '@/lib/responses/list';
import { formatWib } from '@/lib/time/wib';

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function ResponsesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={null}>
      <List searchParams={searchParams} />
    </Suspense>
  );
}

const FLAG_INFO: Record<FlagKey, { label: string; hint: string }> = {
  DUP: {
    label: 'DUP',
    hint: 'Kemungkinan duplikat: perangkat sama dan D1–D9 identik dalam 24 jam',
  },
  SPEED: { label: 'SPEED', hint: 'Durasi di bawah ambang di Pengaturan' },
  STRAIGHT: {
    label: 'STRAIGHT',
    hint: 'Jawaban sama di semua baris pada ≥ 4 dari 6 matriks A1–A6',
  },
};
const SHOW_LABEL: Record<ListShow, string> = {
  all: 'Semua',
  flagged: 'Ada penanda',
  excluded: 'Dikecualikan',
  DUP: 'DUP',
  SPEED: 'SPEED',
  STRAIGHT: 'STRAIGHT',
};
const MODE_LABEL = { OFFICIAL: 'Resmi', PILOT: 'Pilot' } as const;

function href(f: ListFilter, page: number) {
  const q = new URLSearchParams({ mode: f.mode, show: f.show, page: String(page) });
  return `/admin/responses?${q}`;
}

async function List({ searchParams }: { searchParams: Search }) {
  await connection();
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login?next=/admin/responses');
  const filter = parseListFilter(await searchParams);
  const list = await loadResponseList(filter);
  const csrf = csrfToken(admin);

  return (
    <section className="card" aria-labelledby="list-title">
      <h2 id="list-title">Daftar respons</h2>
      <form method="get" className="admin-filter">
        <div className="admin-field">
          <label htmlFor="l-mode">Mode</label>
          <select id="l-mode" name="mode" defaultValue={filter.mode}>
            <option value="ALL">Resmi + pilot</option>
            <option value="OFFICIAL">Resmi</option>
            <option value="PILOT">Pilot</option>
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor="l-show">Tampilkan</label>
          <select id="l-show" name="show" defaultValue={filter.show}>
            {(Object.keys(SHOW_LABEL) as ListShow[]).map((k) => (
              <option key={k} value={k}>
                {SHOW_LABEL[k]} ({formatInt(k === 'all' ? list.counts.all : list.counts[k])})
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="secondary">
          Terapkan
        </button>
      </form>

      <dl className="admin-flag-legend">
        {(Object.keys(FLAG_INFO) as FlagKey[]).map((k) => (
          <div key={k}>
            <dt>
              <span className="admin-flag">{FLAG_INFO[k].label}</span>
            </dt>
            <dd>{FLAG_INFO[k].hint}</dd>
          </div>
        ))}
      </dl>
      <p className="admin-hint">
        Penanda dihitung saat halaman dibuka dan hanya untuk ditinjau; respons tidak pernah dihapus.
        Respons yang dikecualikan tidak masuk hasil agregat dan ditandai di ekspor.
      </p>

      <p className="admin-n" aria-live="polite">
        {formatInt(list.total)} respons · halaman {list.page} dari {list.pages}
      </p>

      {list.rows.length === 0 ? (
        <p>Tidak ada respons untuk filter ini.</p>
      ) : (
        <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Tabel respons">
          <table className="admin-table admin-responses">
            <thead>
              <tr>
                <th scope="col">Waktu (WIB)</th>
                <th scope="col">ID</th>
                <th scope="col">Mode</th>
                <th scope="col" className="num">
                  Durasi
                </th>
                <th scope="col">Penanda</th>
                <th scope="col">Status</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((r) => {
                const shortId = r.id.slice(0, 8);
                return (
                  <tr key={r.id} data-response-id={r.id}>
                    <td>{formatWib(r.submittedAt)}</td>
                    <td>
                      <code title={r.id}>{shortId}</code>
                    </td>
                    <td>{MODE_LABEL[r.mode]}</td>
                    <td className="num">{formatDuration(r.durationSec)}</td>
                    <td>
                      {r.flags.length ? (
                        <ul className="admin-flags">
                          {r.flags.map((f) => (
                            <li key={f} className="admin-flag" title={FLAG_INFO[f].hint}>
                              {FLAG_INFO[f].label}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="admin-hint">—</span>
                      )}
                    </td>
                    <td>
                      {r.excluded ? (
                        <>
                          <strong>
                            <span aria-hidden="true">⊘ </span>Dikecualikan
                          </strong>
                          <span className="admin-reason">{r.excludedReason}</span>
                        </>
                      ) : (
                        'Dihitung'
                      )}
                    </td>
                    <td>
                      <ExclusionControl
                        id={r.id}
                        shortId={shortId}
                        excluded={r.excluded}
                        csrf={csrf}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {list.pages > 1 && (
        <nav className="admin-pager" aria-label="Halaman daftar respons">
          {list.page > 1 ? <Link href={href(filter, list.page - 1)}>‹ Sebelumnya</Link> : <span />}
          <span>
            Halaman {list.page} dari {list.pages}
          </span>
          {list.page < list.pages ? (
            <Link href={href(filter, list.page + 1)}>Berikutnya ›</Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
