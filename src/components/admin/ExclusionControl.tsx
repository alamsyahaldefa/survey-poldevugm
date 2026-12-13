'use client';

// Exclude / include again one response (R-24). A reason is required for both; the same Zod
// schema runs here and on the server. Nothing is deleted.
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { exclusionMessage, exclusionSchema, REASON_MAX } from '@/lib/validation/exclusion';

export function ExclusionControl({
  id,
  shortId,
  excluded,
  csrf,
}: {
  id: string;
  shortId: string;
  excluded: boolean;
  csrf: string;
}) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const action = excluded ? 'Batalkan pengecualian' : 'Kecualikan';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { excluded: !excluded, reason };
    const check = exclusionSchema.safeParse(payload);
    if (!check.success) {
      setError(exclusionMessage(check.error.issues[0]?.message));
      fieldRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/responses/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setOpen(false);
        setReason('');
        router.refresh();
        return;
      }
      setError(
        res.status === 422
          ? exclusionMessage(
              ((await res.json()) as { issues?: { message: string }[] }).issues?.[0]?.message,
            )
          : 'Gagal menyimpan. Muat ulang halaman lalu coba lagi.',
      );
      fieldRef.current?.focus();
    } catch {
      setError('Tidak dapat terhubung ke server. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => fieldRef.current?.focus());
        }}
        aria-label={`${action} respons ${shortId}`}
      >
        {action}
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="admin-exclusion">
      <label htmlFor={`${uid}-reason`}>
        Alasan {excluded ? 'membatalkan pengecualian' : 'pengecualian'} ({shortId})
      </label>
      {error && (
        <p id={`${uid}-err`} role="alert" className="field-error">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
      <textarea
        id={`${uid}-reason`}
        ref={fieldRef}
        value={reason}
        maxLength={REASON_MAX}
        rows={2}
        onChange={(e) => setReason(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${uid}-err` : undefined}
        required
      />
      <div className="admin-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Menyimpan…' : action}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setOpen(false);
            setError(null);
            setReason('');
          }}
        >
          Batal
        </button>
      </div>
    </form>
  );
}
