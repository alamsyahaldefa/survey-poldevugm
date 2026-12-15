'use client';

import { CalendarClock, FlaskConical, Power, Ruler, Save, TriangleAlert } from 'lucide-react';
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
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  SETTINGS_FIELD_LABELS as L,
  settingsErrorMessage,
  settingsSchema,
  type SettingsInput,
} from '@/lib/validation/settings';

type Field = keyof SettingsInput;
type Form = Omit<SettingsInput, 'smallCellThreshold' | 'speedFlagSeconds' | 'totalPopulation'> & {
  smallCellThreshold: string;
  speedFlagSeconds: string;
  totalPopulation: string;
};

type NumberField = 'smallCellThreshold' | 'speedFlagSeconds' | 'totalPopulation';
const ORDER: Field[] = [
  'isOpen',
  'openAt',
  'closeAt',
  'pilotEnabled',
  'randomizeA8A10',
  'smallCellThreshold',
  'speedFlagSeconds',
  'totalPopulation',
];

/** '' stays '' (rejected by the schema), never 0. */
function toPayload(f: Form): Record<Field, unknown> {
  const num = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : s);
  return {
    ...f,
    smallCellThreshold: num(f.smallCellThreshold),
    speedFlagSeconds: num(f.speedFlagSeconds),
    totalPopulation: num(f.totalPopulation),
  };
}

