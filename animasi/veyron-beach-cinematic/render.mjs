// REDLINE UNIVERSE — Veyron Beach Cinematic, render di laptop, ZERO INSTALL.
// Hanya Node bawaan + Chrome terpasang (headless via DevTools Protocol) + ffmpeg.
// TikTok vertikal 1080x1920, 60fps, 50 detik = 3.000 frame.
// Env: FRAME_START (0), FRAME_END (2999), CONCURRENCY (4),
//      OUT (out/veyron-beach-cinematic-tiktok.mp4), ENCODE (1),
//      GL (angle = GPU d3d11; "swiftshader" hanya bila GPU bermasalah),
//      CHROME_PATH (opsional).
// Preview 20%: FRAME_START=0 FRAME_END=599. Full: FRAME_START=0 FRAME_END=2999.
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, copyFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { spawn, spawnSync } from 'child_process';
import path from 'path';
import http from 'http';
import os from 'os';

const FPS = 60, TOTAL = 3000, W = 1080, H = 1920;
const START = parseInt(process.env.FRAME_START ?? '0', 10);
const END = parseInt(process.env.FRAME_END ?? String(TOTAL - 1), 10);
const CONCURRENCY = Math.max(1, parseInt(process.env.CONCURRENCY ?? '4', 10));
const OUT = process.env.OUT ?? 'out/veyron-beach-cinematic-tiktok.mp4';
const ENCODE = (process.env.ENCODE ?? '1') !== '0';
const GL = process.env.GL ?? 'angle';
if (!(START >= 0 && END >= START && END < TOTAL)) {
  console.error(`Range frame tidak valid: ${START}-${END} (total 0-${TOTAL - 1})`);
  process.exit(1);
}

const dir = path.dirname(fileURLToPath(import.meta.url));
// Aset binary dikirim lewat git sebagai base64 (connector push hanya UTF-8).
// Rakit sekali di render pertama; sesudah itu file .glb/.mp3 dipakai langsung.
function rakitDariB64(target, daftarB64) {
  if (existsSync(target)) return;
  const gabung = daftarB64.map(f => readFileSync(f, 'utf8')).join('').replace(/\s/g, '');
  writeFileSync(target, Buffer.from(gabung, 'base64'));
  console.log('Aset dirakit:', path.basename(target));
}
mkdirSync(path.join(dir, 'assets'), { recursive: true });
const partsPantai = readdirSync(path.join(dir, 'assets'))
  .filter(n => n.startsWith('pantai.glb.b64.part')).sort()
  .map(n => path.join(dir, 'assets', n));
rakitDariB64(path.join(dir, 'assets', 'pantai.glb'), partsPantai);
const partsPalm = readdirSync(path.join(dir, 'assets'))
  .filter(n => n.startsWith('palm.glb.b64.part')).sort()
  .map(n => path.join(dir, 'assets', n));
rakitDariB64(path.join(dir, 'assets', 'palm.glb'), partsPalm);
rakitDariB64(path.join(dir, 'audio.mp3'), [path.join(dir, 'audio.mp3.b64')]);
const corvetteTarget = path.join(dir, 'assets', 'corvette.glb');
if (!existsSync(corvetteTarget)) {
  const corvetteBersama = path.join(dir, '..', 'model', 'corvette.glb');
  if (existsSync(corvetteBersama)) { copyFileSync(corvetteBersama, corvetteTarget); console.log('Corvette disalin dari animasi/model/'); }
  else { console.error('corvette.glb tidak ketemu. Pastikan git pull mengambil animasi/model/corvette.glb'); process.exit(1); }
}
const framesDir = path.join(dir, 'frames');
mkdirSync(framesDir, { recursive: true });
mkdirSync(path.dirname(path.join(dir, OUT)), { recursive: true });

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  for (const p of candidates) if (existsSync(p)) return p;
  return null;
}
const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome tidak ketemu. Set env CHROME_PATH ke chrome.exe punyamu.');
  process.exit(1);
}

// Sajikan lewat HTTP lokal: modul ES dari file:// diblokir CORS.
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const file = path.join(dir, rel);
  if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const glArgs = GL === 'swiftshader'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--use-gl=angle', '--use-angle=d3d11'];
