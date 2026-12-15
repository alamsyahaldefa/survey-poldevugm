import { Inbox, type LucideIcon } from 'lucide-react';

export function EmptyState({
  title = 'Belum ada respons',
  children,
  icon: Icon = Inbox,
}: {
  title?: string;
  children?: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-background px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent">
        <Icon className="size-6 text-primary" aria-hidden="true" />
      </span>
      <p className="font-bold text-foreground">{title}</p>
      {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