export function SettingsForm({
  csrf,
  initial,
  instrumentVersion,
  updatedAt,
}: {
  csrf: string;
  initial: SettingsInput;
  instrumentVersion: string;
  updatedAt: string | null;
}) {
  const [form, setForm] = useState<Form>(() => ({
    ...initial,
    smallCellThreshold: String(initial.smallCellThreshold),
    speedFlagSeconds: String(initial.speedFlagSeconds),
    totalPopulation: String(initial.totalPopulation),
  }));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<{ kind: 'ok' | 'fail'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(initial.isOpen);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  function showErrors(issues: { path: string; message: string }[]) {
    const next: Partial<Record<Field, string>> = {};
    for (const i of issues) {
      const field = i.path as Field;
      if (ORDER.includes(field) && !next[field])
        next[field] = settingsErrorMessage(field, i.message);
    }
    setErrors(next);
    const first = ORDER.find((f) => next[f]);
    if (first)
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>(`#set-${first}`)?.focus(),
      );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setStatus(null);
    const payload = toPayload(form);
    const check = settingsSchema.safeParse(payload);
    if (!check.success) {
      showErrors(check.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
      return;
    }
    setErrors({});
    // Opening the official survey reaches every employee with the link: confirm first.
    if (form.isOpen && !savedOpen) {
      setConfirmOpen(true);
      return;
    }
    void save(payload);
  }

  async function save(payload: Record<Field, unknown>) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setStatus({ kind: 'ok', text: 'Pengaturan tersimpan.' });
        setSavedOpen(form.isOpen);
        toast.success('Pengaturan tersimpan.');
        router.refresh();
      } else if (res.status === 422) {
        const body = (await res.json()) as { issues: { path: string; message: string }[] };
        showErrors(body.issues);
      } else if (res.status === 401) {
        setStatus({ kind: 'fail', text: 'Sesi berakhir. Silakan masuk lagi.' });
      } else {
        setStatus({ kind: 'fail', text: 'Gagal menyimpan. Muat ulang halaman lalu coba lagi.' });
      }
    } catch {
      setStatus({ kind: 'fail', text: 'Tidak dapat terhubung ke server. Coba lagi.' });
    } finally {
      setBusy(false);
    }
  }

  const errorFor = (f: Field) =>
    errors[f] ? (
      <p id={`set-${f}-err`} className="text-sm font-bold text-destructive">
        <span aria-hidden="true">⚠ </span>
        {errors[f]}
      </p>
    ) : null;
  const described = (f: Field, hint?: boolean) =>
    [hint ? `set-${f}-hint` : '', errors[f] ? `set-${f}-err` : ''].filter(Boolean).join(' ') ||
    undefined;

  const toggle = (f: 'isOpen' | 'pilotEnabled' | 'randomizeA8A10', hint: string) => (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-background p-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`set-${f}`} className="text-base">
          {L[f]}
        </Label>
        <p id={`set-${f}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="w-14 text-right text-sm font-bold" aria-hidden="true">
          {form[f] ? 'Aktif' : 'Nonaktif'}
        </span>
        <Switch
          id={`set-${f}`}
          checked={form[f]}
          onCheckedChange={(v) => set(f, v)}
          aria-describedby={`set-${f}-hint`}
        />
      </div>
    </div>
  );

  const dateField = (f: 'openAt' | 'closeAt') => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`set-${f}`}>{L[f]} (WIB)</Label>
      {errorFor(f)}
      <div className="flex flex-wrap gap-2">
        <Input
          id={`set-${f}`}
          type="datetime-local"
          value={form[f]}
          onChange={(e) => set(f, e.target.value)}
          aria-invalid={errors[f] ? true : undefined}
          aria-describedby={described(f)}
          className="w-auto min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => set(f, '')}
          aria-label={`Kosongkan ${L[f].toLowerCase()}`}
        >
          Kosongkan
        </Button>
      </div>
    </div>
  );

  const numberField = (f: NumberField, hint: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`set-${f}`}>{L[f]}</Label>
      <p id={`set-${f}-hint`} className="text-sm text-muted-foreground">
        {hint}
      </p>
      {errorFor(f)}
      <Input
        id={`set-${f}`}
        type="text"
        inputMode="numeric"
        value={form[f]}
        onChange={(e) => set(f, e.target.value)}
        aria-invalid={errors[f] ? true : undefined}
        aria-describedby={described(f, true)}
        className="max-w-48"
      />
    </div>
  );

  const errorCount = Object.keys(errors).length;
  const section = (
    icon: React.ReactNode,
    title: string,
    description: string,
    children: React.ReactNode,
  ) => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  );
  const ic = 'size-5 text-icon';

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {errorCount > 0 && (
        <div role="alert" className="rounded-lg border-l-4 border-destructive bg-card p-4">
          <p className="flex items-center gap-2 font-bold text-destructive">
            <TriangleAlert className="size-5" aria-hidden="true" />
            Periksa {errorCount} isian yang belum valid:
          </p>
          <ul className="mt-2 list-disc pl-6 text-sm">
            {ORDER.filter((f) => errors[f]).map((f) => (
              <li key={f}>
                <a href={`#set-${f}`} className="font-bold text-primary underline">
                  {L[f]}
                </a>
                : {errors[f]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {section(
          <Power className={ic} aria-hidden="true" />,
          'Status survei',
          'Sakelar utama pengisian survei resmi.',
          toggle(
            'isOpen',
            'Sakelar utama. Bila dimatikan, survei tertutup walaupun ada jadwal. Bila dinyalakan, jadwal (jika diisi) membatasi kapan survei bisa diisi.',
          ),
        )}
        {section(
          <CalendarClock className={ic} aria-hidden="true" />,
          'Jadwal (WIB)',
          'Kosongkan bila survei hanya diatur lewat sakelar.',
          <>
            {dateField('openAt')}
            {dateField('closeAt')}
          </>,
        )}
        {section(
          <FlaskConical className={ic} aria-hidden="true" />,
          'Pilot & pengacakan',
          'Uji coba dan tampilan butir.',
          <>
            {toggle(
              'pilotEnabled',
              'Membuka tautan /pilot untuk uji coba. Data pilot tidak masuk dashboard dan ekspor resmi.',
            )}
            {toggle(
              'randomizeA8A10',
              'Mengacak urutan opsi A8–A10 per responden (opsi "Tidak ada …" dan "Lainnya" tetap di akhir).',
            )}
          </>,
        )}
        {section(
          <Ruler className={ic} aria-hidden="true" />,
          'Ambang',
          'Dipakai di pemantauan, hasil, dan daftar respons.',
          <>
            {numberField(
              'smallCellThreshold',
              'Tampilan terfilter dengan n di bawah nilai ini diberi peringatan. Default 10.',
            )}
            {numberField(
              'speedFlagSeconds',
              'Respons lebih cepat dari ini ditandai SPEED. Default 300 detik (5 menit).',
            )}
            {numberField(
              'totalPopulation',
              'Pembagi tingkat respons bila populasi per unit belum diunggah. Default 746.',
            )}
          </>,
        )}
      </div>

      <Card className="sticky bottom-0 z-10 flex-row flex-wrap items-center justify-between gap-4 px-5 py-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Versi instrumen</dt>
          <dd>{instrumentVersion} (terkunci selama survei berjalan)</dd>
          <dt className="text-muted-foreground">Terakhir diubah</dt>
          <dd>{updatedAt ?? '—'}</dd>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="status"
            className={
              status?.kind === 'fail'
                ? 'text-sm font-bold text-destructive'
                : 'text-sm font-bold text-success'
            }
          >
            {status && (
              <>
                <span aria-hidden="true">{status.kind === 'ok' ? '✓ ' : '⚠ '}</span>
                {status.text}
              </>
            )}
          </p>
          <Button type="submit" disabled={busy}>
            <Save aria-hidden="true" />
            {busy ? 'Menyimpan…' : 'Simpan pengaturan'}
          </Button>
        </div>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buka survei resmi?</AlertDialogTitle>
            <AlertDialogDescription>
              Setelah disimpan, semua pegawai yang memegang tautan dapat mengisi survei resmi (dalam
              batas jadwal, bila diisi). Pastikan konten sudah dibekukan dan mode pilot sesuai
              rencana.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>Respons yang masuk tidak dapat dihapus, hanya dikecualikan.</AlertTitle>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                void save(toPayload(form));
              }}
            >
              Ya, buka survei
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
