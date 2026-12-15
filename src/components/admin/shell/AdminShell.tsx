'use client';

// Admin frame: sidebar (all navigation), thin topbar (toggle + title/breadcrumb), content.
import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { LogoutButton } from '@/components/admin/LogoutButton';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenuLink,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { currentItem, isActive, NAV_GROUPS } from './nav';

interface Props {
  /** Server-rendered <BrandLogo /> (keeps the UI strings module out of client chunks). */
  logo: React.ReactNode;
  email: string;
  csrf: string;
  surveyOpen: boolean;
  pilotEnabled: boolean;
  children: React.ReactNode;
}

export function AdminShell(props: Props) {
  return (
    <SidebarProvider>
      <AppSidebar {...props} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main
          id="konten"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 p-4 outline-none sm:p-6 lg:p-8"
        >
          {props.children}
        </main>
      </div>
      <Toaster />
    </SidebarProvider>
  );
}

function AppSidebar({ logo, email, csrf, surveyOpen, pilotEnabled }: Props) {
  const path = usePathname();
  const { collapsed, isDesktop, setMobileOpen } = useSidebar();

  // Drawer closes after a menu choice (route change).
  useEffect(() => {
    setMobileOpen(false);
  }, [path, setMobileOpen]);

  return (
    <Sidebar label="Menu admin">
      <SidebarHeader className={cn('border-b border-sidebar-border', collapsed && 'items-center')}>
        <Link
          href="/admin"
          className={cn(
            'flex min-h-11 flex-col gap-1 rounded-md',
            collapsed && 'w-11 overflow-hidden',
          )}
          aria-label={collapsed ? 'Panel Admin, ke Pemantauan' : undefined}
        >
          <span className={cn('block', collapsed && 'w-[154px] -translate-x-0.5')}>{logo}</span>
          {!collapsed && (
            <span className="text-sm font-bold tracking-wide text-primary">Panel Admin</span>
          )}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Menu admin" className="flex flex-col gap-1">
          {NAV_GROUPS.map((g) => (
            <SidebarGroup key={g.label} label={g.label}>
              {g.items.map((i) => (
                <SidebarMenuLink
                  key={i.href}
                  href={i.href}
                  label={i.label}
                  icon={i.icon}
                  active={isActive(i.href, path)}
                  onNavigate={isDesktop ? undefined : () => setMobileOpen(false)}
                  LinkComponent={Link}
                />
              ))}
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className={cn(collapsed && 'items-center')}>
        <div
          className={cn('flex flex-wrap gap-1.5', collapsed && 'flex-col items-center')}
          aria-label="Status survei"
          role="group"
        >
          <Badge
            variant={surveyOpen ? 'success' : 'outline'}
            title={surveyOpen ? 'Survei resmi dibuka' : 'Survei resmi ditutup'}
          >
            <span aria-hidden="true">{surveyOpen ? '●' : '○'}</span>
            {collapsed ? (
              <span className="sr-only">{surveyOpen ? 'Dibuka' : 'Ditutup'}</span>
            ) : surveyOpen ? (
              'Dibuka'
            ) : (
              'Ditutup'
            )}
          </Badge>
          {pilotEnabled && (
            <Badge variant="secondary" title="Tautan pilot aktif">
              <span aria-hidden="true">◆</span>
              {collapsed ? <span className="sr-only">Pilot aktif</span> : 'Pilot aktif'}
            </Badge>
          )}
        </div>
        {!collapsed && (
          <p className="truncate text-sm text-muted-foreground" title={email}>
            {email}
          </p>
        )}
        <LogoutButton csrf={csrf} iconOnly={collapsed} icon={<LogOut aria-hidden="true" />} />
      </SidebarFooter>
    </Sidebar>
  );
}

function Topbar() {
  const path = usePathname();
  const item = currentItem(path);
  const title = item?.label ?? 'Panel admin';
  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-card/95 px-2 backdrop-blur sm:px-4">
      <SidebarTrigger />
      <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem className="hidden sm:inline-flex">
            <Link
              href="/admin"
              className="inline-flex min-h-11 items-center hover:text-foreground hover:underline"
            >
              Panel admin
            </Link>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:inline-flex" />
          <BreadcrumbItem>
            <BreadcrumbPage>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </header>
  );
}
