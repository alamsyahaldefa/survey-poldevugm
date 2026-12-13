import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';
import { LogoutButton } from '@/components/admin/LogoutButton';
import { SiteHeader } from '@/components/site/SiteHeader';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { t } from '@/lib/instrument/ui';

export const metadata: Metadata = {
  title: 'Panel admin — Survei Budaya Organisasi',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader area={t.admin.area} links={false}>
        <Suspense fallback={null}>
          <AdminWho />
        </Suspense>
      </SiteHeader>
      <Suspense fallback={null}>
        <AdminBar />
      </Suspense>
      <main id="konten" className="admin" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}

async function AdminWho() {
  await connection();
  const admin = await currentAdmin();
  if (!admin) return null;
  return (
    <div className="admin-who">
      <span className="admin-email">{admin.email}</span>
      <LogoutButton csrf={csrfToken(admin)} />
    </div>
  );
}

async function AdminBar() {
  await connection();
  const admin = await currentAdmin();
  if (!admin) return null;
  return (
    <div className="admin-bar">
      <AdminNav label={t.admin.navLabel} />
    </div>
  );
}
