// POST /api/consent-decline (arch §7, R-01): anonymous counter only.
// No IP, user agent, or answers are read or stored; nothing is logged.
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

  await prisma.consentDecline.create({ data: { mode: parsed.data.mode } });
  return new Response(null, { status: 204 });
}
