const { execFile } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { promisify } = require('util');

const run = promisify(execFile);
const fixture =
  '<!doctype html><title>Offline parser smoke</title><article><h1>Offline parser smoke</h1><p>A useful paragraph of local article content for browser bundle verification without a network request.</p><p>Another full sentence keeps this fixture meaningful for extraction and selector checks.</p></article>';

// Preserve the portrait cover from #48 and vary the aspect ratio and width.
const covers = [
  { name: 'portrait', width: 1280, height: 1963, attributeHeight: 2560 },
  { name: 'landscape', width: 1280, height: 853 },
  { name: 'square', width: 1280, height: 1280 },
];
const coverTag = ({ name, height, attributeHeight }) =>
  `<img alt="${name}" src="/${name}.svg" width="1668" height="${
    attributeHeight || Math.round((height * 1668) / 1280)
  }" sizes="auto, (max-width: 1668px) 100vw, 1668px" srcset="/${name}.svg 1280w">`;
const readerFixture = fixture.replace(
  '</article>',
  `${covers.map(coverTag).join('')}</article>`
);

async function check(kind) {
  if (!['web', 'esm'].includes(kind)) throw new Error('Expected web or esm');
  const bundle = fs.readFileSync(
    path.join(__dirname, '..', 'dist', `mercury.${kind}.js`)
  );
  const prelude =
    kind === 'esm'
      ? "import parser from '/bundle.js';"
      : 'const parser = window.Mercury;';
  const smoke = `${prelude}
    (async () => {
      try {
        if (!parser.browser) throw new Error('not the browser build');
        const result = await parser.parse(location.origin + '/smoke', {
          html: ${JSON.stringify(readerFixture)}, fetchAllPages: false,
        });
        if (result.title !== 'Offline parser smoke' ||
            !result.content.includes('A useful paragraph') ||
            !result.content.includes('Another full sentence')) {
          throw new Error('unexpected parser result');
        }
        const reader = document.createElement('div');
        reader.className = 'selkokieli-content';
        reader.innerHTML = result.content;
        document.body.append(reader);
        const images = [...reader.querySelectorAll('img')];
        if (images.length !== ${covers.length}) {
          throw new Error('wrong number of reader images: ' + images.length);
        }
        await Promise.all(images.map(image => image.decode()));
        for (const width of [654, 324]) {
          reader.style.width = width + 'px';
          for (const image of images) {
            const box = image.getBoundingClientRect();
            const expected = box.width * image.naturalHeight / image.naturalWidth;
            if (Math.abs(box.width - width) > 1 || Math.abs(box.height - expected) > 2) {
              throw new Error(image.alt + ' image at ' + width + 'px: got ' +
                box.width + 'x' + box.height + ', expected height ' + expected.toFixed(1));
            }
          }
        }
        document.body.dataset.result = 'pass';
      } catch (error) {
        document.body.textContent = error.message;
        document.body.dataset.result = 'fail';
      }
    })();`;
  const extraScript =
    kind === 'web' ? '<script src="/bundle.js" defer></script>' : '';
  const smokeType = kind === 'esm' ? 'type="module"' : 'defer';
  const html = `<!doctype html><title>Browser parser smoke</title><link rel="stylesheet" href="/reader.css">${extraScript}<script ${smokeType} src="/smoke.js"></script><body data-result="pending"></body>`;
  const routes = new Map([
    ['/', ['text/html; charset=utf-8', html]],
    ['/bundle.js', ['text/javascript; charset=utf-8', bundle]],
    ['/smoke.js', ['text/javascript; charset=utf-8', smoke]],
    [
      '/reader.css',
      ['text/css; charset=utf-8', fs.readFileSync(path.join(__dirname, '..', 'extension', 'reader.css'))],
    ],
    ...covers.map(({ name, width, height }) => [
      `/${name}.svg`,
      [
        'image/svg+xml',
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="navy"/></svg>`,
      ],
    ]),
  ]);
  const server = http.createServer((req, res) => {
    const route = routes.get(req.url);
    if (req.method !== 'GET' || !route) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': route[0],
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'",
    });
    res.end(route[1]);
  });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'selkokieli-browser-'));
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { stdout } = await run(
      process.env.CHROME_BIN || 'google-chrome',
      [
        '--headless',
        '--disable-background-networking',
        '--no-first-run',
        `--user-data-dir=${profile}`,
        '--dump-dom',
        '--virtual-time-budget=5000',
        `http://127.0.0.1:${server.address().port}/`,
      ],
      { timeout: 20000, maxBuffer: 1024 * 1024 }
    );
    if (!stdout.includes('data-result="pass"')) {
      throw new Error(
        `${kind} bundle failed to parse the offline fixture: ${stdout
          .trim()
          .slice(-250)}`
      );
    }
    process.stdout.write(
      `${kind} bundle: offline parser smoke passed in Chrome\n`
    );
  } finally {
    if (server.listening) server.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

check(process.argv[2]).catch(error => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
