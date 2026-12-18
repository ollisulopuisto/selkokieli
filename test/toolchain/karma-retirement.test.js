/* eslint-env jest */
import fs from 'fs';
import path from 'path';
import manifest from '../../package.json';

const karmaDependencies = /^(karma(?:-|$)|browserify$|babelify$|brfs(?:-|$)|watchify$|jasmine-core$|mocha$|requirejs$)/;

test('the obsolete browser unit-test stack is not installed', () => {
  expect(
    Object.keys(manifest.devDependencies).filter(name =>
      karmaDependencies.test(name)
    )
  ).toEqual([]);
});

test('web and ESM build smoke commands do not invoke the retired runner', () => {
  ['test:web', 'test:build:web', 'test:build:esm'].forEach(name => {
    expect(manifest.scripts[name]).toEqual(expect.any(String));
    expect(manifest.scripts[name]).not.toMatch(/karma|proxy-browser-test/);
  });
  ['karma.conf.js', 'scripts/karma.conf.js'].forEach(name => {
    expect(fs.existsSync(path.resolve(__dirname, '../..', name))).toBe(false);
  });
});
