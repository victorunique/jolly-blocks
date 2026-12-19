/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: 'npm',
  testRunner: 'vitest',
  coverageAnalysis: 'perTest',
  ignoreStatic: true,
  mutate: [
    'src/game/**/*.ts',
    '!src/game/model.ts',
    '!src/game/invariants.ts',
    'src/storage/ranking.ts',
    'src/storage/codec.ts',
  ],
  thresholds: {
    high: 90,
    low: 85,
    break: 85,
  },
  reporters: ['progress', 'clear-text', 'json'],
  jsonReporter: {
    fileName: 'reports/mutation/mutation.json',
  },
};
