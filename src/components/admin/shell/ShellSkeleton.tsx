import { Skeleton } from '@/components/ui/skeleton';

/** Placeholder while the session and settings load (keeps layout from jumping). */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh w-full" aria-busy="true">
      <div className="hidden w-64 shrink-0 flex-col gap-3 border-r border-border bg-card p-3 lg:flex">
        <Skeleton className="h-10 w-40" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b border-border bg-card" />
        <div className="mx-auto grid w-full max-w-[1280px] gap-6 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-8 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      </div>
    </div>
  );
}
