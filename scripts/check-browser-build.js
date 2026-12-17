const { execFile } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { promisify } = require('util');

const run = promisify(execFile);
const fixture =
  '<!doctype html><title>Offline parser smoke</title><article><h1>Offline parser smoke</h1><p>A useful paragraph of local article content for browser bundle verification without a network request.</p><p>Another full sentence keeps this fixture meaningful for extraction and selector checks.</p></article>';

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
        const result = await parser.parse('https://example.com/smoke', {
          html: ${JSON.stringify(fixture)}, fetchAllPages: false,
        });
        if (result.title !== 'Offline parser smoke' ||
            !result.content.includes('A useful paragraph') ||
            !result.content.includes('Another full sentence')) {
          throw new Error('unexpected parser result');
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
  const html = `<!doctype html><title>Browser parser smoke</title>${extraScript}<script ${smokeType} src="/smoke.js"></script><body data-result="pending"></body>`;
  const routes = new Map([
    ['/', ['text/html; charset=utf-8', html]],
    ['/bundle.js', ['text/javascript; charset=utf-8', bundle]],
    ['/smoke.js', ['text/javascript; charset=utf-8', smoke]],
  ]);
  const server = http.createServer((req, res) => {
    const route = routes.get(req.url);
    if (req.method !== 'GET' || !route) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': route[0],
      'Content-Security-Policy': "default-src 'none'; script-src 'self'",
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
