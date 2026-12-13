'use client';
// A8–A10 (R-08): up to 3 choices, exclusive "Tidak ada … (pilihan tunggal)", and a
// required "Lainnya" text box (≤ 300 characters) shown only while "Lainnya" is ticked.
import { OTHER_MAX_LENGTH, type MultiItem } from '@/lib/instrument';
import { format, t } from '@/lib/instrument/ui';
import { toggleMulti } from '@/lib/survey/multi';
import { orderedOptions } from '@/lib/survey/optionOrder';
import type { ErrorCode } from '@/lib/validation';
import { ChoiceGroup, fieldId } from './ChoiceGroup';
import { ErrorText } from './ErrorText';
import * as ui from './ui';

interface Props {
  item: MultiItem;
  answers: Record<string, unknown>;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: unknown) => void;
  onUnset: (key: string) => void;
  onFieldError: (key: string, code: ErrorCode) => void;
  /** Display order of codes (R-08 randomisation); codes themselves never change. */
  order?: number[];
}

export function MultiChoice({
  item,
  answers,
  errorText,
  onAnswer,
  onUnset,
  onFieldError,
  order,
}: Props) {
  const selected = (answers[item.key] as number[] | undefined) ?? [];
  const otherKey = `${item.key}_OTHER`;
  const otherText = typeof answers[otherKey] === 'string' ? (answers[otherKey] as string) : '';
  const otherError = errorText(otherKey);
  const otherId = fieldId(otherKey);
  const otherErrId = otherError ? `${otherId}-error` : undefined;
  const counterId = `${otherId}-count`;

  function onToggle(code: number) {
    const result = toggleMulti(item, selected, code);
    if (result.error) return onFieldError(item.key, result.error);
    onAnswer(item.key, result.value);
    if (!result.value.includes(item.otherCode) && otherKey in answers) onUnset(otherKey);
  }

  return (
    <ChoiceGroup
      type="checkbox"
      name={item.key}
      legend={item.title}
      description={
        <>
          <p>{item.prompt}</p>
          <p className="instruction italic">{item.instruction}</p>
        </>
      }
      options={orderedOptions(item, order)}
      value={selected}
      onToggle={onToggle}
      error={errorText(item.key)}
    >
      {selected.includes(item.otherCode) && (
        <div
          className="other-box mt-3 sm:ml-8"
          id={otherId}
          data-invalid={otherError ? 'true' : undefined}
        >
          <label htmlFor={`${otherId}-input`} className="mb-1.5 block font-bold">
            {t.other.label}
          </label>
          <ErrorText id={otherErrId} message={otherError} />
          <textarea
            id={`${otherId}-input`}
            rows={2}
            maxLength={OTHER_MAX_LENGTH}
            value={otherText}
            onChange={(e) => onAnswer(otherKey, e.target.value)}
            aria-describedby={[otherErrId, counterId].filter(Boolean).join(' ')}
            aria-invalid={otherError ? true : undefined}
            className={`${ui.textInput} min-h-20`}
          />
          <p id={counterId} className="counter mt-1 mb-0 text-sm text-muted">
            {format(t.other.counter, { n: otherText.length, max: OTHER_MAX_LENGTH })}
          </p>
        </div>
      )}
    </ChoiceGroup>
  );
}
