// Side-effect module, imported first by every validation file. jitless: zod 4 otherwise
// probes `new Function` to compile validators, which the CSP (no 'unsafe-eval',
// src/lib/security/headers.ts) reports as a violation on every survey page load.
// Only `config` is imported: re-exporting the `z` namespace would keep every zod locale
// in the survey bundle (+59 KB gzip).
import { config } from 'zod';

config({ jitless: true });
