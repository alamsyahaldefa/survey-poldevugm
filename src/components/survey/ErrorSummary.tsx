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
    <div className="error-summary" role="alert">
      <p className="error-summary-title">{t.errors.summaryTitle}</p>
      <ul>
        {entries.map((e) => (
          <li key={e.key}>
            <a href={`#${fieldId(e.key)}`}>
              {e.label}: {e.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
