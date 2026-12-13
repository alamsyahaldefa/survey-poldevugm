'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';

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
      className="admin-form"
      data-ready={hydrated ? '' : undefined}
    >
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <div className="admin-field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="admin-field">
        <label htmlFor="password">Kata sandi</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <button type="submit" disabled={busy || !hydrated}>
        {busy ? 'Memeriksaâ€¦' : 'Masuk'}
      </button>
    </form>
  );
}
