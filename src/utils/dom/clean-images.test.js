import cheerio from 'cheerio';

import { assertClean } from 'test-helpers';

import { cleanImages } from './index';

describe('cleanImages($)', () => {
  it('removes images with small heights/widths', () => {
    const $ = cheerio.load(`
      <div>
        <img width="5" height="5" />
        <img width="50" />
      </div>
    `);

    const result = cleanImages($('*').first(), $);
    assertClean(
      result.html(),
      `
      <div>
        <img width="50">
      </div>
    `
    );
  });

  it('removes height attribute from images that remain', () => {
    const $ = cheerio.load(`
      <div>
        <img width="50" height="50" />
      </div>
    `);

    const result = cleanImages($('*').first(), $);
    assertClean(
      result.html(),
      `
      <div>
        <img width="50">
      </div>
    `
    );
  });

  it('removes the sizes attribute so images keep their aspect ratio', () => {
    // WordPress emits sizes="auto, ..." together with a width attribute.
    // Once height is removed, Chrome lays such an image out with the wrong
    // height (stretched vertically) even with height:auto.
    const $ = cheerio.load(`
      <div>
        <img src="/a.jpg" width="1668" height="2560" sizes="auto, (max-width: 1668px) 100vw, 1668px" srcset="/a.jpg 1668w" />
      </div>
    `);

    const result = cleanImages($('*').first(), $);
    assertClean(
      result.html(),
      `
      <div>
        <img src="/a.jpg" width="1668" srcset="/a.jpg 1668w">
      </div>
    `
    );
  });

  it('removes spacer/transparent images', () => {
    const $ = cheerio.load(`
      <div>
        <img src="/foo/bar/baz/spacer.png" />
        <img src="/foo/bar/baz/normal.png" />
        <p>Some text</p>
      </div>
    `);

    const result = cleanImages($('*').first(), $);
    assertClean(
      result.html(),
      `
      <div>
        <img src="/foo/bar/baz/normal.png">
        <p>Some text</p>
      </div>
    `
    );
  });
});
