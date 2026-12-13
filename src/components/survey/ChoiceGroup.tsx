'use client';
// Radio/checkbox group rendered as full-width clickable cards (V3, PRD §5.4).
// fieldset + legend; error text is linked to every input via aria-describedby.
import type { ReactNode } from 'react';
import { ErrorText } from './ErrorText';
import * as ui from './ui';

export interface ChoiceOption {
  code: number;
  label: string;
}

interface BaseProps {
  /** Answer key, e.g. "D3"; also the DOM id base. */
  name: string;
  legend: ReactNode;
  description?: ReactNode;
  options: readonly ChoiceOption[];
  error?: string;
  /** Rendered after the options (e.g. the "Lainnya" text box). */
  children?: ReactNode;
}

interface RadioProps extends BaseProps {
  type: 'radio';
  value: number | undefined;
  onChange: (code: number) => void;
}

interface CheckboxProps extends BaseProps {
  type: 'checkbox';
  value: readonly number[] | undefined;
  /** Receives the clicked code; selection rules live in the caller (lib/survey/multi). */
  onToggle: (code: number) => void;
}

export type ChoiceGroupProps = RadioProps | CheckboxProps;

export function fieldId(name: string) {
  return `field-${name}`;
}

export function ChoiceGroup(props: ChoiceGroupProps) {
  const { name, legend, description, options, error, children } = props;
  const id = fieldId(name);
  const descId = description ? `${id}-desc` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const describedBy = [descId, errId].filter(Boolean).join(' ') || undefined;

  const isChecked = (code: number) =>
    props.type === 'radio' ? props.value === code : (props.value ?? []).includes(code);

  const toggle = (code: number) =>
    props.type === 'radio' ? props.onChange(code) : props.onToggle(code);

  return (
    <fieldset id={id} className={ui.item} data-invalid={error ? 'true' : undefined}>
      <legend className={ui.legend}>{legend}</legend>
      {description && (
        <div id={descId} className={ui.desc}>
          {description}
        </div>
      )}
      <ErrorText id={errId} message={error} />
      <div className="choices grid gap-2.5">
        {options.map((o) => (
          <label key={o.code} className={ui.choice}>
            <input
              type={props.type}
              name={name}
              value={o.code}
              checked={isChecked(o.code)}
              onChange={() => toggle(o.code)}
              aria-describedby={describedBy}
              className={ui.choiceInput}
            />
            <span className="[overflow-wrap:anywhere]">{o.label}</span>
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}
