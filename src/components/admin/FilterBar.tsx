'use client';

// Labelled Radix Select for GET filter forms. Radix renders a hidden native <select name>,
// so the surrounding <form method="get"> submits it unchanged.
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface Option {
  value: string;
  label: string;
}
export interface OptionGroup {
  label: string;
  options: Option[];
}

/** Radix Select values cannot be ''; "Semua" uses this sentinel and is sent as an empty value. */
export const ALL = '__all';

export function SelectField({
  label,
  name,
  defaultValue,
  options,
  groups,
  id,
  onValueChange,
}: {
  label: string;
  name: string;
  defaultValue: string;
  options?: Option[];
  groups?: OptionGroup[];
  id?: string;
  onValueChange?: (v: string) => void;
}) {
  const uid = useId();
  const fieldId = id ?? `${uid}-sel`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Select
        name={name}
        defaultValue={defaultValue === '' ? ALL : defaultValue}
        onValueChange={onValueChange}
      >
        <SelectTrigger id={fieldId}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options?.map((o) => (
            <SelectItem key={o.value} value={o.value === '' ? ALL : o.value}>
              {o.label}
            </SelectItem>
          ))}
          {groups?.map((g) => (
            <SelectGroup key={g.label}>
              <SelectLabel>{g.label}</SelectLabel>
              {g.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * GET filter form. With JS: navigates to a clean query string (drops "Semua" values).
 * Without JS: plain GET submit; the server parsers ignore the sentinel.
 */
export function GetForm({
  action,
  children,
  className,
}: {
  action: string;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  return (
    <form
      method="get"
      action={action}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget)) {
          if (typeof v === 'string' && v !== '' && v !== ALL) q.set(k, v);
        }
        const qs = q.toString();
        router.push(qs ? `${action}?${qs}` : action);
      }}
    >
      {children}
    </form>
  );
}
