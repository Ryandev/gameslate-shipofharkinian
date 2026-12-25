import { defineConfig } from 'vitest/config';

/* Only the time limits: which files are tests, and that they run in Node, stay vitest's own. */
export default defineConfig({
    test: {
        /* room for a loaded machine, not a budget: a test that names a limit of its own keeps it. At
         * vitest's 5 s a painted room's test ran out on GitHub's runner and stopped 0.8.29's release */
        testTimeout: 30_000,
        /* its own default is 10 s */
        hookTimeout: 30_000,
    },
});
