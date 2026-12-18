// Instrument version picker options. No imports, so admin client components can use it
// without pulling questionnaire JSON into their bundle. Order = default first.
export const VERSION_OPTIONS = [
  { value: 'V5', label: 'V5 (skala 1–10)' },
  { value: 'V4', label: 'V4 (arsip, 100 poin)' },
] as const;
