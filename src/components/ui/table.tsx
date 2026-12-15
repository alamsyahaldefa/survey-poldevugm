import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Scrollable, keyboard-reachable table wrapper (region + tabIndex so overflow can be scrolled
 * without a mouse). Give it an accessible name via aria-label or aria-labelledby.
 */
export function Table({
  className,
  wrapperClassName,
  region,
  ...props
}: React.ComponentProps<'table'> & {
  wrapperClassName?: string;
  region?: { 'aria-label'?: string; 'aria-labelledby'?: string };
}) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        'relative w-full overflow-auto rounded-lg border border-border',
        wrapperClassName,
      )}
      {...(region ? { role: 'region', tabIndex: 0, ...region } : {})}
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('bg-accent [&_tr]:border-b [&_tr]:border-border', className)}
      {...props}
    />
  );
}

export function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot="table-body"
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn('border-b border-border transition-colors hover:bg-[#f8f9fc]', className)}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-11 px-3 text-left align-middle text-xs font-bold tracking-wide whitespace-nowrap text-accent-foreground uppercase',
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td data-slot="table-cell" className={cn('px-3 py-2.5 align-middle', className)} {...props} />
  );
}

export function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('caption-top px-1 pb-2 text-left text-sm font-bold text-foreground', className)}
      {...props}
    />
  );
}
