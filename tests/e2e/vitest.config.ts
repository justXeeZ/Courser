import path from 'node:path';
import { defineConfig } from 'vitest/config';
import viteConfig from '../../vite.config';

export default defineConfig({
  ...viteConfig,
  test: {
    ...viteConfig.test,
    setupFiles: [path.resolve(__dirname, '../../src/test/setup.ts')],
    include: ['tests/e2e/**/*.e2e.{ts,tsx}'],
  },
});
