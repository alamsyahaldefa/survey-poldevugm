// Pilot only (R-16): "Review pengalaman pengisian" FV1–FV3 + optional note, before the
// summary, sent in the same POST. Text from kuesioner_v4.json (pilot, from Simulasi V3).
import { content, fvItems } from '@/lib/instrument';
import type { Answers } from '@/lib/survey/machine';
import { FV_NOTE_MAX_LENGTH } from '@/lib/validation';
import { ChoiceGroup } from '../ChoiceGroup';
import { ErrorText } from '../ErrorText';
import { fieldId } from '../ChoiceGroup';
import * as ui from '../ui';

interface Props {
  answers: Answers;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: unknown) => void;
}

export function FvStep({ answers, errorText, onAnswer }: Props) {
  const note = typeof answers.FV_NOTE === 'string' ? answers.FV_NOTE : '';
  const noteError = errorText('FV_NOTE');
  return (
    <>
      <h3>{content.pilot.heading}</h3>
      <p>{content.pilot.intro}</p>
      {fvItems.map((item) => (
        <ChoiceGroup
          key={item.key}
          type="radio"
          name={item.key}
          legend={item.title}
          options={item.options}
          value={answers[item.key] as number | undefined}
          onChange={(v) => onAnswer(item.key, v)}
          error={errorText(item.key)}
        />
      ))}
      <div
        className="other-box"
        id={fieldId('FV_NOTE')}
        data-invalid={noteError ? 'true' : undefined}
      >
        <label htmlFor="fv-note" className="mb-1 block text-lg font-bold">
          {content.pilot.noteLabel}
        </label>
        <p id="fv-note-hint" className={ui.desc}>
          {content.pilot.noteHint}
        </p>
        <ErrorText id={noteError ? 'fv-note-error' : undefined} message={noteError} />
        <textarea
          id="fv-note"
          rows={4}
          maxLength={FV_NOTE_MAX_LENGTH}
          value={note}
          onChange={(e) => onAnswer('FV_NOTE', e.target.value)}
          aria-describedby={['fv-note-hint', noteError && 'fv-note-error']
            .filter(Boolean)
            .join(' ')}
          aria-invalid={noteError ? true : undefined}
          className={`${ui.textInput} min-h-28`}
        />
      </div>
    </>
  );
}
