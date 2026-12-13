// Runs Vitest with a canonical working directory.
//
// Windows: when the shell passes the project path with a lower-case drive letter
// (`d:\survei-kementrans`, as Git Bash and some terminals do), Vitest loads its runner under
// two path spellings and every suite fails with "Cannot read properties of undefined
// (reading 'config')". Re-spawning from the upper-case spelling avoids it.
// Usage: node scripts/vitest.mjs [vitest args…]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const upper = (p) => p.replace(/^[a-z]:/, (d) => d.toUpperCase());
const root = upper(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const cli = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');

const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
