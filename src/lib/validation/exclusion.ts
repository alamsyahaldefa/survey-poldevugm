// PATCH /api/admin/responses/:id (R-24). Shared by the admin form and the server.
// Responses are never deleted: only excluded = true/false. A reason is required both to
// exclude and to undo an exclusion (the undo reason goes to the audit log).
import './zod';
import { z } from 'zod';

export const REASON_MIN = 5;
export const REASON_MAX = 500;

export const exclusionSchema = z.strictObject({
  excluded: z.boolean(),
  reason: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(REASON_MIN, 'reasonShort').max(REASON_MAX, 'reasonLong')),
});
export type ExclusionInput = z.input<typeof exclusionSchema>;

export function exclusionMessage(code: string | undefined): string {
  if (code === 'reasonLong') return `Alasan maksimal ${REASON_MAX} karakter.`;
  return `Alasan wajib diisi (minimal ${REASON_MIN} karakter).`;
}
