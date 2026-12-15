'use client';

import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

/** Card with a header button that shows/hides the filter form. Open by default. */
export function FilterPanel({
  summary,
  children,
  defaultOpen = true,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} asChild>
      <Card className="group/fp gap-0 py-0">
        <CollapsibleTrigger className="flex min-h-14 w-full items-center gap-3 rounded-xl px-5 text-left hover:bg-background">
          <SlidersHorizontal className="size-5 text-icon" aria-hidden="true" />
          <span className="font-bold">Filter</span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{summary}</span>
          <ChevronDown
            className="size-5 text-icon transition-transform group-data-[state=open]/fp:rotate-180"
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        <CollapsibleContent className="border-t border-border px-5 py-5">
          {children}
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
