// "Kembali" (secondary) and "Lanjutkan" (primary) below the card (R-03).
import { t } from '@/lib/instrument/ui';
import { btnPrimary, btnSecondary } from './ui';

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
    <nav className="step-nav mt-5 flex gap-3">
      {onBack ? (
        <button
          type="button"
          className={`${btnSecondary} flex-1 sm:flex-none sm:min-w-36`}
          onClick={onBack}
          disabled={busy}
        >
          {t.nav.back}
        </button>
      ) : (
        <span className="hidden" />
      )}
      <button
        type="button"
        className={`${btnPrimary} ml-auto flex-1 sm:flex-none sm:min-w-44`}
        onClick={onNext}
        disabled={busy || nextDisabled}
        aria-busy={busy || undefined}
      >
        {nextLabel}
      </button>
    </nav>
  );
}
