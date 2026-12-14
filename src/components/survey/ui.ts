// Tailwind class sets for the respondent flow, shared by every step. Hook class names
// (item, matrix-row, ocai-*, review-*) stay on the elements for tests; they carry no styles.

/** Question block (fieldset). Invalid: red bar on the left, text says why (ErrorText). */
export const item =
  'item m-0 min-w-0 border-0 border-b border-line p-0 pb-7 mb-7 last:mb-0 last:border-b-0 last:pb-0 data-invalid:border-l-4 data-invalid:border-l-error data-invalid:pl-4';
export const legend = 'item-legend block w-full p-0 mb-2 text-lg leading-snug font-bold text-ink';
export const desc = 'item-desc m-0 mb-3 text-muted [&_p]:m-0 [&_p]:mb-1.5';

/** Full-width answer tile; the native input stays visible (no custom-drawn controls). */
export const choice =
  'choice flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 transition-colors duration-150 hover:border-brand-light hover:bg-surface has-checked:border-brand has-checked:bg-brand-tint has-checked:font-bold has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand';
export const choiceInput = 'mt-0.5 size-5 shrink-0 accent-brand';

export const fieldError = 'field-error m-0 mb-2 flex items-start gap-1.5 font-bold text-error';

export const textInput =
  'w-full rounded-lg border border-brand-light bg-white px-3 py-2.5 text-ink font-sans text-base aria-invalid:border-2 aria-invalid:border-error';

export const notice =
  'notice my-4 rounded-r-lg border-l-4 border-brand bg-brand-tint px-4 py-3 text-ink';

/** Secondary text-style action ("Lihat petunjuk", "ubah", "Berhenti …"). */
export const linkButton =
  'link-button inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 font-bold text-brand underline underline-offset-4 font-sans text-base hover:text-brand-dark';

const btn =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 py-3 font-bold font-sans text-base transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60';
export const btnPrimary = `${btn} border-0 bg-brand text-white enabled:hover:bg-brand-dark`;
export const btnSecondary = `secondary ${btn} border-2 border-brand-light bg-white text-brand-dark enabled:hover:bg-brand-tint`;

/** White panel used for the form, status pages and dialogs. */
export const panel =
  'card m-0 rounded-2xl border-0 bg-white p-5 shadow-[0_1px_2px_rgba(26,36,51,.06),0_12px_32px_-16px_rgba(31,53,112,.25)] ring-1 ring-line sm:p-9';
export const panelTitle =
  'm-0 mb-5 text-2xl leading-tight font-bold text-brand-dark outline-none sm:text-[1.75rem]';

/** Body of a step: running text, sub-headings and question blocks. */
export const stepBody =
  'text-ink [&>p]:mt-0 [&>p]:mb-5 [&>p]:max-w-[68ch] [&>h3]:mt-8 [&>h3]:mb-3 [&>h3]:text-xl [&>h3]:font-bold [&>h3]:text-brand-dark';
