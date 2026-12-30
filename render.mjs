// Render deterministik per frame di GitHub Actions: headless Chromium + three.js
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const FPS = 30, DUR = 20, FRAMES = FPS * DUR;
const dir = path.dirname(fileURLToPath(import.meta.url));
mkdirSync(path.join(dir, 'frames'), { recursive: true });

const t0 = Date.now();
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => { console.error('PAGE ERROR:', e.message); process.exit(1); });
page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
await page.goto('file://' + path.join(dir, 'index.html'));
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
console.log('scene ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');

for (let f = 0; f < FRAMES; f++) {
  const t = f / FPS;
  await page.evaluate(tt => window.renderFrame(tt), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  writeFileSync(path.join(dir, 'frames', `f${String(f).padStart(4, '0')}.jpg`), buf);
  if (f % 60 === 0) console.log(`frame ${f}/${FRAMES} t=${t.toFixed(1)}s elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await browser.close();
console.log(`RENDER_DONE frames=${FRAMES} seconds=${((Date.now() - t0) / 1000).toFixed(1)}`);
