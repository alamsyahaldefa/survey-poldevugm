// GET /api/health (arch §7): app up and database reachable → 200, else 503.
import { connection } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  await connection(); // never prerendered at build time
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
