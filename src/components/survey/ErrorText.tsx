// Inline error next to an item (R-04). Icon + text, never colour alone. The live region
// stays mounted so errors raised while clicking (e.g. a 4th choice) are announced.
export function ErrorText({ id, message }: { id?: string; message?: string }) {
  return (
    <div aria-live="polite">
      {message && (
        <p id={id} className="field-error">
          <span aria-hidden="true">⚠ </span>
          {message}
        </p>
      )}
    </div>
  );
}
