// Creates (or resets the password of) an admin account. No public sign-up (R-20).
// Usage: npm run admin:create -- --email someone@example.org
import 'dotenv/config';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { z } from 'zod';
import { prisma } from '../src/lib/db';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/lib/auth/password';

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function promptHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const email = z.email().safeParse(argValue('--email')?.trim().toLowerCase());
  if (!email.success) throw new Error('Provide a valid --email');

  const password = await promptHidden('Password: ');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if ((await promptHidden('Repeat password: ')) !== password) throw new Error('Passwords differ');

  const passwordHash = await hashPassword(password);
  const admin = await prisma.adminUser.upsert({
    where: { email: email.data },
    update: { passwordHash },
    create: { email: email.data, passwordHash },
  });
  await prisma.adminSession.deleteMany({ where: { adminId: admin.id } });
  console.log(`Admin ready: ${admin.email} (id ${admin.id})`);
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
