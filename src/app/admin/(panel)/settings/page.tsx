import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/admin/PageHeader';
import { PageSkeleton } from '@/components/admin/PageSkeleton';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { getAdminSettings } from '@/lib/settings';
import { dateToWib, formatWib } from '@/lib/time/wib';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Pengaturan — Panel admin' };

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton kpis={0} blocks={3} />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await connection();
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login?next=/admin/settings');
  const s = await getAdminSettings();
  return (
    <>
      <PageHeader
        title="Pengaturan survei"
        description="Status pengisian, jadwal, pilot, dan ambang pelaporan."
      />
      <SettingsForm
        csrf={csrfToken(admin)}
        initial={{
          isOpen: s.isOpen,
          openAt: dateToWib(s.openAt),
          closeAt: dateToWib(s.closeAt),
          pilotEnabled: s.pilotEnabled,
          randomizeA8A10: s.randomizeA8A10,
          smallCellThreshold: s.smallCellThreshold,
          speedFlagSeconds: s.speedFlagSeconds,
          totalPopulation: s.totalPopulation,
        }}
        instrumentVersion={s.instrumentVersion}
        updatedAt={s.updatedAt ? formatWib(s.updatedAt) : null}
      />
    </>
  );
}
