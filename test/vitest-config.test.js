import assert from 'assert';
import { mkdtempSync, rmdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

it('transforms project files under the resolved Vite root', async () => {
  const { default: config } = await import('../vitest.config.mjs');
  const plugin = config.plugins.find(p => p.name === 'selkokieli-test-babel');
  const folder = mkdtempSync(join(tmpdir(), 'selkokieli-vite-root-'));
  const root = folder.replace(/\\/g, '/');
  try {
    if (plugin.configResolved) plugin.configResolved({ root });
    const source = 'const value = 1;';
    assert(await plugin.transform(source, `${root}/src/value.js`));
    assert.equal(
      await plugin.transform(source, `${root}/node_modules/pkg/index.js`),
      undefined
    );
  } finally {
    rmdirSync(folder);
  }
});
