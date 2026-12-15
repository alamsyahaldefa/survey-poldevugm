'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const noop = () => () => {};

/** Only same-site admin paths are accepted as a post-login target (no open redirect). */
export function safeNext(next: string | null): string {
  return next && /^\/admin(\/[\w\-/]*)?$/.test(next) ? next : '/admin';
}

function clearPassword(form: HTMLFormElement) {
  const field = form.elements.namedItem('password');
  if (field instanceof HTMLInputElement) field.value = '';
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Submit stays disabled until hydrated: a native submit would put the password in the URL.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    if (!email || !password) {
      setError('Isi email dan kata sandi.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        // Next keeps the previous route mounted (hidden) after navigation: never leave the
        // password in the DOM.
        formEl.reset();
        router.replace(safeNext(params.get('next')));
        router.refresh();
        return;
      }
      if (res.status === 429) {
        clearPassword(formEl);
        const body = (await res.json().catch(() => ({}))) as { retryAfterSec?: number };
        const min = Math.max(1, Math.ceil((body.retryAfterSec ?? 900) / 60));
        setError(`Terlalu banyak percobaan masuk. Coba lagi dalam ${min} menit.`);
      } else if (res.status === 401) {
        clearPassword(formEl);
        setError('Email atau kata sandi salah.');
      } else {
        setError('Gagal masuk. Silakan coba lagi.');
      }
    } catch {
      setError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-4"
      data-ready={hydrated ? '' : undefined}
    >
      {error && (
        <p
          role="alert"
          className="rounded-md border-l-4 border-destructive bg-card px-3 py-2 text-sm font-bold text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Kata sandi</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <Button type="submit" size="lg" disabled={busy || !hydrated} className="mt-2 w-full">
        {busy ? 'Memeriksa…' : 'Masuk'}
      </Button>
    </form>
  );
}
