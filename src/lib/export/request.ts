// Export query parameters (arch §5.5):
// format=csv|xlsx|codebook & mode=official|pilot|all & excluded=include|exclude & sep=semicolon|comma
// & version=V5|V4 (default V5; one version per file)
import { z } from 'zod';
import { DEFAULT_VERSION, INSTRUMENT_VERSIONS } from '@/lib/instrument/versions';

export const exportQuerySchema = z.object({
  format: z.enum(['csv', 'xlsx', 'codebook']).catch('xlsx'),
  mode: z.enum(['official', 'pilot', 'all']).catch('official'),
  excluded: z.enum(['include', 'exclude']).catch('exclude'),
  sep: z.enum(['semicolon', 'comma']).catch('semicolon'),
  version: z.enum(INSTRUMENT_VERSIONS).catch(DEFAULT_VERSION),
});
export type ExportQuery = z.infer<typeof exportQuerySchema>;

export function parseExportQuery(url: URL): ExportQuery {
  return exportQuerySchema.parse(Object.fromEntries(url.searchParams));
}

/** survei-kementrans_V5_official_20270105-2330.csv (time in WIB). */
export function exportFileName(q: ExportQuery, now: Date, ext: string): string {
  const wib = new Date(now.getTime() + 7 * 3600_000).toISOString();
  const stamp = `${wib.slice(0, 10).replace(/-/g, '')}-${wib.slice(11, 16).replace(':', '')}`;
  const kind = q.format === 'codebook' ? 'codebook' : q.mode;
  return `survei-kementrans_${q.version}_${kind}_${stamp}.${ext}`;
}
