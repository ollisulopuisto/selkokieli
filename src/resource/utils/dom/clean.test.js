import assert from 'assert';
import fs from 'fs';
import path from 'path';
import cheerio from 'cheerio';

import clean from './clean';
import { TAGS_TO_REMOVE } from './constants';

describe('clean($)', () => {
  it('removes script elements', () => {
    const html = "<div><script>alert('hi')</script></div>";
    const $ = cheerio.load(html);

    assert.equal(clean($).html(), '<div></div>');
  });

  [
    'fixtures/www.vulture.com--content-test.html',
    'src/extractors/custom/nymag.com/fixtures/test.html',
  ].forEach(fixture => {
    it(`removes archived scripts from ${fixture} without losing article text`, () => {
      const html = fs.readFileSync(path.resolve(__dirname, '../../../../', fixture), 'utf8');
      const $ = cheerio.load(html);
      assert($('script').length > 0, 'the original fixture still contains publisher scripts');
      clean($);
      assert.equal($('script').length, 0);
      assert($('body').text().length > 1000, 'article text remains available for extraction');
    });
  });

  it('removes style elements', () => {
    const html = '<div><style>foo: {color: red;}</style></div>';
    const $ = cheerio.load(html);

    assert.equal(clean($).html(), '<div></div>');
  });

  it('removes comments', () => {
    const html = '<div>HI <!-- This is a comment --></div>';
    const $ = cheerio.load(html);

    assert.equal(clean($).html(), '<div>HI </div>');
  });

  it('removes empty React placeholder comments nested in elements', () => {
    const html = '<div><span>r/<!-- -->Showerthoughts</span></div>';
    const $ = cheerio.load(html);

    assert.equal(clean($).html(), '<div><span>r/Showerthoughts</span></div>');
  });

  it('keeps comments that are not children of an element (root level)', () => {
    // The previous find('*').contents() implementation only saw children of
    // elements; a top-level comment sibling of <html> was left in place.
    // This pins that behavior.
    const html = '<!-- root comment --><html><body><div>HI <!-- gone --></div></body></html>';
    const $ = cheerio.load(html);

    const out = clean($).html();
    assert(out.includes('root comment'), 'root-level comment kept');
    assert(!out.includes('gone'), 'element-child comment removed');
  });

  it('removes exactly the comments the old find/contents pipeline removed', () => {
    // Parity oracle: the previous implementation, kept verbatim here.
    function oldClean($) {
      $(TAGS_TO_REMOVE).remove();
      $.root()
        .find('*')
        .contents()
        .filter((index, node) => node.type === 'comment')
        .remove();
      return $;
    }
    [
      'fixtures/www.reddit.com.html',
      'fixtures/www.vulture.com--content-test.html',
      'fixtures/arstechnica.com.html',
    ].forEach(fixture => {
      const html = fs.readFileSync(path.resolve(__dirname, '../../../../', fixture), 'utf8');
      const $old = oldClean(cheerio.load(html));
      const $new = clean(cheerio.load(html));
      assert.equal($new.html(), $old.html(), `cleaning identical for ${fixture}`);
    });
  });
});
