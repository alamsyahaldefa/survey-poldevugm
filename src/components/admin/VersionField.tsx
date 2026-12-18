// Instrument version picker for admin filter forms (default V5). V4 and V5 are never
// combined in one aggregate or one file (decision 2026-12-18).
import { VERSION_OPTIONS } from '@/lib/instrument/versionLabels';
import { SelectField } from './FilterBar';

export function VersionField({
  defaultValue,
  id = 'f-version',
}: {
  defaultValue: string;
  id?: string;
}) {
  return (
    <SelectField
      id={id}
      label="Versi instrumen"
      name="version"
      defaultValue={defaultValue}
      options={VERSION_OPTIONS.map((o) => ({ ...o }))}
    />
  );
}
