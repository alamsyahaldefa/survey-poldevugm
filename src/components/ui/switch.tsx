'use client';

import { Switch as SwitchPrimitive } from 'radix-ui';
import * as React from 'react';
import { cn } from '@/lib/utils';

// 44 px tall hit area around a 24 px track; the thumb shows ✓ when on (state not by colour alone).
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'group relative inline-flex h-11 w-14 shrink-0 items-center rounded-full before:absolute before:inset-x-0 before:top-2.5 before:h-6 before:rounded-full before:border-2 before:border-input before:bg-card data-[state=checked]:before:border-primary data-[state=checked]:before:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="relative z-10 ml-1 flex size-4 items-center justify-center rounded-full bg-[#576ead] text-[10px] leading-none font-bold text-white transition-transform group-data-[state=checked]:translate-x-8 group-data-[state=checked]:bg-white group-data-[state=checked]:text-primary group-data-[state=checked]:after:content-['✓']" />
    </SwitchPrimitive.Root>
  );
}
