'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LogoutButton({ csrf }: { csrf: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/admin/logout', { method: 'POST', headers: { 'x-csrf-token': csrf } });
    } finally {
      router.replace('/admin/login');
      router.refresh(); // drop cached admin RSC payloads
    }
  }
  return (
    <button type="button" className="secondary" onClick={logout} disabled={busy}>
      Keluar
    </button>
  );
}
