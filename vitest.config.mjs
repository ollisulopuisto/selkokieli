import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);
const { transformAsync } = require('@babel/core');

export default defineConfig({
  plugins: [
    {
      name: 'selkokieli-test-babel',
      enforce: 'pre',
      async transform(code, id) {
        if (
          !id.startsWith(`${process.cwd()}/`) ||
          id.includes('/node_modules/') ||
          !id.endsWith('.js')
        )
          return;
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