const userDataDir = path.join(os.tmpdir(), `veyron-render-${process.pid}`);
const debugPort = 19000 + (process.pid % 2000);
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage',
  '--hide-scrollbars', '--mute-audio', `--window-size=${W},${H}`,
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDataDir}`,
  ...glArgs, 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });
let chromeErr = '';
chrome.stderr.on('data', d => { chromeErr += d; });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let version = null;
for (let i = 0; i < 100 && !version; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    if (r.ok) version = await r.json();
  } catch { /* belum siap */ }
  if (!version) await sleep(200);
}
if (!version) {
  console.error('Chrome headless gagal start:', chromeErr.slice(-2000));
  chrome.kill(); server.close(); process.exit(1);
}
console.log(`chrome: ${version.Browser} | frame ${START}-${END} (${END - START + 1} frame) | concurrency ${CONCURRENCY} | GL=${GL}`);

const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let msgId = 0;
const pending = new Map();
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) rej(new Error(m.error.message)); else res(m.result);
  }
};
function cdp(method, params = {}, sessionId) {
  const id = ++msgId;
  return new Promise((res, rej) => {
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

const t0 = Date.now();
let next = START, done = 0, failed = null;
async function worker(id) {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, sessionId);
  await cdp('Runtime.enable', {}, sessionId);
  await cdp('Emulation.setDeviceMetricsOverride',
    { width: W, height: H, deviceScaleFactor: 1, mobile: false }, sessionId);
  await cdp('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` }, sessionId);
  const deadline = Date.now() + 240000;
  while (true) {
    const r = await cdp('Runtime.evaluate',
      { expression: 'window.__ready', returnByValue: true }, sessionId);
    const v = r.result && r.result.value;
    if (v === true) break;
    if (typeof v === 'string' && v.startsWith('error')) throw new Error('scene: ' + v);
    if (Date.now() > deadline) throw new Error('timeout menunggu scene ready');
    await sleep(250);
  }
  console.log(`[w${id}] scene ready ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  while (!failed) {
    const f = next++;
    if (f > END) break;
    const ev = await cdp('Runtime.evaluate',
      { expression: `window.renderFrame(${f / FPS})`, returnByValue: true }, sessionId);
    if (ev.exceptionDetails) throw new Error('renderFrame: ' + JSON.stringify(ev.exceptionDetails).slice(0, 500));
    const shot = await cdp('Page.captureScreenshot',
      { format: 'jpeg', quality: 92, fromSurface: true }, sessionId);
    writeFileSync(path.join(framesDir, `f${String(f).padStart(4, '0')}.jpg`),
      Buffer.from(shot.data, 'base64'));
    done++;
    if (done % 60 === 0 || done === END - START + 1) {
      const el = (Date.now() - t0) / 1000;
      const eta = done > 0 ? el / done * (END - START + 1 - done) : 0;
      console.log(`frame ${done}/${END - START + 1} | ${el.toFixed(0)}s | ${(done / el).toFixed(2)} frame/detik | sisa ~${(eta / 60).toFixed(1)} menit`);
    }
  }
  await cdp('Target.closeTarget', { targetId }).catch(() => {});
}
try {
  await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));
} catch (e) {
  failed = e.message;
}
ws.close();
chrome.kill();
server.close();
rmSync(userDataDir, { recursive: true, force: true });
if (failed) { console.error('RENDER GAGAL:', failed); process.exit(1); }
console.log(`RENDER_DONE frames=${END - START + 1} seconds=${((Date.now() - t0) / 1000).toFixed(1)}`);

if (ENCODE) {
  const dur = (END - START + 1) / FPS;
  console.log(`encode MP4 -> ${OUT} (${dur.toFixed(2)} detik, audio engine+ambience)...`);
  const ff = spawnSync('ffmpeg', ['-y',
    '-framerate', String(FPS), '-start_number', String(START),
    '-i', path.join(framesDir, 'f%04d.jpg'),
    '-ss', String(START / FPS), '-i', path.join(dir, 'audio.mp3'),
    '-t', String(dur),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
    path.join(dir, OUT)], { stdio: 'inherit' });
  if (ff.error || ff.status !== 0) { console.error('ffmpeg gagal; pastikan ffmpeg ada di PATH'); process.exit(1); }
  console.log('SELESAI:', OUT);
}
