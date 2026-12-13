'use client';
// Admin tabs with the current page marked (aria-current + underline, not colour only).
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/admin', label: 'Pemantauan' },
  { href: '/admin/results', label: 'Hasil' },
  { href: '/admin/responses', label: 'Respons' },
  { href: '/admin/export', label: 'Ekspor' },
  { href: '/admin/settings', label: 'Pengaturan' },
];

export function AdminNav({ label }: { label: string }) {
  const path = usePathname();
  return (
    <nav className="admin-tabs" aria-label={label}>
      <ul>
        {ITEMS.map((i) => {
          const active = i.href === '/admin' ? path === '/admin' : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={active ? 'page' : undefined}>
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
