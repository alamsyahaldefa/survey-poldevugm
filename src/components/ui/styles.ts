// Shared Tailwind class sets (one source for buttons/containers across portal, survey, admin).
export const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
export const reading = 'mx-auto w-full max-w-3xl px-4 sm:px-6';

const btnBase =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-6 py-3 font-bold no-underline transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2';
export const btnPrimary = `${btnBase} bg-brand text-white hover:bg-brand-dark focus-visible:outline-brand`;
export const btnSecondary = `${btnBase} border-2 border-brand-light bg-white text-brand-dark hover:bg-brand-tint focus-visible:outline-brand`;
