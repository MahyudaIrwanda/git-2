// Render proyek animasi di laptop (GPU) — ZERO INSTALL, alat bersama.
// Hanya Node bawaan + Chrome yang sudah terpasang (headless via DevTools Protocol)
// + ffmpeg + python yang sudah ada. TIDAK ada npm install / Playwright.
//
// Cara pakai: jalankan DARI folder proyek, contoh:
//   cd animasi\balapan-corvette
//   node ..\alat\render.mjs
// Folder proyek = folder kerja saat ini (harus berisi index.html + scene.js).
// Server HTTP lokal menyajikan folder animasi/ sebagai root, jadi proyek bisa
// memakai ../alat/vendor/... dan ../model/... bersama.
//
// Env: FRAME_START (default 0), FRAME_END (default TOTAL_FRAMES-1),
//      TOTAL_FRAMES (default 600), FPS (default 30),
//      WIDTH (default 1280), HEIGHT (default 720),
//      CONCURRENCY (default 4), OUT (default out/render.mp4),
//      ENCODE (default 1), GL (default angle = GPU asli d3d11;
//      isi "swiftshader" hanya bila GPU bermasalah),
//      CHROME_PATH (opsional, bila Chrome tidak ketemu otomatis).
// Balapan-corvette: preview 20% 30fps FRAME 0-119; full 60fps FRAME 0-1199
// (FPS=60, durasi tetap 20 detik, timing scene berbasis waktu).
// Bila folder proyek punya audio.py, dijalankan dan engine.wav-nya di-encode
// ikut MP4; bila tidak ada, MP4 dibuat tanpa audio.
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'fs';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { spawn, spawnSync } from 'child_process';
import path from 'path';
import http from 'http';
import os from 'os';

const FPS = parseInt(process.env.FPS ?? '30', 10);
const DURATION = parseFloat(process.env.DURATION ?? '20');
// Total frame mengikuti FPS x durasi: preview 30fps=600, full 60fps=1200.
const TOTAL = parseInt(process.env.TOTAL_FRAMES ?? String(Math.round(FPS * DURATION)), 10);
const WIDTH = parseInt(process.env.WIDTH ?? '1280', 10);
const HEIGHT = parseInt(process.env.HEIGHT ?? '720', 10);
const START = parseInt(process.env.FRAME_START ?? '0', 10);
const END = parseInt(process.env.FRAME_END ?? String(TOTAL - 1), 10);
const CONCURRENCY = Math.max(1, parseInt(process.env.CONCURRENCY ?? '4', 10));
const OUT = process.env.OUT ?? 'out/render.mp4';
const ENCODE = (process.env.ENCODE ?? '1') !== '0';
const GL = process.env.GL ?? 'angle';
if (!(START >= 0 && END >= START && END < TOTAL)) {
  console.error(`Range frame tidak valid: ${START}-${END} (total 0-${TOTAL - 1})`);
  process.exit(1);
}
// Folder proyek = folder kerja; folder animasi/ = induknya (root server).
const projectDir = process.cwd();
const animasiDir = path.dirname(projectDir);
const projectName = path.basename(projectDir);
if (!existsSync(path.join(projectDir, 'index.html'))) {
  console.error(`index.html tidak ketemu di ${projectDir}. Jalankan dari folder proyek, contoh: cd animasi\\balapan-corvette lalu node ..\\alat\\render.mjs`);
  process.exit(1);
}
const framesDir = path.join(projectDir, 'frames');
mkdirSync(framesDir, { recursive: true });
mkdirSync(path.dirname(path.join(projectDir, OUT)), { recursive: true });

// --- Cari Chrome/Edge yang sudah terpasang (tanpa install apa pun) ---
function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const win = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  const nix = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const p of [...win, ...nix]) if (existsSync(p)) return p;
  return null;
}
const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome tidak ketemu. Set env CHROME_PATH ke chrome.exe punyamu.');
  process.exit(1);
}

