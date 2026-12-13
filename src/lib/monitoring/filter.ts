// Dashboard data filter. Default = official responses, excluded ones left out (project rules:
// pilot data and excluded responses stay out of official figures unless asked for).
import { z } from 'zod';

export const filterSchema = z.object({
  mode: z.enum(['OFFICIAL', 'PILOT', 'ALL']).catch('OFFICIAL'),
  excluded: z.enum(['exclude', 'include']).catch('exclude'),
});
export type MonitoringFilter = z.infer<typeof filterSchema>;

export function parseFilter(
  params: Record<string, string | string[] | undefined>,
): MonitoringFilter {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return filterSchema.parse({ mode: one(params.mode), excluded: one(params.excluded) });
}
