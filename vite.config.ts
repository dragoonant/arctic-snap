import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Kit layers stay as files however small: there are hundreds, and inlined they would ride in the startup script.
  build: { chunkSizeWarningLimit: 2000, assetsInlineLimit: (file) => (file.includes('/art/kits/') ? false : undefined) },
  // Unit tests only: the climb simulation in tools/ has its own config and command (npm run sim).
  test: { include: ['tests/**/*.test.ts'] },
});
