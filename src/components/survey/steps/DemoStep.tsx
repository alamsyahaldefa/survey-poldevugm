// Step 1 — Bagian II: D1–D9 (R-05, R-02a). D9 options follow D8; shown once D8 is chosen.
import { content, d9ByD8, demoItems } from '@/lib/instrument';
import type { Answers } from '@/lib/survey/machine';
import { ChoiceGroup } from '../ChoiceGroup';

interface Props {
  answers: Answers;
  errorText: (key: string) => string | undefined;
  onAnswer: (key: string, value: number) => void;
}

export function DemoStep({ answers, errorText, onAnswer }: Props) {
  const d8 = typeof answers.D8 === 'number' ? answers.D8 : undefined;
  const units = d8 !== undefined ? d9ByD8.get(d8) : undefined;
  return (
    <>
      <p>{content.demoIntro}</p>
      {demoItems.map((item) => (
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
      {units && (
        <ChoiceGroup
          // Remount on D8 change so no stale radio state survives.
          key={`D9-${d8}`}
          type="radio"
          name="D9"
          legend={content.d9Instruction}
          options={units}
          value={answers.D9 as number | undefined}
          onChange={(v) => onAnswer('D9', v)}
          error={errorText('D9')}
        />
      )}
    </>
  );
}
