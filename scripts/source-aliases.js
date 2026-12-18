const path = require('path');

const src = path.join(__dirname, '..', 'src');
const exact = new Map([
  ['cheerio', 'shims/cheerio-node.js'],
  ['mercury', 'mercury.js'],
  ['test-helpers', 'test-helpers.js'],
]);
const rootAlias = /^(cleaners|extractors|resource|shims|utils)(\/.*)?$/;

function targetFor(source) {
  const alias = exact.get(source);
  if (alias) return path.join(src, alias);

  const match = rootAlias.exec(source);
  if (!match) return null;
  const target = path.join(src, match[1], match[2] || '');
  return target.startsWith(`${src}${path.sep}`) ? target : null;
}

function rewrite(literal, filename) {
  if (!literal || literal.type !== 'StringLiteral') return;
  const target = targetFor(literal.value);
  if (!target) return;

  const relative = path
    .relative(path.dirname(filename), target)
    .split(path.sep)
    .join('/');
  literal.value = relative.startsWith('.') ? relative : `./${relative}`;
}

function sourceAliases() {
  function declarations({ node }, state) {
    rewrite(node.source, state.file.opts.filename);
  }
  return {
    name: 'selkokieli-source-aliases',
    visitor: {
      ImportDeclaration: declarations,
      ExportNamedDeclaration: declarations,
      ExportAllDeclaration: declarations,
      CallExpression({ node }, state) {
        const { callee } = node;
        const member = callee.type === 'MemberExpression' && !callee.computed;
        const loader =
          callee.name === 'require' ||
          (member &&
            callee.object.name === 'require' &&
            callee.property.name === 'resolve');
        if (loader) rewrite(node.arguments[0], state.file.opts.filename);
      },
    },
  };
}

module.exports = sourceAliases;
module.exports.interfaceVersion = 2;
module.exports.resolve = source => {
  const target = targetFor(source);
  if (!target) return { found: false };
  try {
    return { found: true, path: require.resolve(target) };
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return { found: false };
  }
};
