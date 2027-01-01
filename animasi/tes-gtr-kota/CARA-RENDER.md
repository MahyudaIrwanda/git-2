# Cara render tes GTR di laptop (zero-install)

⚠️ Tes non-komersial saja (GTR CC-BY-NC-SA). Mahyuda tinggal `git pull` di D:\ANIMASI lalu jalankan PowerShell di bawah.
Tidak perlu npm install: hanya Node bawaan + Chrome terpasang + ffmpeg di PATH.

Isi paket: `index-lite.html`, `scene-lite.js`, `render-laptop.mjs`, `vendor/`,
`assets/kota-veyron-optimized.glb`, `assets/gtr-r34.glb`, `assets/gtr-tes-50detik.mp3`,
`assets/npc-car.glb` (mobil NPC Corvette Harri3D CC-BY versi ringan),
`assets/npc-people.glb` (orang NPC pack CC-BY versi ringan). Aset besar dirakit
otomatis dari potongan `.b64.` oleh render-laptop.mjs saat pertama jalan.
NPC biar rame: ~26 mobil parkir tepi jalan + 10 lalu lintas lawan arah pelan +
~150 pejalan/penonton trotoar. Kota asli tidak diubah (di-keep).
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

Push git-2 selesai 2027-01-01: animasi/tes-gtr-kota/ commit terakhir 6241f2b859e783bffddfc1b8bd3a87eb8efdb7f5 (kode 9a1bcb4, aset kota 23 potongan + GTR 7 potongan base64, dirakit otomatis render-laptop.mjs).
