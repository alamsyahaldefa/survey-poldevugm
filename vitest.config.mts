import { defineConfig } from 'vitest/config';
import path from 'node:path';

const root = import.meta.dirname;

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${path.resolve(root, 'src')}/` },
      // 'server-only' throws outside React Server Components; tests run in plain Node.
      { find: /^server-only$/, replacement: path.resolve(root, 'tests/unit/stubs/empty.ts') },
    ],
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // Vitest 5 enables fsModuleCache by default. Two Vitest processes sharing
    // node_modules/.vitest-cache break each other ("Cannot read properties of undefined
    // (reading 'config')" in every suite). The suite runs in ~1 s, so the cache is off.
    fsModuleCache: false,
  },
});
