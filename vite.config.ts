import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  // Unit tests only: the climb simulation in tools/ has its own config and command (npm run sim).
  test: { include: ['tests/**/*.test.ts'] },
});
