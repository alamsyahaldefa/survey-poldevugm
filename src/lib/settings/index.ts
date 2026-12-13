// SurveySettings (id = 1) access. Server only.
import 'server-only';
import { prisma } from '@/lib/db';
import { INSTRUMENT_VERSION } from '@/lib/instrument';
import type { StatusSettings } from './status';

export interface PublicSettings extends StatusSettings {
  randomizeA8A10: boolean;
  instrumentVersion: string;
}

const DEFAULTS: PublicSettings = {
  isOpen: false,
  openAt: null,
  closeAt: null,
  pilotEnabled: false,
  randomizeA8A10: false,
  instrumentVersion: INSTRUMENT_VERSION,
};

/** Missing row (seed not run) = closed survey with defaults, never an open one. */
export async function getSettings(): Promise<PublicSettings> {
  const s = await prisma.surveySettings.findUnique({
    where: { id: 1 },
    select: {
      isOpen: true,
      openAt: true,
      closeAt: true,
      pilotEnabled: true,
      randomizeA8A10: true,
      instrumentVersion: true,
    },
  });
  return s ?? DEFAULTS;
}

export interface AdminSettings extends PublicSettings {
  smallCellThreshold: number;
  speedFlagSeconds: number;
  totalPopulation: number;
  updatedAt: Date | null;
}

/** All SurveySettings fields for the admin page (R-21). */
export async function getAdminSettings(): Promise<AdminSettings> {
  const s = await prisma.surveySettings.findUnique({ where: { id: 1 }, omit: { id: true } });
  if (!s) {
    return {
      ...DEFAULTS,
      smallCellThreshold: 10,
      speedFlagSeconds: 300,
      totalPopulation: 746,
      updatedAt: null,
    };
  }
  return s;
}
