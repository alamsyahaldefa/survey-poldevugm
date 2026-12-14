// POST /api/survey-start: anonymous "started filling" counter, sent once when the
// respondent continues with consent = Ya. Same rules as /api/consent-decline:
// body { mode } only; no IP, user agent, answers or submission id; nothing is logged.
import { z } from 'zod';
import { prisma } from '@/lib/db';

const bodySchema = z.strictObject({ mode: z.enum(['OFFICIAL', 'PILOT']) });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 422 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 422 });

  await prisma.surveyStart.create({ data: { mode: parsed.data.mode } });
  return new Response(null, { status: 204 });
}
