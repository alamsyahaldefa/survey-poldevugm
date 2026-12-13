// A8–A10 selection rules applied while the respondent clicks (R-08). The shared Zod schema
// enforces the same rules again on "Lanjutkan" and on the server.
import type { MultiItem } from '@/lib/instrument';
import type { ErrorCode } from '@/lib/validation';

export interface ToggleResult {
  value: number[];
  /** Set when the click was refused (4th choice). */
  error?: ErrorCode;
}

export function toggleMulti(
  item: MultiItem,
  current: readonly number[],
  code: number,
): ToggleResult {
  if (current.includes(code)) return { value: current.filter((c) => c !== code) };
  // Exclusive option replaces everything; any other option removes the exclusive one.
  if (code === item.exclusiveCode) return { value: [code] };
  const rest = current.filter((c) => c !== item.exclusiveCode);
  if (rest.length >= item.maxSelect) return { value: [...current], error: 'maxSelect' };
  return { value: [...rest, code] };
}
