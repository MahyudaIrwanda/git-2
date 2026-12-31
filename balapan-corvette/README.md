# Balapan Corvette Lurus — render di laptop, TANPA install apa pun

Alur anti download-download: Muse push kode ke repo ini, Mahyuda `git pull`
lalu render di laptop. Zero-install: tidak ada `npm install`, tidak ada
Playwright. Yang dipakai hanya yang sudah ada di laptop: Node, Chrome,
ffmpeg, Python.

## Sekali saja: masukkan model mobil ke repo

Model `corvette.glb` (21 MB, biner) tidak bisa di-push Muse, jadi sekali
saja dari laptop. Salin file model yang sudah ada (dari paket ZIP
corvette-lurus-v2) ke folder ini, lalu commit:

```powershell
cd C:\Users\ngahm\git-2
git pull
Copy-Item $HOME\Downloads\corvette-lurus-v2\corvette.glb balapan-corvette\corvette.glb
git add balapan-corvette\corvette.glb
git commit -m "model corvette"
git push
```

Setelah itu modelnya ada di repo selamanya, tidak perlu download lagi.

## Seterusnya: pull lalu render

Preview 20% (frame 0–119):

```powershell
cd C:\Users\ngahm\git-2
git pull
cd balapan-corvette
$env:FRAME_START=0; $env:FRAME_END=119; $env:CONCURRENCY=4; $env:OUT="out/preview-20persen.mp4"; node render.mjs
```

Hasil: `out\preview-20persen.mp4`

Full render (frame 0–599):

```powershell
cd C:\Users\ngahm\git-2\balapan-corvette
$env:FRAME_START=0; $env:FRAME_END=599; $env:CONCURRENCY=4; $env:OUT="out/balapan-corvette-lurus-20s.mp4"; node render.mjs
```

Hasil: `out\balapan-corvette-lurus-20s.mp4` (1280x720, 30fps, 20 detik, ada SFX mesin)

## Catatan

- Render memakai Chrome yang sudah terpasang secara headless (GPU asli, ANGLE d3d11).
- Kalau Chrome tidak ketemu otomatis: `$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"` sebelum perintah render.
- Kalau GPU bermasalah: tambah `$env:GL="swiftshader"` (CPU, jauh lebih lambat).
- Model Corvette: CC-BY-4.0 Harri3D — cantumkan atribusi bila dipublikasikan.
