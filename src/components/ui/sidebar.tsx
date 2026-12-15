'use client';

// Sidebar after shadcn/ui's pattern, trimmed to what the admin panel needs:
// - ≥ 1024 px: fixed column, collapsible to icons; state kept in localStorage.
// - < 1024 px: off-canvas drawer (Radix Dialog → focus trap, Esc, focus return).
import { PanelLeftIcon } from 'lucide-react';
import * as React from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'admin.sidebar';
const DESKTOP_QUERY = '(min-width: 1024px)';

interface SidebarState {
  collapsed: boolean;
  isDesktop: boolean;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  toggle: () => void;
}

const SidebarContext = React.createContext<SidebarState | null>(null);

export function useSidebar() {
  const ctx = React.useContext(SidebarContext);
  if (!ctx) throw new Error('useSidebar must be used inside SidebarProvider');
  return ctx;
}

function subscribeMedia(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

const EVENT = 'admin-sidebar-change';

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'collapsed';
  } catch {
    return false; // storage blocked: keep expanded
  }
}

function subscribeCollapsed(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  // Server render assumes desktop; the real value is read on hydration.
  const isDesktop = React.useSyncExternalStore(
    subscribeMedia,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
  // Kept in localStorage; the server render is expanded, the stored value applies on hydration.
  const collapsed = React.useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggle = React.useCallback(() => {
    if (!window.matchMedia(DESKTOP_QUERY).matches) {
      setMobileOpen((o) => !o);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, readCollapsed() ? 'expanded' : 'collapsed');
    } catch {
      /* storage blocked: the toggle has no effect */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const value = React.useMemo(
    () => ({ collapsed: isDesktop && collapsed, isDesktop, mobileOpen, setMobileOpen, toggle }),
    [collapsed, isDesktop, mobileOpen, toggle],
  );

  return (
    <SidebarContext.Provider value={value}>
      <TooltipProvider delayDuration={150}>
        <div
          data-sidebar-state={value.collapsed ? 'collapsed' : 'expanded'}
          className="group/sidebar flex min-h-dvh w-full"
        >
          {children}
        </div>
      </TooltipProvider>
    </SidebarContext.Provider>
  );
}

export function Sidebar({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  const { isDesktop, collapsed, mobileOpen, setMobileOpen } = useSidebar();
  if (!isDesktop) {
    return (
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          aria-describedby="sidebar-desc"
          onCloseAutoFocus={(e) => {
            // The topbar button is not a Radix trigger: return focus to it explicitly.
            e.preventDefault();
            document.querySelector<HTMLElement>('[data-sidebar="trigger"]')?.focus();
          }}
        >
          <SheetTitle className="sr-only">{label}</SheetTitle>
          <SheetDescription id="sidebar-desc" className="sr-only">
            Tekan Esc untuk menutup menu.
          </SheetDescription>
          <div data-sidebar="sidebar" className="flex h-full flex-col">
            {children}
          </div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <aside
      data-sidebar="sidebar"
      aria-label={label}
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[4.5rem]' : 'w-64',
        className,
      )}
    >
      {children}
    </aside>
  );
}

export function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-sidebar="header" className={cn('flex flex-col gap-2 p-3', className)} {...props} />
  );
}

export function SidebarContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-sidebar="content"
      className={cn('flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2', className)}
      {...props}
    />
  );
}

export function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-sidebar="footer"
      className={cn('flex flex-col gap-2 border-t border-sidebar-border p-3', className)}
      {...props}
    />
  );
}

export function SidebarGroup({ label, children }: { label: string; children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  const id = React.useId();
  return (
    <div
      data-sidebar="group"
      className="flex flex-col gap-1 py-1"
      role="group"
      aria-labelledby={id}
    >
      <p
        id={id}
        className={cn(
          'px-3 pt-2 pb-1 text-xs font-bold tracking-wide text-muted-foreground uppercase',
          collapsed && 'sr-only',
        )}
      >
        {label}
      </p>
      <ul className="flex flex-col gap-1">{children}</ul>
    </div>
  );
}

/**
 * One menu link. Active: tint background + 3 px primary bar on the left + bold text +
 * aria-current="page" (not colour alone). Collapsed: icon only, name in a tooltip and in
 * the accessible name.
 */
export function SidebarMenuLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
  LinkComponent,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  active: boolean;
  onNavigate?: () => void;
  LinkComponent: React.ComponentType<React.ComponentProps<'a'> & { href: string }>;
}) {
  const { collapsed } = useSidebar();
  const link = (
    <LinkComponent
      href={href}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      data-sidebar="menu-button"
      className={cn(
        'relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        'aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-bold aria-[current=page]:text-sidebar-accent-foreground',
        'before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-r-full before:bg-transparent aria-[current=page]:before:bg-primary',
        collapsed && 'justify-center px-0',
      )}
    >
      <Icon className="size-5 shrink-0 text-icon" aria-hidden />
      <span className={cn('truncate', collapsed && 'sr-only')}>{label}</span>
    </LinkComponent>
  );
  return (
    <li>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
      ) : (
        link
      )}
    </li>
  );
}

export function SidebarTrigger({ className }: { className?: string }) {
  const { toggle, collapsed, isDesktop, mobileOpen } = useSidebar();
  const label = isDesktop ? (collapsed ? 'Bentangkan menu' : 'Ciutkan menu') : 'Buka menu';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-expanded={isDesktop ? !collapsed : mobileOpen}
      data-sidebar="trigger"
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-md text-foreground hover:bg-accent hover:text-accent-foreground',
        className,
      )}
    >
      <PanelLeftIcon className="size-5" aria-hidden="true" />
    </button>
  );
}
