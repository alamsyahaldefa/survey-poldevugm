'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

interface CsvError {
  line: number;
  message: string;
}

export function PopulationUpload({ csrf, uploaded }: { csrf: string; uploaded: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<CsvError[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  async function send(method: 'POST' | 'DELETE', body?: string) {
    setBusy(true);
    setErrors([]);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/population', {
        method,
        headers: { 'x-csrf-token': csrf, ...(body ? { 'content-type': 'text/csv' } : {}) },
        body,
      });
      const json = (await res.json().catch(() => ({}))) as {
        errors?: CsvError[];
        units?: number;
        total?: number;
      };
      if (res.ok) {
        setStatus(
          method === 'POST'
            ? `Populasi ${json.units} unit tersimpan (total ${json.total?.toLocaleString('id-ID')} pegawai).`
            : 'Data populasi per unit dihapus. Tingkat respons kembali memakai total populasi di Pengaturan.',
        );
        if (fileRef.current) fileRef.current.value = '';
        router.refresh();
      } else if (res.status === 422 && json.errors) {
        setErrors(json.errors);
      } else {
        setErrors([{ line: 0, message: 'Gagal menyimpan. Muat ulang halaman lalu coba lagi.' }]);
      }
    } catch {
      setErrors([{ line: 0, message: 'Tidak dapat terhubung ke server. Coba lagi.' }]);
    } finally {
      setBusy(false);
      setConfirmClear(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setErrors([{ line: 0, message: 'Pilih berkas CSV terlebih dahulu.' }]);
      fileRef.current?.focus();
      return;
    }
    await send('POST', await file.text());
  }

  return (
    <form onSubmit={onSubmit} className="admin-form" noValidate>
      <div className="admin-field">
        <label htmlFor="population-file">Berkas CSV populasi per unit</label>
        <p id="population-hint" className="admin-hint">
          Kolom: <code>d8,d9,populasi</code> (pemisah koma atau titik koma). Kode d9 = D8 × 100 +
          urutan unit, mis. 101–115. Semua unit wajib ada; populasi 0 sah untuk unit berpopulasi nol
          (persentasenya tampil “—”). Unggahan baru mengganti seluruh data sebelumnya.
        </p>
        <input
          ref={fileRef}
          id="population-file"
          type="file"
          accept=".csv,text/csv"
          aria-describedby="population-hint"
        />
      </div>
      {errors.length > 0 && (
        <div role="alert" className="error-summary">
          <p className="error-summary-title">Berkas belum dapat disimpan:</p>
          <ul>
            {errors.map((e, i) => (
              <li key={i}>{e.line ? `Baris ${e.line}: ${e.message}` : e.message}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="admin-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Memproses…' : 'Unggah populasi'}
        </button>
        {uploaded && !confirmClear && (
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => setConfirmClear(true)}
          >
            Hapus data populasi
          </button>
        )}
        <p role="status" className="admin-ok">
          {status && (
            <>
              <span aria-hidden="true">✓ </span>
              {status}
            </>
          )}
        </p>
      </div>
      {confirmClear && (
        <div role="alertdialog" aria-labelledby="clear-title" className="admin-confirm">
          <p id="clear-title">
            Hapus data populasi per unit? Tingkat respons akan memakai total populasi di Pengaturan.
          </p>
          <div className="admin-actions">
            <button type="button" onClick={() => send('DELETE')} disabled={busy} autoFocus>
              Ya, hapus
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmClear(false)}>
              Batal
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
