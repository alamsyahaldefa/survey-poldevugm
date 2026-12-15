import type { Metadata } from 'next';
import './admin.css';

export const metadata: Metadata = {
  title: 'Panel admin — Survei Budaya Organisasi',
  robots: { index: false, follow: false },
};

// .admin-shell scopes the admin theme (admin-theme.css); login and panel both sit inside it.
export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="admin-shell flex min-h-dvh flex-1 flex-col">{children}</div>;
}
