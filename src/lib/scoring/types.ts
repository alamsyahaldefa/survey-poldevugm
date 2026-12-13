import 'server-only';

// OCAI letter → culture type (Cameron & Quinn; PRD §7.2). Server-only: type names must never
// reach the respondent bundle (project rules "Konten").
export const OCAI_TYPES = ['Clan', 'Adhocracy', 'Market', 'Hierarchy'] as const;
export type OcaiType = (typeof OCAI_TYPES)[number];

export const TYPE_BY_LETTER = { A: 'Clan', B: 'Adhocracy', C: 'Market', D: 'Hierarchy' } as const;
