import { readFileSync } from 'node:fs';
import extensions from 'markdown-extensions';
import { remark } from 'remark';
import { args } from 'unified-args';

const manifest = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.resolve('remark')), 'utf8')
);

args({
  description: 'Check Markdown with the project Remark rules',
  extensions,
  ignoreName: '.remarkignore',
  name: 'remark',
  packageField: 'remarkConfig',
  pluginPrefix: 'remark',
  processor: remark,
  rcName: '.remarkrc',
  version: manifest.version,
});
