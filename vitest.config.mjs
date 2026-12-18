import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);
const { transformAsync } = require('@babel/core');

let projectPrefix;

export default defineConfig({
  plugins: [
    {
      name: 'selkokieli-test-babel',
      enforce: 'pre',
      configResolved({ root }) {
        // Vite normalizes its root and module IDs to the same slash format.
        projectPrefix = root.endsWith('/') ? root : `${root}/`;
      },
      async transform(code, id) {
        if (
          !id.startsWith(projectPrefix) ||
          id.includes('/node_modules/') ||
          !id.endsWith('.js')
        )
          return null;
        const transpiled = await transformAsync(code, {
          filename: id,
          sourceMaps: true,
          caller: { name: 'selkokieli-vitest', supportsStaticESM: true },
        });
        return { code: transpiled.code, map: transpiled.map };
      },
    },
  ],
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.test.js'],
    maxWorkers: 4,
  },
});
