// "Kembali" (secondary) and "Lanjutkan" (primary) below the card (R-03).
import { t } from '@/lib/instrument/ui';

interface Props {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
  /** Disables only "Lanjutkan" (e.g. Bagian IV not loaded yet); "Kembali" stays usable. */
  nextDisabled?: boolean;
}

export function StepNav({
  onBack,
  onNext,
  nextLabel = t.nav.next,
  busy = false,
  nextDisabled = false,
}: Props) {
  return (
    <nav className="step-nav">
      {onBack ? (
        <button type="button" className="secondary" onClick={onBack} disabled={busy}>
          {t.nav.back}
        </button>
      ) : (
        <span />
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={busy || nextDisabled}
        aria-busy={busy || undefined}
      >
        {nextLabel}
      </button>
    </nav>
  );
}
