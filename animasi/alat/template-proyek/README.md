# Template Proyek Baru

Salin folder ini menjadi `animasi/<nama-proyek>/`, lalu edit `scene.js`.

- three.js dari alat bersama: import map di `index.html` menunjuk `../alat/vendor/three.module.js`
- Loader model: `../alat/vendor/GLTFLoader.js`
- Model bersama: `../model/<nama-model>.glb`
- Kontrak render: `window.__ready` dan `window.renderFrame(detik)` deterministik
- `audio.py` opsional: dipanggil render.mjs untuk membuat WAV SFX/musik

Render dari folder proyek (preview 20% dulu, lalu full):

```powershell
cd D:\ANIMASI\animasi\<nama-proyek>
$env:FRAME_START=0; $env:FRAME_END=119; $env:CONCURRENCY=4; $env:OUT="out/preview-20persen.mp4"; node ..\alat\render.mjs
```

Tanpa npm install: render memakai Node bawaan + Chrome terpasang + ffmpeg + python.
