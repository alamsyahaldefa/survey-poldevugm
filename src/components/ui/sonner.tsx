'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';

// Toasts (aria-live region built in). Colours from the admin tokens.
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      style={
        {
          '--normal-bg': 'var(--card)',
          '--normal-text': 'var(--foreground)',
          '--normal-border': 'var(--border)',
          '--success-bg': 'var(--card)',
          '--success-text': 'var(--success)',
          '--success-border': 'var(--success)',
          '--error-bg': 'var(--card)',
          '--error-text': 'var(--destructive)',
          '--error-border': 'var(--destructive)',
        } as React.CSSProperties
      }
      toastOptions={{ classNames: { toast: 'font-[inherit] text-sm' } }}
      {...props}
    />
  );
}
