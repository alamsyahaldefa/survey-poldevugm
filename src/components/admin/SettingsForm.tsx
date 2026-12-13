'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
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

  async function onSubmit(e: React.FormEvent) {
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
    setBusy(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setStatus({ kind: 'ok', text: 'Pengaturan tersimpan.' });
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
      <p id={`set-${f}-err`} className="field-error">
        <span aria-hidden="true">⚠ </span>
        {errors[f]}
      </p>
    ) : null;
  const described = (f: Field, hint?: boolean) =>
    [hint ? `set-${f}-hint` : '', errors[f] ? `set-${f}-err` : ''].filter(Boolean).join(' ') ||
    undefined;

  const toggle = (f: 'isOpen' | 'pilotEnabled' | 'randomizeA8A10', hint: string) => (
    <div className="admin-field admin-check">
      <input
        id={`set-${f}`}
        type="checkbox"
        checked={form[f]}
        onChange={(e) => set(f, e.target.checked)}
        aria-describedby={`set-${f}-hint`}
      />
      <div>
        <label htmlFor={`set-${f}`}>{L[f]}</label>
        <p id={`set-${f}-hint`} className="admin-hint">
          {hint}
        </p>
      </div>
    </div>
  );

  const dateField = (f: 'openAt' | 'closeAt') => (
    <div className="admin-field">
      <label htmlFor={`set-${f}`}>{L[f]} (WIB)</label>
      {errorFor(f)}
      <div className="admin-inline">
        <input
          id={`set-${f}`}
          type="datetime-local"
          value={form[f]}
          onChange={(e) => set(f, e.target.value)}
          aria-invalid={errors[f] ? true : undefined}
          aria-describedby={described(f)}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => set(f, '')}
          aria-label={`Kosongkan ${L[f].toLowerCase()}`}
        >
          Kosongkan
        </button>
      </div>
    </div>
  );

  const numberField = (f: NumberField, hint: string) => (
    <div className="admin-field">
      <label htmlFor={`set-${f}`}>{L[f]}</label>
      <p id={`set-${f}-hint`} className="admin-hint">
        {hint}
      </p>
      {errorFor(f)}
      <input
        id={`set-${f}`}
        type="text"
        inputMode="numeric"
        value={form[f]}
        onChange={(e) => set(f, e.target.value)}
        aria-invalid={errors[f] ? true : undefined}
        aria-describedby={described(f, true)}
      />
    </div>
  );

  const errorCount = Object.keys(errors).length;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="card admin-form">
      <h2>Pengaturan survei</h2>
      {errorCount > 0 && (
        <div role="alert" className="error-summary">
          <p className="error-summary-title">Periksa {errorCount} isian yang belum valid:</p>
          <ul>
            {ORDER.filter((f) => errors[f]).map((f) => (
              <li key={f}>
                <a href={`#set-${f}`}>{L[f]}</a>: {errors[f]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className="admin-group">
        <legend>Status pengisian</legend>
        {toggle(
          'isOpen',
          'Sakelar utama. Bila dimatikan, survei tertutup walaupun ada jadwal. Bila dinyalakan, jadwal di bawah (jika diisi) membatasi kapan survei bisa diisi.',
        )}
        {dateField('openAt')}
        {dateField('closeAt')}
      </fieldset>

      <fieldset className="admin-group">
        <legend>Mode dan tampilan</legend>
        {toggle(
          'pilotEnabled',
          'Membuka tautan /pilot untuk uji coba. Data pilot tidak masuk dashboard dan ekspor resmi.',
        )}
        {toggle(
          'randomizeA8A10',
          'Mengacak urutan opsi A8–A10 per responden (opsi "Tidak ada …" dan "Lainnya" tetap di akhir).',
        )}
      </fieldset>

      <fieldset className="admin-group">
        <legend>Pelaporan</legend>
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
      </fieldset>

      <dl className="admin-meta">
        <dt>Versi instrumen</dt>
        <dd>{instrumentVersion} (terkunci selama survei berjalan)</dd>
        <dt>Terakhir diubah</dt>
        <dd>{updatedAt ?? '—'}</dd>
      </dl>

      <div className="admin-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Simpan pengaturan'}
        </button>
        <p role="status" className={status?.kind === 'fail' ? 'field-error' : 'admin-ok'}>
          {status && (
            <>
              <span aria-hidden="true">{status.kind === 'ok' ? '✓ ' : '⚠ '}</span>
              {status.text}
            </>
          )}
        </p>
      </div>
    </form>
  );
}
