// Render deterministik per frame di GitHub Actions: headless Chromium + three.js
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import http from 'http';

const FPS = 30, DUR = 20, FRAMES = FPS * DUR;
const dir = path.dirname(fileURLToPath(import.meta.url));
mkdirSync(path.join(dir, 'frames'), { recursive: true });

// Sajikan lewat HTTP lokal: modul ES dari file:// diblokir CORS oleh Chromium.
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const file = path.join(dir, rel);
  if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log('static server on port', port);

const t0 = Date.now();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let pageError = null;
page.on('pageerror', e => { pageError = e.message; console.error('PAGE ERROR:', e.message); });
page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
page.on('requestfailed', r => console.error('REQ FAIL:', r.url(), r.failure()?.errorText));
await page.goto(`http://127.0.0.1:${port}/index.html`);
try {
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
} catch (e) {
  console.error('scene tidak ready dalam 30s; pageError=', pageError);
  await browser.close(); server.close(); process.exit(1);
}
console.log('scene ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');

for (let f = 0; f < FRAMES; f++) {
  const t = f / FPS;
  await page.evaluate(tt => window.renderFrame(tt), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  writeFileSync(path.join(dir, 'frames', `f${String(f).padStart(4, '0')}.jpg`), buf);
  if (f % 60 === 0) console.log(`frame ${f}/${FRAMES} t=${t.toFixed(1)}s elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await browser.close();
server.close();
console.log(`RENDER_DONE frames=${FRAMES} seconds=${((Date.now() - t0) / 1000).toFixed(1)}`);
