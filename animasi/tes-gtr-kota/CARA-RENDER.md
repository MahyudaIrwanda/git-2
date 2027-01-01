# Cara render tes GTR di laptop (zero-install)

⚠️ Tes non-komersial saja (GTR CC-BY-NC-SA). Sudah di-push ke git-2 (animasi/tes-gtr-kota/). Mahyuda tinggal `git pull` di D:\ANIMASI lalu jalankan PowerShell di bawah.
Aset besar dikirim sebagai potongan base64 di assets/ dan dirakit otomatis oleh render-laptop.mjs saat pertama jalan.
Tidak perlu npm install: hanya Node bawaan + Chrome terpasang + ffmpeg di PATH.

Isi paket: `index-lite.html`, `scene-lite.js`, `render-laptop.mjs`, `vendor/`,
`assets/kota-veyron-optimized.glb`, `assets/gtr-r34.glb`, `assets/gtr-tes-50detik.mp3`.
Render 1280x720, 30fps, 50 detik = 1500 frame, audio 5 potongan GTR ternormalisasi.
Scene kota berat (~3 jt segitiga + GTR 266 rb): concurrency default 2.

## Preview 20% (10 detik pertama, 300 frame)
```powershell
cd D:\ANIMASI; git pull; cd animasi\tes-gtr-kota
$env:FRAME_START=0; $env:FRAME_END=299; $env:CONCURRENCY=2; $env:OUT="out/preview-20persen.mp4"; node render-laptop.mjs
```

## Full 50 detik (1500 frame)
```powershell
cd D:\ANIMASI; git pull; cd animasi\tes-gtr-kota
$env:FRAME_START=0; $env:FRAME_END=1499; $env:CONCURRENCY=2; $env:OUT="out/tes-gtr-kota.mp4"; node render-laptop.mjs
```
