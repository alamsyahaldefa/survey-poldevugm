'use client';

// Exclude / include again one response (R-24) in a dialog. A reason is required for both; the
// same Zod schema runs here and on the server. Nothing is deleted.
import { Ban, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  exclusionMessage,
  exclusionSchema,
  REASON_MAX,
  REASON_MIN,
} from '@/lib/validation/exclusion';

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

  function reset(next: boolean) {
    setOpen(next);
    if (!next) {
      setError(null);
      setReason('');
    }
  }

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
        reset(false);
        toast.success(
          excluded
            ? `Pengecualian respons ${shortId} dibatalkan.`
            : `Respons ${shortId} dikecualikan.`,
        );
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

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={`${action} respons ${shortId}`}
          className={excluded ? undefined : 'text-destructive'}
        >
          {excluded ? <RotateCcw aria-hidden="true" /> : <Ban aria-hidden="true" />}
          {action}
        </Button>
      </DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          fieldRef.current?.focus();
        }}
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {action} respons {shortId}
            </DialogTitle>
            <DialogDescription>
              {excluded
                ? 'Respons akan dihitung lagi di hasil agregat. Alasan dicatat di log audit.'
                : 'Respons tidak dihapus; hanya tidak dihitung di hasil agregat dan ditandai di ekspor.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${uid}-reason`}>
              Alasan {excluded ? 'membatalkan pengecualian' : 'pengecualian'} ({shortId})
            </Label>
            {error && (
              <p id={`${uid}-err`} role="alert" className="text-sm font-bold text-destructive">
                <span aria-hidden="true">⚠ </span>
                {error}
              </p>
            )}
            <Textarea
              id={`${uid}-reason`}
              ref={fieldRef}
              value={reason}
              maxLength={REASON_MAX}
              rows={3}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${uid}-err` : `${uid}-hint`}
              required
            />
            <p id={`${uid}-hint`} className="text-xs text-muted-foreground">
              Wajib, {REASON_MIN}–{REASON_MAX} karakter.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Batal
              </Button>
            </DialogClose>
            <Button type="submit" variant={excluded ? 'default' : 'destructive'} disabled={busy}>
              {busy ? 'Menyimpan…' : action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
