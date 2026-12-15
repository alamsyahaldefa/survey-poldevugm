import {
  BarChart3,
  Download,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Survei',
    items: [
      { href: '/admin', label: 'Pemantauan', icon: LayoutDashboard },
      { href: '/admin/results', label: 'Hasil', icon: BarChart3 },
      { href: '/admin/responses', label: 'Respons', icon: ListChecks },
      { href: '/admin/pilot', label: 'Pilot', icon: FlaskConical },
    ],
  },
  {
    label: 'Data & sistem',
    items: [
      { href: '/admin/export', label: 'Ekspor', icon: Download },
      { href: '/admin/settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

export function isActive(href: string, path: string) {
  return href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`);
}

export function currentItem(path: string): NavItem | undefined {
  return NAV_GROUPS.flatMap((g) => g.items).find((i) => isActive(i.href, path));
}
