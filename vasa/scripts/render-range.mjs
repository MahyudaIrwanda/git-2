// Render satu rentang frame saja (untuk render paralel per potongan, mis. GitHub Actions matrix).
// Pakai (dari folder proyek), semua lewat env:
//   FRAME_START=0 FRAME_END=135 SCALE=1 OUT=out/chunk-0.mp4 FILM_GL=swangle CONCURRENCY=3 \
//     node scripts/render-range.mjs
// FRAME_END inklusif. SCALE default 1 (1920x1080 untuk format 16:9), FILM_GL default "angle"
// (di mesin tanpa GPU pakai "swangle"), CONCURRENCY default 3, FILM_COMP default "Film",
// TEMP_DIR = folder temp (di drive besar / workspace runner).
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const start = Number(process.env.FRAME_START ?? 0);
const end = Number(process.env.FRAME_END ?? NaN);
const scale = Number(process.env.SCALE ?? 1);
const out = process.env.OUT || "out/chunk.mp4";
const concurrency = Number(process.env.CONCURRENCY ?? 3);
const id = process.env.FILM_COMP || "Film";
const gl = process.env.FILM_GL || "angle";
const tmp = process.env.TEMP_DIR || (fs.existsSync("D:/") ? "D:/remotion-tmp" : null);
if (tmp) { fs.mkdirSync(tmp, { recursive: true }); process.env.TEMP = process.env.TMP = tmp; }

if (!Number.isInteger(start) || start < 0) throw new Error(`FRAME_START tidak valid: ${process.env.FRAME_START}`);
if (!Number.isInteger(end) || end < start) throw new Error(`FRAME_END tidak valid: ${process.env.FRAME_END} (harus >= FRAME_START=${start})`);
if (!(scale > 0)) throw new Error(`SCALE tidak valid: ${process.env.SCALE}`);
if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error(`CONCURRENCY tidak valid: ${process.env.CONCURRENCY}`);

// audio musik+SFX disimpan sebagai base64 teks di repo (push connector hanya UTF-8); decode sebelum bundle
const mixMp3 = path.resolve("public/mix.mp3"), mixB64 = path.resolve("public/mix.mp3.b64");
if (!fs.existsSync(mixMp3) && fs.existsSync(mixB64)) {
  fs.mkdirSync(path.dirname(mixMp3), { recursive: true });
  fs.writeFileSync(mixMp3, Buffer.from(fs.readFileSync(mixB64, "utf8").replace(/\s/g, ""), "base64"));
  console.log("mix.mp3 di-decode dari mix.mp3.b64");
}

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, chromiumOptions: { gl } });
const last = Math.min(end, composition.durationInFrames - 1);
console.log(`${id}: ${composition.width}x${composition.height}, frame ${start}-${last} (${last - start + 1} frame), skala ${scale}, gl ${gl}, concurrency ${concurrency} -> ${out}`);

const t0 = Date.now();
let shown = -1;
await renderMedia({
  serveUrl,
  composition,
  codec: "h264",
  crf: 16,
  pixelFormat: "yuv420p",
  scale,
  frameRange: [start, last],
  outputLocation: out,
  muted: false, // chunk membawa segmen audio mix.mp3 (musik+SFX) sesuai rentang frame
  concurrency,
  chromiumOptions: { gl },
  timeoutInMilliseconds: 240000,
  onProgress: ({ progress }) => {
    const pct = Math.floor(progress * 100);
    if (pct >= shown + 10 || pct === 100) {
      shown = pct;
      console.log(`  frame ${start}-${last}: ${pct}% (${((Date.now() - t0) / 60000).toFixed(1)} menit)`);
    }
  },
});
console.log(`selesai frame ${start}-${last} dalam ${((Date.now() - t0) / 60000).toFixed(1)} menit -> ${out}`);
