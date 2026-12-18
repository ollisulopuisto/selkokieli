import assert from 'assert';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '..', '..');

it('uses ESLint 10 flat config without the obsolete Airbnb stack', () => {
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json')));
  assert.match(manifest.devDependencies.eslint, /^\^?10\./);
  assert(existsSync(resolve(root, 'eslint.config.cjs')));
  assert(!existsSync(resolve(root, '.eslintrc')));
  assert(!manifest.devDependencies['eslint-config-airbnb']);
  assert(!manifest.devDependencies['babel-eslint']);
});
