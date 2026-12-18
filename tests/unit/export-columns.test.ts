import { describe, expect, it } from 'vitest';
import { exportColumns } from '@/lib/export/columns';

describe('export columns (PRD §7.2)', () => {
  const official = exportColumns({ includePilot: false, version: 'V5' });
  const v4 = exportColumns({ includePilot: false, version: 'V4' });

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
    const ocai = official.filter((c) => /^OCAI_\d/.test(c));
    expect(ocai).toHaveLength(48);
    expect(ocai.slice(0, 3)).toEqual(['OCAI_1A_EKS', 'OCAI_1A_EXP', 'OCAI_1B_EKS']);
    expect(ocai.at(-1)).toBe('OCAI_6D_EXP');
    const c = official.indexOf('Clan_EKS');
    expect(official.slice(c, c + 6)).toEqual([
      'Clan_EKS',
      'Clan_EXP',
      'Clan_GAP',
      'Clan_EKS_REL',
      'Clan_EXP_REL',
      'Clan_GAP_REL',
    ]);
    expect(official.slice(c + 6, c + 8)).toEqual(['Adhocracy_EKS', 'Adhocracy_EXP']);
    expect(official.filter((x) => /^(Clan|Adhocracy|Market|Hierarchy)_/.test(x))).toHaveLength(24);
    expect(official.join()).not.toMatch(/_CUR|_PREF/);
    expect(official.slice(-6)).toEqual([
      'FLAG_DUP',
      'FLAG_SPEED',
      'FLAG_STRAIGHT',
      'OCAI_SAME',
      'EXCLUDED',
      'EXCLUDED_REASON',
    ]);
  });

  it('V4 (archive) keeps the old _CUR/_PREF columns and no relative profile', () => {
    expect(v4.filter((x) => /^OCAI_\d/.test(x)).slice(0, 2)).toEqual([
      'OCAI_1A_CUR',
      'OCAI_1A_PREF',
    ]);
    const c = v4.indexOf('Clan_CUR');
    expect(v4.slice(c, c + 4)).toEqual(['Clan_CUR', 'Clan_PREF', 'Clan_GAP', 'Adhocracy_CUR']);
    expect(v4.join()).not.toMatch(/_EKS|_EXP|_REL/);
  });

  it('pilot export appends FV columns', () => {
    expect(exportColumns({ includePilot: true, version: 'V5' }).slice(-4)).toEqual([
      'FV1',
      'FV2',
      'FV3',
      'FV_NOTE',
    ]);
  });
});
