'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function LogoutButton({
  csrf,
  icon,
  iconOnly = false,
}: {
  csrf: string;
  icon?: React.ReactNode;
  iconOnly?: boolean;
}) {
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
    <Button
      type="button"
      variant="outline"
      size={iconOnly ? 'icon' : 'default'}
      onClick={logout}
      disabled={busy}
      aria-label={iconOnly ? 'Keluar' : undefined}
      title={iconOnly ? 'Keluar' : undefined}
      className={iconOnly ? undefined : 'w-full'}
    >
      {icon}
      {!iconOnly && 'Keluar'}
    </Button>
  );
}
