# Balapan 2 Mobil 3D (three.js)

Animasi 3D 20 detik: dua mobil balap (merah vs biru) di kota neon senja,
kamera sinematik 7 shot, drift, percikan api, asap ban, garis kecepatan,
finish dramatis. Tanpa narasi, hanya SFX mesin sintetis.

Render dilakukan sepenuhnya di **GitHub Actions** (`.github/workflows/render.yml`):
headless Chromium menjalankan scene three.js (`scene.js`, deterministik per
frame), 600 frame 1280x720 @30fps di-encode ffmpeg jadi
`out/balapan-2-mobil-20s.mp4`, di-upload sebagai artifact dan di-commit ke repo.

`vendor/three.module.js` adalah three.js dari kit cartoon-audio-short.
