import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import extensions from 'markdown-extensions';
import { remark } from 'remark';

const root = process.cwd();
const targets = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
const paths = targets.length > 0 ? targets : ['.'];

const skipDirs = new Set(['.git', 'node_modules']);

function readConfig() {
  const rcPath = path.join(root, '.remarkrc');
  if (fs.existsSync(rcPath)) {
    return JSON.parse(fs.readFileSync(rcPath, 'utf8'));
  }
  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.remarkConfig) {
      return pkg.remarkConfig;
    }
  }
  return { plugins: [] };
}

function toRegExp(pattern) {
  const body = pattern
    .replace(/^\.\//, '')
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '.*')
    .replace(/\?/g, '[^/]');
  return new RegExp(`^${body}(/.*)?$`);
}

function readIgnorePatterns() {
  const ignorePath = path.join(root, '.remarkignore');
  if (!fs.existsSync(ignorePath)) {
    return [];
  }
  return fs
    .readFileSync(ignorePath, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map(toRegExp);
}

function isIgnored(relative, patterns) {
  return patterns.some((pattern) => pattern.test(relative));
}

function isMarkdown(file) {
  return extensions.includes(path.extname(file).slice(1).toLowerCase());
}

function walk(absolute, patterns) {
  if (!fs.existsSync(absolute)) {
    return [];
  }
  if (!fs.statSync(absolute).isDirectory()) {
    return isMarkdown(absolute) ? [absolute] : [];
  }
  return fs
    .readdirSync(absolute)
    .sort()
    .filter((entry) => !skipDirs.has(entry))
    .map((entry) => path.join(absolute, entry))
    .filter((child) => !isIgnored(path.relative(root, child), patterns))
    .flatMap((child) => walk(child, patterns));
}

async function loadPlugin(name) {
  const mod = await import(name);
  return mod.default || mod;
}

function positionOf(message) {
  const place = message.place || {};
  const start = place.start || {};
  const end = place.end || {};
  const line = message.line === undefined ? start.line : message.line;
  const column = message.column === undefined ? start.column : message.column;
  const endLine = message.endLine === undefined ? end.line : message.endLine;
  const endColumn = message.endColumn === undefined ? end.column : message.endColumn;
  if (line === undefined || column === undefined) {
    return '0:0';
  }
  const from = `${line}:${column}`;
  if (endLine === undefined || endColumn === undefined) {
    return from;
  }
  return `${from}-${endLine}:${endColumn}`;
}

function formatMessages(messages) {
  const positions = messages.map(positionOf);
  const positionWidth = Math.max(...positions.map((value) => value.length));
  return messages.map((message, index) => {
    const severity = message.fatal ? 'error' : 'warning';
    const tail = [message.ruleId, message.source].filter(Boolean).join(' ');
    const line = `${positions[index].padEnd(positionWidth)}  ${severity.padEnd(7)}  ${message.reason}`;
    return tail ? `${line}  ${tail}` : line;
  });
}

function blockFor(result) {
  const relative = path.relative(root, result.file);
  if (result.messages.length === 0) {
    return `${relative}: no issues found`;
  }
  return [relative, ...formatMessages(result.messages)].join('\n');
}

function render(blocks, counts) {
  const body = blocks.reduce((acc, block) => {
    const separator = block.includes('\n') ? '\n\n' : '\n';
    return `${acc}${block}${separator}`;
  }, '');
  const parts = [];
  if (counts.warnings > 0) {
    parts.push(`${counts.warnings} warning${counts.warnings === 1 ? '' : 's'}`);
  }
  if (counts.errors > 0) {
    parts.push(`${counts.errors} error${counts.errors === 1 ? '' : 's'}`);
  }
  if (parts.length === 0) {
    return body;
  }
  return `${body}\n${counts.errors > 0 ? '✖' : '⚠'}  ${parts.join(', ')}\n`;
}

async function main() {
  const config = readConfig();
  const patterns = readIgnorePatterns();
  const files = paths.flatMap((target) => walk(path.resolve(root, target), patterns)).sort();

  const processor = remark();
  const plugins = await Promise.all(
    (config.plugins || []).map(async (entry) => {
      const [name, options] = Array.isArray(entry) ? entry : [entry, undefined];
      return [await loadPlugin(name), options];
    })
  );
  plugins.forEach(([plugin, options]) => processor.use(plugin, options));

  const results = await Promise.all(
    files.map(async (file) => {
      const value = fs.readFileSync(file, 'utf8');
      const result = await processor.process({ path: file, value });
      return { file, messages: result.messages || [] };
    })
  );

  const counts = results.reduce(
    (acc, result) => ({
      warnings: acc.warnings + result.messages.filter((message) => !message.fatal).length,
      errors: acc.errors + result.messages.filter((message) => message.fatal).length,
    }),
    { warnings: 0, errors: 0 }
  );

  process.stdout.write(render(results.map(blockFor), counts));
  process.exitCode = counts.errors > 0 ? 1 : 0;
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
