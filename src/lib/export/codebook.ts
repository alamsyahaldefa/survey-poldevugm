// Codebook (R-25): variable, question label, value → value label. Built from the instrument
// loader, in export column order, so it always matches the data sheet.
import 'server-only';
import {
  a7Item,
  content,
  d9ByD8,
  demoItems,
  fvItems,
  matrices,
  multiItems,
  ocaiAspects,
  ocaiColumnLabels,
  OCAI_COLUMNS,
  ocaiKey,
  TIME_PAGE_COUNT,
} from '@/lib/instrument';
import { OCAI_TYPES, TYPE_BY_LETTER } from '@/lib/scoring/types';
import { exportColumns } from './columns';

export const CODEBOOK_HEADER = ['VARIABEL', 'LABEL', 'NILAI', 'LABEL_NILAI'];
export type CodebookRow = [string, string, string | number, string];

const SCORE_PART = { CUR: ocaiColumnLabels.CUR, PREF: ocaiColumnLabels.PREF, GAP: 'Gap' } as const;
const NOTE_DECIMAL =
  'Bilangan desimal, 4 angka di belakang koma, pemisah desimal TITIK (.) di CSV maupun di sel angka XLSX';

export function codebookRows(options: { includePilot: boolean }): CodebookRow[] {
  const rows: CodebookRow[] = [
    [
      '(catatan)',
      'Kode angka diekspor apa adanya; label ada di kolom LABEL_NILAI. Pemisah desimal selalu titik (.). Pemisah kolom CSV sesuai pilihan saat ekspor (titik koma atau koma). Sel kosong = tidak berlaku (bukan 0).',
      '',
      '',
    ],
  ];
  const add = (v: string, label: string, values: [string | number, string][] = [['', '']]) => {
    for (const [value, valueLabel] of values) rows.push([v, label, value, valueLabel]);
  };
  const opts = (o: { code: number; label: string }[]) =>
    o.map((x) => [x.code, x.label] as [number, string]);
  const d8Labels = demoItems.find((i) => i.key === 'D8')!.options;

  const byColumn: Record<string, () => void> = {
    ID: () => add('ID', 'ID respons (UUID yang dibuat perangkat responden)'),
    MODE: () =>
      add('MODE', 'Mode pengisian', [
        ['OFFICIAL', 'Resmi'],
        ['PILOT', 'Pilot'],
      ]),
    VERSION: () => add('VERSION', 'Versi instrumen'),
    WAKTU: () =>
      add('WAKTU', 'Waktu kirim, ISO 8601 dalam WIB (+07:00), mis. 2027-01-05T23:30:00+07:00'),
    DURASI_DETIK: () => add('DURASI_DETIK', 'Durasi pengisian (detik) = jumlah TIME_PAGE_0..13'),
    D9: () =>
      add(
        'D9',
        'D9. Unit kerja (kode = D8 × 100 + urutan unit)',
        [...d9ByD8.entries()].flatMap(([d8, units]) =>
          units.map((u) => [u.code, `${d8Labels[d8 - 1].label} — ${u.label}`] as [number, string]),
        ),
      ),
    A7: () => add('A7', `${a7Item.title} — ${a7Item.prompt ?? ''}`.trim(), opts(a7Item.options)),
    FLAG_DUP: () =>
      add('FLAG_DUP', 'Kemungkinan duplikat: perangkat sama dan D1–D9 identik dalam 24 jam', [
        [0, 'Tidak'],
        [1, 'Ya'],
      ]),
    FLAG_SPEED: () =>
      add('FLAG_SPEED', 'Durasi di bawah ambang (SurveySettings.speedFlagSeconds) saat ekspor', [
        [0, 'Tidak'],
        [1, 'Ya'],
      ]),
    FLAG_STRAIGHT: () =>
      add('FLAG_STRAIGHT', 'Jawaban sama di semua baris pada ≥ 4 dari 6 matriks A1–A6', [
        [0, 'Tidak'],
        [1, 'Ya'],
      ]),
    OCAI_SAME: () =>
      add(
        'OCAI_SAME',
        'Jumlah aspek OCAI (0–6) dengan nilai Aktual dan Harapan identik (analisis anchoring)',
      ),
    EXCLUDED: () =>
      add('EXCLUDED', 'Dikecualikan dari analisis oleh admin', [
        [0, 'Tidak'],
        [1, 'Ya'],
      ]),
    EXCLUDED_REASON: () => add('EXCLUDED_REASON', 'Alasan pengecualian'),
    FV_NOTE: () => add('FV_NOTE', `Pilot: ${content.pilot.noteLabel}`),
  };
  for (const item of demoItems)
    byColumn[item.key] = () => add(item.key, item.title, opts(item.options));
  for (const m of matrices) {
    for (const r of m.rows)
      byColumn[r.key] = () => add(r.key, `${m.title} — ${r.label}`, opts(m.scale));
  }
  for (const m of multiItems) {
    byColumn[m.key] = () =>
      add(m.key, `${m.title}: kode opsi terpilih, dipisah "|" (urut naik)`, opts(m.options));
    for (const o of m.options) {
      byColumn[`${m.key}_OPT_${o.code}`] = () =>
        add(`${m.key}_OPT_${o.code}`, `${m.key} — ${o.label}`, [
          [0, 'Tidak dipilih'],
          [1, 'Dipilih'],
        ]);
    }
    byColumn[`${m.key}_OTHER`] = () => add(`${m.key}_OTHER`, `${m.key} — isian "Lainnya"`);
  }
  for (const a of ocaiAspects) {
    for (const s of a.statements) {
      for (const c of OCAI_COLUMNS) {
        const key = ocaiKey(a.number, s.letter, c);
        byColumn[key] = () =>
          add(
            key,
            `OCAI aspek ${a.number} (${a.title}) ${s.code} [${TYPE_BY_LETTER[s.letter]}] — ${ocaiColumnLabels[c]}: ${s.text}`,
            [['0–100', 'Poin bilangan bulat; 4 pernyataan satu aspek berjumlah 100']],
          );
      }
    }
  }
  for (const t of OCAI_TYPES) {
    for (const part of ['CUR', 'PREF', 'GAP'] as const) {
      const what =
        part === 'GAP'
          ? `${SCORE_PART.PREF} − ${SCORE_PART.CUR}`
          : `rata-rata 6 aspek ${SCORE_PART[part]}`;
      byColumn[`${t}_${part}`] = () =>
        add(
          `${t}_${part}`,
          `Skor ${t} ${SCORE_PART[part]} (${what}); penekanan relatif, bukan persentase pegawai`,
          [['', NOTE_DECIMAL]],
        );
    }
  }
  for (let i = 0; i < TIME_PAGE_COUNT; i++) {
    byColumn[`TIME_PAGE_${i}`] = () => add(`TIME_PAGE_${i}`, `Detik pada langkah ${i}`);
  }
  for (const f of fvItems) byColumn[f.key] = () => add(f.key, `Pilot: ${f.title}`, opts(f.options));

  for (const c of exportColumns(options)) {
    const fn = byColumn[c];
    if (!fn) throw new Error(`Codebook has no entry for ${c}`);
    fn();
  }
  return rows;
}
