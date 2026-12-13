// Steps 2–6 — Bagian III: (A1, A2), (A3, A4), (A5, A6), (A7, A8), (A9, A10). Text from V4.
import { a7Item, content, matrices, multiItems, type Step } from '@/lib/instrument';
import type { Answers } from '@/lib/survey/machine';
import type { ErrorCode } from '@/lib/validation';
import type { OptionOrder } from '@/lib/survey/optionOrder';
import { ChoiceGroup } from '../ChoiceGroup';
import { Matrix } from '../Matrix';
import { MultiChoice } from '../MultiChoice';

interface Props {
  step: Step;
  answers: Answers;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: unknown) => void;
  onUnset: (key: string) => void;
  onFieldError: (key: string, code: ErrorCode) => void;
  optionOrder: OptionOrder | null;
}

export function DiagStep({
  step,
  answers,
  errorText,
  onAnswer,
  onUnset,
  onFieldError,
  optionOrder,
}: Props) {
  return (
    <>
      <p>{content.diagIntro}</p>
      {(step.items ?? []).map((key) => {
        const matrix = matrices.find((m) => m.key === key);
        if (matrix) {
          return (
            <Matrix
              key={key}
              item={matrix}
              answers={answers}
              errorText={errorText}
              onAnswer={onAnswer}
            />
          );
        }
        if (key === a7Item.key) {
          return (
            <ChoiceGroup
              key={key}
              type="radio"
              name={key}
              legend={a7Item.title}
              description={<p>{a7Item.prompt}</p>}
              options={a7Item.options}
              value={answers[key] as number | undefined}
              onChange={(v) => onAnswer(key, v)}
              error={errorText(key)}
            />
          );
        }
        const multi = multiItems.find((m) => m.key === key);
        if (!multi) throw new Error(`Unknown diagnosis item ${key}`);
        return (
          <MultiChoice
            key={key}
            item={multi}
            order={optionOrder?.[key]}
            answers={answers}
            errorText={errorText}
            onAnswer={onAnswer}
            onUnset={onUnset}
            onFieldError={onFieldError}
          />
        );
      })}
    </>
  );
}
