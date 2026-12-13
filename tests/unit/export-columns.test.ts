import { describe, expect, it } from 'vitest';
import { exportColumns } from '@/lib/export/columns';

describe('export columns (PRD §7.2)', () => {
  const official = exportColumns({ includePilot: false });

  it('are unique and contain no IP/UA', () => {
    expect(new Set(official).size).toBe(official.length);
    expect(official.join(',')).not.toMatch(/ip|user_?agent|UA\b/i);
  });

  it('follow the documented order', () => {
    expect(official.slice(0, 15)).toEqual([
      'ID',
      'MODE',
      'VERSION',
      'WAKTU',
      'DURASI_DETIK',
      'D1',
      'D2',
      'D3',
      'D4',
      'D5',
      'D6',
      'D7',
      'D8',
      'D9',
      'A1_1',
    ]);
    const i = official.indexOf('A8');
    expect(official.slice(i, i + 3)).toEqual(['A8', 'A8_OPT_1', 'A8_OPT_2']);
    expect(official[official.indexOf('A8_OPT_12') + 1]).toBe('A8_OTHER');
    expect(official).toContain('A10_OPT_14');
    expect(official).not.toContain('A8_OPT_13');
    expect(official.filter((c) => /^OCAI_\d/.test(c))).toHaveLength(48);
    expect(official.slice(official.indexOf('Clan_CUR'), official.indexOf('Clan_CUR') + 3)).toEqual([
      'Clan_CUR',
      'Clan_PREF',
      'Clan_GAP',
    ]);
    expect(official.slice(-6)).toEqual([
      'FLAG_DUP',
      'FLAG_SPEED',
      'FLAG_STRAIGHT',
      'OCAI_SAME',
      'EXCLUDED',
      'EXCLUDED_REASON',
    ]);
  });

  it('pilot export appends FV columns', () => {
    expect(exportColumns({ includePilot: true }).slice(-4)).toEqual([
      'FV1',
      'FV2',
      'FV3',
      'FV_NOTE',
    ]);
  });
});
