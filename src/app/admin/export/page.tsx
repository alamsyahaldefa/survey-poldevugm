// Export page (R-25): plain GET form to /api/admin/export (download). XLSX is recommended
// for Excel; CSV separator defaults to semicolon (Excel with Indonesian locale).
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { currentAdmin } from '@/lib/auth/session';

export default function ExportPage() {
  return (
    <Suspense fallback={null}>
      <ExportForm />
    </Suspense>
  );
}

async function ExportForm() {
  await connection();
  if (!(await currentAdmin())) redirect('/admin/login?next=/admin/export');
  return (
    <section className="card" aria-labelledby="exp-title">
      <h2 id="exp-title">Ekspor data</h2>
      <p>
        Satu baris per respons, kolom sesuai PRD §7.2. Pilihan tunggal diekspor sebagai kode angka;
        labelnya ada di codebook. IP dan user agent tidak pernah diekspor. Setiap ekspor dicatat di
        log audit.
      </p>
      <form method="get" action="/api/admin/export" className="admin-form">
        <fieldset className="admin-group">
          <legend>Format</legend>
          <div className="admin-radio">
            <input type="radio" id="f-xlsx" name="format" value="xlsx" defaultChecked />
            <label htmlFor="f-xlsx">
              XLSX (dianjurkan untuk Excel) — sheet <code>data</code> + <code>codebook</code>, angka
              tersimpan sebagai angka
            </label>
          </div>
          <div className="admin-radio">
            <input type="radio" id="f-csv" name="format" value="csv" />
            <label htmlFor="f-csv">CSV — untuk SPSS, R, atau alat lain (UTF-8 dengan BOM)</label>
          </div>
          <div className="admin-radio">
            <input type="radio" id="f-codebook" name="format" value="codebook" />
            <label htmlFor="f-codebook">Codebook saja (CSV)</label>
          </div>
        </fieldset>

        <fieldset className="admin-group">
          <legend>Data</legend>
          <div className="admin-field">
            <label htmlFor="e-mode">Mode</label>
            <select id="e-mode" name="mode" defaultValue="official">
              <option value="official">Resmi saja</option>
              <option value="pilot">Pilot saja</option>
              <option value="all">Resmi + pilot</option>
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="e-excluded">Respons dikecualikan</label>
            <select id="e-excluded" name="excluded" defaultValue="exclude">
              <option value="exclude">Tidak disertakan</option>
              <option value="include">Disertakan (kolom EXCLUDED = 1)</option>
            </select>
          </div>
        </fieldset>

        <fieldset className="admin-group">
          <legend>Pemisah kolom CSV</legend>
          <p className="admin-hint" id="sep-hint">
            Excel berbahasa Indonesia memakai titik koma. Pemisah desimal selalu titik (.), misalnya
            skor 25.8333.
          </p>
          <div className="admin-radio">
            <input
              type="radio"
              id="s-semicolon"
              name="sep"
              value="semicolon"
              defaultChecked
              aria-describedby="sep-hint"
            />
            <label htmlFor="s-semicolon">Titik koma (;)</label>
          </div>
          <div className="admin-radio">
            <input type="radio" id="s-comma" name="sep" value="comma" aria-describedby="sep-hint" />
            <label htmlFor="s-comma">Koma (,)</label>
          </div>
        </fieldset>

        <button type="submit">Unduh</button>
      </form>
    </section>
  );
}
