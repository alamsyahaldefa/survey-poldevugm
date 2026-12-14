// PUT /api/admin/settings body (R-21). Same schema for the admin form and the server.
//
// Schedule times are entered and shown in WIB (UTC+7, no DST), independent of the server
// or browser time zone: "YYYY-MM-DDTHH:mm" from <input type="datetime-local">, '' = none.
import './zod';
import { z } from 'zod';
import { dateToWib, wibToDate } from '@/lib/time/wib';

export { dateToWib, wibToDate };

const wibField = z
  .string()
  .refine((s) => s === '' || wibToDate(s) !== null, { message: 'datetime' })
  .transform((s) => (s === '' ? null : wibToDate(s)));

// Values seen by the cross-field check are already transformed (Date | null).
const isSchedule = (v: unknown) => v === null || v instanceof Date;

const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const settingsSchema = z
  .strictObject({
    isOpen: z.boolean(),
    openAt: wibField,
    closeAt: wibField,
    pilotEnabled: z.boolean(),
    randomizeA8A10: z.boolean(),
    smallCellThreshold: int(1, 1000),
    speedFlagSeconds: int(0, 24 * 60 * 60),
    totalPopulation: int(1, 1_000_000),
  })
  .superRefine(
    (s, ctx) => {
      if (s.openAt && s.closeAt && s.closeAt <= s.openAt) {
        ctx.addIssue({ code: 'custom', path: ['closeAt'], message: 'closeBeforeOpen' });
      }
    },
    // Also run when other fields fail, so every error is shown in one pass.
    {
      when: (p) => {
        const v = p.value as { openAt?: unknown; closeAt?: unknown };
        return isSchedule(v.openAt) && isSchedule(v.closeAt);
      },
    },
  );

export type SettingsInput = z.input<typeof settingsSchema>;
export type SettingsUpdate = z.output<typeof settingsSchema>;

/** Indonesian messages for the admin form (admin UI only; not respondent text). */
export const SETTINGS_FIELD_LABELS: Record<keyof SettingsInput, string> = {
  isOpen: 'Survei dibuka',
  openAt: 'Jadwal buka',
  closeAt: 'Jadwal tutup',
  pilotEnabled: 'Mode pilot aktif',
  randomizeA8A10: 'Acak urutan opsi A8–A10',
  smallCellThreshold: 'Ambang n sel kecil',
  speedFlagSeconds: 'Ambang durasi sangat singkat (detik)',
  totalPopulation: 'Total populasi pegawai',
};

export function settingsErrorMessage(field: keyof SettingsInput, message: string): string {
  if (message === 'closeBeforeOpen') return 'Jadwal tutup harus sesudah jadwal buka.';
  if (message === 'datetime') return 'Tanggal dan jam tidak valid.';
  if (field === 'smallCellThreshold') return 'Isi bilangan bulat 1–1000.';
  if (field === 'speedFlagSeconds') return 'Isi bilangan bulat 0–86400.';
  if (field === 'totalPopulation') return 'Isi bilangan bulat 1–1.000.000.';
  return 'Nilai tidak valid.';
}
