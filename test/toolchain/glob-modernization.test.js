import assert from 'assert';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '..', '..');
const read = name => readFileSync(resolve(root, name), 'utf8');

function lockedVersions(lockfile, name) {
  const blocks = lockfile.split(/\n\n+/);
  return blocks
    .filter(block => new RegExp(`^"?${name}@`).test(block))
    .map(block => /^ {2}version "(\d+)\.(\d+)\.(\d+)"$/m.exec(block));
}

function atLeast(version, [major, minor, patch]) {
  return (
    version[0] > major ||
    (version[0] === major &&
      (version[1] > minor || (version[1] === minor && version[2] >= patch)))
  );
}

it('keeps the remaining glob toolchain on patched releases without overrides', () => {
  const lockfile = read('yarn.lock');
  const manifest = JSON.parse(read('package.json'));
  [['glob', [14, 0, 6]], ['minimatch', [11, 0, 10]]].forEach(
    ([name, minimum]) => {
      lockedVersions(lockfile, name).forEach(match => {
        assert(match);
        const version = match.slice(1).map(Number);
        assert(
          atLeast(version, minimum),
          `${name} ${version.join('.')} is too old`
        );
      });
      assert(
        Object.keys(manifest.resolutions).every(
          selector => !new RegExp(`(?:^|/)${name}$`).test(selector)
        )
      );
    }
  );
});
