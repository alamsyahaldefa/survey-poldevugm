import { connection } from 'next/server';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { AdminShell } from '@/components/admin/shell/AdminShell';
import { ShellSkeleton } from '@/components/admin/shell/ShellSkeleton';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

export default function PanelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Panel>{children}</Panel>
    </Suspense>
  );
}

async function Panel({ children }: { children: React.ReactNode }) {
  await connection();
  const admin = await currentAdmin();
  // Signed out: each page redirects to /admin/login itself.
  if (!admin) return <>{children}</>;
  const settings = await getSettings();
  const status = surveyStatus(settings, 'OFFICIAL', new Date());
  return (
    <AdminShell
      logo={<BrandLogo priority />}
      email={admin.email}
      csrf={csrfToken(admin)}
      surveyOpen={status === 'open'}
      pilotEnabled={settings.pilotEnabled}
    >
      {children}
    </AdminShell>
  );
}
