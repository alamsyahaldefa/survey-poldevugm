'use client';
// Admin tabs with the current page marked (aria-current + underline, not colour only).
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/admin', label: 'Pemantauan' },
  { href: '/admin/results', label: 'Hasil' },
  { href: '/admin/responses', label: 'Respons' },
  { href: '/admin/pilot', label: 'Pilot' },
  { href: '/admin/export', label: 'Ekspor' },
  { href: '/admin/settings', label: 'Pengaturan' },
];

export function AdminNav({ label }: { label: string }) {
  const path = usePathname();
  return (
    <nav className="admin-tabs -mx-1 overflow-x-auto" aria-label={label}>
      <ul className="m-0 flex list-none gap-1 p-0">
        {ITEMS.map((i) => {
          const active = i.href === '/admin' ? path === '/admin' : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? 'page' : undefined}
                className="relative inline-flex min-h-12 items-center px-3 font-bold whitespace-nowrap text-muted no-underline hover:text-brand-dark aria-[current=page]:text-brand-dark after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-transparent aria-[current=page]:after:bg-brand"
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
