import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';
import { LogoutButton } from '@/components/admin/LogoutButton';
import { SiteHeader } from '@/components/site/SiteHeader';
import { csrfToken, currentAdmin } from '@/lib/auth/session';
import { t } from '@/lib/instrument/ui';

const wide = 'mx-auto w-full max-w-7xl px-4 sm:px-6';

export const metadata: Metadata = {
  title: 'Panel admin — Survei Budaya Organisasi',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SiteHeader area={t.admin.area} wide>
        <Suspense fallback={null}>
          <AdminWho />
        </Suspense>
      </SiteHeader>
      <Suspense fallback={null}>
        <AdminBar />
      </Suspense>
      <main
        id="konten"
        className={`admin ${wide} flex-1 pt-6 pb-4 outline-none sm:pt-8`}
        tabIndex={-1}
      >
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
    <div className="admin-bar border-b border-line bg-white">
      <div className={wide}>
        <AdminNav label={t.admin.navLabel} />
      </div>
    </div>
  );
}
