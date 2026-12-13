// POST /api/admin/login logic (R-20). Dependencies injected so it is testable without a DB.
import { z } from 'zod';
import { clientIp } from '@/lib/responses/fingerprint';
import type { LoginThrottle } from './loginThrottle';

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(1024),
});

export interface LoginDeps {
  throttle: LoginThrottle;
  findAdmin(email: string): Promise<{ id: number; passwordHash: string } | null>;
  verify(hash: string, password: string): Promise<boolean>;
  /** A real Argon2id hash of a random value: unknown emails cost the same time as known ones. */
  dummyHash(): Promise<string>;
  /** Creates the session, updates lastLoginAt, writes the audit row; returns the cookie data. */
  startSession(adminId: number): Promise<{ token: string; expiresAt: Date }>;
  sleep(ms: number): Promise<void>;
  now(): number;
}

export type LoginResult =
  | { status: 200; session: { token: string; expiresAt: Date } }
  | { status: 401 | 422 }
  | { status: 429; retryAfterSec: number };

export async function handleLogin(request: Request, deps: LoginDeps): Promise<LoginResult> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { status: 422 };
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return { status: 422 };
  const { email, password } = parsed.data;
  const ip = clientIp(request.headers);

  const gate = deps.throttle.check(email, ip, deps.now());
  if ('retryAfterSec' in gate) return { status: 429, retryAfterSec: gate.retryAfterSec };
  if (gate.delayMs) await deps.sleep(gate.delayMs);

  const admin = await deps.findAdmin(email);
  const ok = await deps.verify(admin?.passwordHash ?? (await deps.dummyHash()), password);
  if (!admin || !ok) {
    deps.throttle.fail(email, ip, deps.now());
    return { status: 401 };
  }
  deps.throttle.succeed(email);
  return { status: 200, session: await deps.startSession(admin.id) };
}
