import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { LogoutButton } from '@/components/admin/LogoutButton';
import { csrfToken, currentAdmin } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Panel admin — Survei Budaya Organisasi',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="site-header">
        <div>
          <BrandLogo />
          <p className="site-subtitle admin-subtitle">Panel admin — Survei Budaya Organisasi</p>
        </div>
      </header>
      <main className="admin">
        <Suspense fallback={null}>
          <AdminBar />
        </Suspense>
        {children}
      </main>
    </>
  );
}

async function AdminBar() {
  await connection();
  const admin = await currentAdmin();
  if (!admin) return null;
  return (
    <nav className="admin-bar" aria-label="Menu admin">
      <ul>
        <li>
          <Link href="/admin">Pemantauan</Link>
        </li>
        <li>
          <Link href="/admin/results">Hasil</Link>
        </li>
        <li>
          <Link href="/admin/responses">Respons</Link>
        </li>
        <li>
          <Link href="/admin/export">Ekspor</Link>
        </li>
        <li>
          <Link href="/admin/settings">Pengaturan</Link>
        </li>
      </ul>
      <div className="admin-who">
        <span>{admin.email}</span>
        <LogoutButton csrf={csrfToken(admin)} />
      </div>
    </nav>
  );
}
