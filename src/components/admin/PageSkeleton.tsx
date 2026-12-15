import { Skeleton } from '@/components/ui/skeleton';

/** Loading placeholder for a panel page (route loading.tsx and Suspense fallbacks). */
export function PageSkeleton({ kpis = 4, blocks = 2 }: { kpis?: number; blocks?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only" role="status">
        Memuat…
      </span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      {kpis > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: kpis }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}
      {Array.from({ length: blocks }, (_, i) => (
        <Skeleton key={i} className="h-64" />
      ))}
    </div>
  );
}