// --- Sajikan folder animasi/ lewat HTTP lokal: modul ES dari file:// diblokir CORS ---
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  const file = path.join(animasiDir, rel);
  if (!file.startsWith(animasiDir) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

// --- Jalankan Chrome headless, ambil endpoint DevTools ---
const glArgs = GL === 'swiftshader'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--use-gl=angle', '--use-angle=d3d11'];
const userDataDir = path.join(os.tmpdir(), `animasi-render-${process.pid}`);
const debugPort = 19000 + (process.pid % 2000);
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage',
  '--hide-scrollbars', '--mute-audio', `--window-size=${WIDTH},${HEIGHT}`,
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
console.log(`proyek: ${projectName} | chrome: ${version.Browser} | static server port ${port} | frame ${START}-${END} (${END - START + 1} frame) | ${WIDTH}x${HEIGHT} | concurrency ${CONCURRENCY} | GL=${GL}`);

// --- Klien CDP minimal di atas WebSocket bawaan Node ---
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
    { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false }, sessionId);
  await cdp('Page.navigate', { url: `http://127.0.0.1:${port}/${projectName}/index.html` }, sessionId);
  const deadline = Date.now() + 180000;
  while (true) {
    const r = await cdp('Runtime.evaluate',
      { expression: 'window.__ready', returnByValue: true }, sessionId);
    const v = r.result && r.result.value;
    if (v === true) break;
    if (typeof v === 'string' && v.startsWith('error')) throw new Error('scene: ' + v);
    if (Date.now() > deadline) throw new Error('timeout menunggu scene ready (cek model di ../model/ sudah ada?)');
    await sleep(250);
  }
  console.log(`[w${id}] scene ready ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  while (!failed) {
    const f = next++;
    if (f > END) break;
    const ev = await cdp('Runtime.evaluate',
      { expression: `window.renderFrame(${f / FPS}, ${FPS})`, returnByValue: true }, sessionId);
    if (ev.exceptionDetails) throw new Error('renderFrame: ' + JSON.stringify(ev.exceptionDetails).slice(0, 500));
    const shot = await cdp('Page.captureScreenshot',
      { format: 'jpeg', quality: 92, fromSurface: true }, sessionId);
    writeFileSync(path.join(framesDir, `f${String(f).padStart(4, '0')}.jpg`),
      Buffer.from(shot.data, 'base64'));
    done++;
    if (done % 30 === 0 || done === END - START + 1) {
      const el = (Date.now() - t0) / 1000;
      console.log(`frame selesai ${done}/${END - START + 1} | ${el.toFixed(1)}s | ${(done / el).toFixed(2)} frame/detik`);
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
server.close();
// Matikan Chrome dan TUNGGU prosesnya benar-benar keluar sebelum hapus
// folder temp-nya. Di Windows, Chrome yang masih jalan mengunci file di
// user-data-dir sehingga rmSync melempar EPERM. Cleanup temp TIDAK BOLEH
// menggagalkan render/encode: semua dibungkus try/catch + retry berjeda,
// dan kegagalan cleanup hanya jadi peringatan.
async function stopChrome() {
  if (chrome.exitCode !== null || chrome.signalCode) return;
  const exited = new Promise(r => chrome.once('exit', r));
  try { chrome.kill(); } catch { /* sudah mati */ }
  const graceful = await Promise.race([exited.then(() => true), sleep(5000).then(() => false)]);
  if (!graceful) {
    // Paksa matikan seluruh pohon proses Chrome (Windows: taskkill /T /F).
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        chrome.kill('SIGKILL');
      }
    } catch { /* abaikan */ }
    await Promise.race([exited, sleep(5000)]);
  }
}
async function cleanupTemp() {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      return;
    } catch (e) {
      if (attempt === 10) {
        console.warn(`peringatan: folder temp Chrome tidak terhapus (${e.code || e.message}): ${userDataDir} — aman diabaikan, render tetap lanjut.`);
        return;
      }
      await sleep(500 * attempt);
    }
  }
}
await stopChrome();
await cleanupTemp();
if (failed) { console.error('RENDER GAGAL:', failed); process.exit(1); }
console.log(`RENDER_DONE frames=${END - START + 1} seconds=${((Date.now() - t0) / 1000).toFixed(1)}`);

if (ENCODE) {
  const dur = (END - START + 1) / FPS;
  const hasAudioPy = existsSync(path.join(projectDir, 'audio.py'));
  const ffArgs = ['-y',
    '-framerate', String(FPS), '-start_number', String(START),
    '-i', path.join(framesDir, 'f%04d.jpg')];
  if (hasAudioPy) {
    const wavPath = path.join(projectDir, 'engine.wav');
    rmSync(wavPath, { force: true });  // anti-cache: audio SELALU dibuat ulang
    console.log('buat audio BARU (audio.py, engine.wav lama dihapus)...');
    let py = spawnSync('python', ['audio.py'], { cwd: projectDir, stdio: 'inherit' });
    if (py.error) py = spawnSync('py', ['audio.py'], { cwd: projectDir, stdio: 'inherit' });
    if (py.error || py.status !== 0) { console.error('audio.py gagal; pastikan Python terpasang'); process.exit(1); }
    if (!existsSync(wavPath)) { console.error('audio.py tidak menghasilkan engine.wav'); process.exit(1); }
    const wavHash = createHash('sha256').update(readFileSync(wavPath)).digest('hex').slice(0, 12);
    console.log(`AUDIO_BARU engine.wav hash=${wavHash} ukuran=${statSync(wavPath).size} dibuat=${statSync(wavPath).mtime.toISOString()}`);
    ffArgs.push('-ss', String(START / FPS), '-i', wavPath);
  }
  ffArgs.push('-t', String(dur),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium');
  if (hasAudioPy) ffArgs.push('-c:a', 'aac', '-b:a', '160k');
  ffArgs.push('-movflags', '+faststart', path.join(projectDir, OUT));
  console.log(`encode MP4 -> ${OUT} (${dur.toFixed(2)} detik)...`);
  const ff = spawnSync('ffmpeg', ffArgs, { stdio: 'inherit' });
  if (ff.error || ff.status !== 0) { console.error('ffmpeg gagal; pastikan ffmpeg ada di PATH'); process.exit(1); }
  console.log('SELESAI:', OUT);
}
