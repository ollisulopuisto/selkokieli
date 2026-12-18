import assert from 'assert';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const read = name => readFileSync(resolve(__dirname, name), 'utf8');

it('uses Vitest and V8 coverage without forcing test-runner dependencies', () => {
  const manifest = JSON.parse(read('package.json'));
  assert(manifest.devDependencies.vitest, 'expected the supported test runner');
  assert(manifest.devDependencies['@vitest/coverage-v8']);
  assert(!/^(?:jest|babel-jest|jest-cli)@/m.test(read('yarn.lock')));
  assert(
    Object.keys(manifest.resolutions).every(
      selector => !/(?:^|\/)(?:minimatch|brace-expansion)$/.test(selector)
    )
  );
});
