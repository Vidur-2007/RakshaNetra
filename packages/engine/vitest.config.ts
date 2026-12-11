import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: '@akshi/engine',
    setupFiles: ['test/setup.ts'],
    // After the other projects, not beside them: the speed limits in perf.test.ts and fuzz.test.ts
    // fail on a laptop whose cores are all busy with the web tests.
    sequence: { groupOrder: 1 },
  },
});
