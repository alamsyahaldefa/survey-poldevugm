// Step 0 — Bagian I: introduction, consent, closing sentence (R-01, R-02a). Text from V4.
import { content } from '@/lib/instrument';
import { ChoiceGroup } from '../ChoiceGroup';

const consentOptions = content.consentOptions.map((label, i) => ({ code: i + 1, label }));

interface Props {
  consent: number | null;
  error?: string;
  onConsent: (code: number) => void;
}

export function IntroStep({ consent, error, onConsent }: Props) {
  return (
    <>
      {content.intro.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <div className="mt-8 rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-6">
        <h3 className="m-0 mb-4 text-xl font-bold text-brand-dark">{content.consentHeading}</h3>
        <ChoiceGroup
          type="radio"
          name="consent"
          legend={content.consent}
          options={consentOptions}
          value={consent ?? undefined}
          onChange={onConsent}
          error={error}
        />
        <p className="mt-5 mb-0 text-muted">{content.consentAfter}</p>
      </div>
    </>
  );
}
