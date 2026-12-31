# Folder Animasi Bersama

Satu folder untuk semua animasi kita. Alat render, model 3D, skill, dan
aset dipakai bersama; tiap proyek punya foldernya sendiri. Tidak ada
download ZIP, tidak ada npm install untuk proyek three.js.

```text
animasi/
  alat/                 render.mjs zero-install + vendor three.js r160
    template-proyek/    titik awal proyek baru (index.html + scene.js)
  model/                model 3D bersama (GLB), sekali commit dipakai semua
  skill/                dokumen SKILL.md animasi kita (teks saja)
  aset/                 tekstur, font, musik, SFX bersama + aturan lisensi
  balapan-corvette/     proyek: balapan Corvette jalan lurus di gang
  <proyek-baru>/        tinggal tambah folder (salin alat/template-proyek)
```

## Mulai dari awal di D:\\ANIMASI

Sekali saja di laptop (clone sparse, hanya folder animasi):

```powershell
cd D:\
git clone --filter=blob:none --sparse https://github.com/MahyudaIrwanda/git-2.git ANIMASI
cd D:\ANIMASI
git sparse-checkout set animasi
```

Sesudah itu rumah animasinya di `D:\ANIMASI\animasi`. Update berikutnya
cukup `git pull` di `D:\ANIMASI`.

## Alur kerja

1. Muse membuat/mengubah proyek di foldernya, lalu push ke repo ini.
2. Mahyuda di laptop: `git pull` sekali di `D:\ANIMASI`.
3. Masuk folder proyek, render preview 20% dulu, tonton.
4. Kalau bagus, render full. Hasil MP4 ada di folder `out/` proyek itu.

Render memakai Node bawaan + Chrome yang sudah terpasang (GPU asli)
+ ffmpeg + python yang sudah ada. Tidak ada langkah install apa pun.

## Contoh: balapan Corvette

Modelnya sekali commit ke folder bersama (bila belum ada):

```powershell
Copy-Item D:\lamborghini-corvette\public\corvette.glb D:\ANIMASI\animasi\model\corvette.glb
cd D:\ANIMASI
git add animasi\model\corvette.glb
git commit -m "model corvette"
git push
```

Preview 20% (frame 0-119 dari 600):

```powershell
cd D:\ANIMASI\animasi\balapan-corvette
$env:FRAME_START=0; $env:FRAME_END=119; $env:CONCURRENCY=4; $env:OUT="out/preview-20persen.mp4"; node ..\alat\render.mjs
```

Full render (frame 0-599):

```powershell
$env:FRAME_START=0; $env:FRAME_END=599; $env:CONCURRENCY=4; $env:OUT="out/balapan-corvette-lurus-20s.mp4"; node ..\alat\render.mjs
```

## Tambah proyek baru

Salin `alat/template-proyek/` menjadi `animasi/<nama-proyek>/`, edit
`scene.js`. Scene memakai alat dan model bersama lewat path relatif:

- three.js: `../alat/vendor/three.module.js` (import map di index.html)
- GLTFLoader: `../alat/vendor/GLTFLoader.js`
- model: `../model/<nama-model>.glb`

Scene wajib menyediakan `window.__ready` (true bila siap) dan
`window.renderFrame(detik)` yang deterministik. Render-nya sama: masuk
folder proyek, `node ..\alat\render.mjs` dengan env
FRAME_START/FRAME_END/OUT. Env lain bila perlu: TOTAL_FRAMES, FPS,
WIDTH, HEIGHT, CONCURRENCY.

## Update / tambah model 3D

Model baru masuk sekali saja, sesudah itu semua proyek bisa pakai.
Lihat `model/README.md`. Singkatnya: salin file GLB ke `animasi\model\`,
commit, push sekali. Versi baru model lama diberi nama baru
(mis. `corvette-v2.glb`) supaya proyek lama tidak berubah tiba-tiba.

## Skill dan aset

- `skill/` dokumen SKILL.md: 3d-stickman, cartoon-audio-short,
  reachmora-2d-longform, animasi-pendek, animation-character-qc-delivery.
- `aset/` tekstur/font/musik/SFX bersama; aturan lisensinya di
  `aset/README.md`.

## Catatan Remotion

Film stickman (Remotion) tetap butuh `node_modules`-nya sendiri, tapi
cukup sekali install di satu folder bersama dan dipakai semua film
Remotion berikutnya — tidak install ulang tiap proyek. Proyek three.js
di folder ini tidak butuh npm sama sekali.

## Yang tidak masuk repo

Repo ini publik: jangan masukkan token, file pribadi, hasil render,
frame mentah, atau `node_modules`.

## Folder lama

`balapan-corvette/` di root repo adalah versi lama sebelum folder
bersama ini. Dibiarkan apa adanya; proyek aktifnya sekarang
`animasi/balapan-corvette/`.
