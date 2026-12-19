import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify('1.0.0-test'),
    __APP_VERSION__: JSON.stringify('1.0'),
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'jsdom',
    globals: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/game/**/*.ts', 'src/runtime/**/*.ts', 'src/input/**/*.ts', 'src/storage/**/*.ts'],
      exclude: ['src/**/*.d.ts'],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
});
