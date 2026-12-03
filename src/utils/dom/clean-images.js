import { SPACER_RE } from './constants';

function cleanForHeight($img, $) {
  const height = parseInt($img.attr('height'), 10);
  const width = parseInt($img.attr('width'), 10) || 20;

  // Remove images that explicitly have very small heights or
  // widths, because they are most likely shims or icons,
  // which aren't very useful for reading.
  if ((height || 20) < 10 || width < 10) {
    $img.remove();
  } else if (height) {
    // Don't ever specify a height on images, so that we can
    // scale with respect to width without screwing up the
    // aspect ratio.
    $img.removeAttr('height');
  }

  return $;
}

// sizes="auto, ..." (WordPress) plus a width attribute and no height makes
// Chrome lay the image out with the wrong height, stretching it vertically.
// The reader sets its own max-width, so the hint is not needed.
function removeSizes($img, $) {
  $img.removeAttr('sizes');

  return $;
}

// Cleans out images where the source string matches transparent/spacer/etc
// TODO This seems very aggressive - AP
function removeSpacers($img, $) {
  if (SPACER_RE.test($img.attr('src'))) {
    $img.remove();
  }

  return $;
}

export default function cleanImages($article, $) {
  $article.find('img').each((index, img) => {
    const $img = $(img);

    cleanForHeight($img, $);
    removeSizes($img, $);
    removeSpacers($img, $);
  });

  return $;
}
