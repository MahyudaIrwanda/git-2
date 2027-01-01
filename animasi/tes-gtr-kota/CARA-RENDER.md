# Cara render tes GTR di laptop (zero-install) — Vehicle Test

⚠️ Tes non-komersial saja (GTR CC-BY-NC-SA). Mahyuda tinggal `git pull` di D:\ANIMASI lalu jalankan PowerShell di bawah.
Tidak perlu npm install: hanya Node bawaan + Chrome terpasang + ffmpeg di PATH.

Isi paket: `index-lite.html`, `scene-lite.js`, `render-laptop.mjs`, `vendor/`,
`assets/kota-veyron-optimized.glb`, `assets/gtr-r34.glb`, `assets/gtr-tes-50detik.mp3`
(audio modular baru: startup/rev/akselerasi/deselerasi/drift skid/ending, crossfade),
`assets/npc-car.glb`, `assets/npc-people.glb`. Aset besar dirakit otomatis dari
potongan `.b64.` oleh render-laptop.mjs saat pertama jalan. Kota asli di-keep.

Vehicle test: profil kinematik terukur (bukan simulasi fisika), puncak ~140 km/jam,
hairpin/S-bend ~60 km/jam dengan pengereman, drift slip + asap/skid hanya saat slip,
steering roda depan + counter-steer, kamera 6 mode (close/chase/front/drift/side/rear)
blend halus, NPC mobil parkir/lalu lintas + pejalan trotoar di luar jalur aktif.
Render 1280x720, 30fps, 50 detik = 1500 frame. Vertikal TikTok nanti saja.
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
