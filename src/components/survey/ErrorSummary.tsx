// Error list above the form (R-04): role="alert", each entry links to its item.
import { t } from '@/lib/instrument/ui';
import { fieldId } from './ChoiceGroup';

export interface ErrorEntry {
  key: string;
  label: string;
  message: string;
}

export function ErrorSummary({ entries }: { entries: readonly ErrorEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div
      className="error-summary mb-6 rounded-xl border-2 border-error bg-[#fdf3f2] px-4 py-3"
      role="alert"
    >
      <p className="error-summary-title m-0 mb-1 flex items-center gap-2 font-bold text-error">
        <span aria-hidden="true">⚠</span>
        {t.errors.summaryTitle}
      </p>
      <ul className="m-0 pl-5">
        {entries.map((e) => (
          <li key={e.key}>
            <a
              href={`#${fieldId(e.key)}`}
              className="inline-block min-h-11 py-2.5 text-error underline underline-offset-4"
            >
              {e.label}: {e.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
