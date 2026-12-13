// GET /api/config (arch §7): survey status, pilot, randomisation, instrument version.
import { connection } from 'next/server';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

export async function GET() {
  await connection(); // never prerendered at build time
  const s = await getSettings();
  const now = new Date();
  return Response.json(
    {
      status: surveyStatus(s, 'OFFICIAL', now),
      pilotStatus: surveyStatus(s, 'PILOT', now),
      pilotEnabled: s.pilotEnabled,
      randomizeA8A10: s.randomizeA8A10,
      instrumentVersion: s.instrumentVersion,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
