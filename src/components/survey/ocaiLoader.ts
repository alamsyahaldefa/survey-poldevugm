'use client';
// Lazy Bagian IV chunk (PRD §8). A failed download is not cached, so "Coba lagi" or the
// next attempt really refetches. Answers live in the reducer and are unaffected.
import { useCallback, useState, type ComponentType } from 'react';
import type { OcaiSectionProps } from './steps/OcaiSection';

type Section = ComponentType<OcaiSectionProps>;
export type OcaiStatus = 'idle' | 'loading' | 'ready' | 'error';

let pending: Promise<Section> | null = null;

function load(): Promise<Section> {
  pending ??= import('./steps/OcaiSection').then(
    (m) => m.default,
    (err: unknown) => {
      pending = null; // allow a real retry
      throw err;
    },
  );
  return pending;
}

/**
 * `ensure()` is called from step-change handlers whenever the target step is in Bagian III
 * or IV: it starts the download, or retries after a failure. `retry` is the "Coba lagi" button.
 */
export function useOcaiSection() {
  const [state, setState] = useState<{ status: OcaiStatus; Section?: Section }>({
    status: 'idle',
  });

  const ensure = useCallback(() => {
    if (state.status === 'ready' || state.status === 'loading') return;
    setState({ status: 'loading' });
    load().then(
      (Section) => setState({ status: 'ready', Section }),
      () => setState({ status: 'error' }),
    );
  }, [state.status]);

  return { ...state, ensure, retry: ensure };
}
