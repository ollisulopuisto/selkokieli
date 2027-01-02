// Everything the cleaners ask of one node, read in a single walk of it.
//
// A candidate node is asked for its text, its link text and the number of
// paragraphs, inputs, images and scripts inside it. Asking for each of those
// separately walks the node's subtree once per question, and on a page whose
// nodes nest deeply that is most of the time spent cleaning it.
//
// The text is what cheerio's .text() returns for the node: the text of its
// descendants in document order, and nothing for a comment or for a <br>.

function walk(node, stats) {
  const children = node.children || [];

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];

    if (child.type === 'text') {
      stats.text += child.data;
      continue;
    }

    if (Array.isArray(child.children) && child.type !== 'comment') {
      switch (child.name) {
        case 'p':
          stats.paragraphs += 1;
          break;
        case 'input':
          stats.inputs += 1;
          break;
        case 'img':
          stats.images += 1;
          break;
        case 'script':
          stats.scripts += 1;
          break;
        default:
          break;
      }

      walk(child, stats);
    }
  }
}

export default function subtreeStats(node) {
  const stats = {
    text: '',
    paragraphs: 0,
    inputs: 0,
    images: 0,
    scripts: 0,
  };

  if (node) {
    walk(node, stats);
  }

  return stats;
}
