'use client';

// "Tampilkan sebagai tabel": the same numbers as the chart, behind a disclosure button.
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

export function TableToggle({
  children,
  label = 'Tampilkan sebagai tabel',
  defaultOpen = false,
}: {
  children: React.ReactNode;
  label?: string;
  defaultOpen?: boolean;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className="group/tt flex flex-col gap-2">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-2 text-primary">
          <ChevronDown
            className="transition-transform group-data-[state=open]/tt:rotate-180"
            aria-hidden="true"
          />
          {label}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
