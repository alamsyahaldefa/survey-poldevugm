// Inline error next to an item (R-04). Icon + text, never colour alone. The live region
// stays mounted so errors raised while clicking (e.g. a 4th choice) are announced.
import { fieldError } from './ui';

export function ErrorText({
  id,
  message,
  className = '',
}: {
  id?: string;
  message?: string;
  className?: string;
}) {
  return (
    <div aria-live="polite">
      {message && (
        <p id={id} className={`${fieldError} ${className}`}>
          <span aria-hidden="true">⚠</span>
          <span>{message}</span>
        </p>
      )}
    </div>
  );
}
