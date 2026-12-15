'use client';

import { Trash2, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
        const text =
          method === 'POST'
            ? `Populasi ${json.units} unit tersimpan (total ${json.total?.toLocaleString('id-ID')} pegawai).`
            : 'Data populasi per unit dihapus. Tingkat respons kembali memakai total populasi di Pengaturan.';
        setStatus(text);
        toast.success(text);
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="population-file">Berkas CSV populasi per unit</Label>
        <p id="population-hint" className="text-sm text-muted-foreground">
          Kolom: <code>d8,d9,populasi</code> (pemisah koma atau titik koma). Kode d9 = D8 × 100 +
          urutan unit, mis. 101–115. Semua unit wajib ada; populasi 0 sah untuk unit berpopulasi nol
          (persentasenya tampil “—”). Unggahan baru mengganti seluruh data sebelumnya.
        </p>
        <Input
          ref={fileRef}
          id="population-file"
          type="file"
          accept=".csv,text/csv"
          aria-describedby="population-hint"
          className="max-w-xl"
        />
      </div>
      {errors.length > 0 && (
        <div role="alert" className="rounded-lg border-l-4 border-destructive bg-card p-4">
          <p className="font-bold text-destructive">Berkas belum dapat disimpan:</p>
          <ul className="mt-1 list-disc pl-6 text-sm">
            {errors.map((e, i) => (
              <li key={i}>{e.line ? `Baris ${e.line}: ${e.message}` : e.message}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          <Upload aria-hidden="true" />
          {busy ? 'Memproses…' : 'Unggah populasi'}
        </Button>
        {uploaded && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            disabled={busy}
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 aria-hidden="true" />
            Hapus data populasi
          </Button>
        )}
        <p role="status" className="text-sm font-bold text-success">
          {status && (
            <>
              <span aria-hidden="true">✓ </span>
              {status}
            </>
          )}
        </p>
      </div>
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data populasi per unit?</AlertDialogTitle>
            <AlertDialogDescription>
              Tingkat respons akan memakai total populasi di Pengaturan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void send('DELETE');
              }}
              disabled={busy}
            >
              Ya, hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
