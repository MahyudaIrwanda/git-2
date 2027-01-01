# Veyron Beach Cinematic — render TikTok vertikal di laptop

Tanpa download ZIP, tanpa npm install. Paket ini datang lewat `git pull`.
Hasil akhir: **1080x1920 (9:16), 60fps, 50 detik, 3.000 frame**, audio
engine + ambience pantai sudah menyatu.

Catatan aset: file binary (jalan pantai, kelapa, audio) dikirim lewat git
sebagai base64 dan dirakit otomatis oleh `render.mjs` pada render pertama.
Corvette diambil dari `animasi/model/corvette.glb` yang sudah ada di repo.

## 1. Ambil paketnya

```powershell
cd D:\ANIMASI
git pull
cd animasi\veyron-beach-cinematic
```

## 2. Preview 20% dulu (frame 0-599, 10 detik pertama)

```powershell
$env:FRAME_START=0; $env:FRAME_END=599; $env:CONCURRENCY=4; $env:OUT="out/preview-20persen.mp4"; node render.mjs
```

Hasil: `out\preview-20persen.mp4`. Nilai dulu gerak kamera, roda, ombak,
dan suaranya. Kalau ada celah, bilang saja, scene diperbaiki sebelum full.

## 3. Full render (frame 0-2999)

```powershell
$env:FRAME_START=0; $env:FRAME_END=2999; $env:CONCURRENCY=4; $env:OUT="out/veyron-beach-cinematic-tiktok.mp4"; node render.mjs
```

Hasil: `out\veyron-beach-cinematic-tiktok.mp4`, siap upload TikTok.

## Estimasi waktu (jujur)

Model jalan pantai berat (1.267 node) + 32 kelapa + Corvette, tapi GPU
laptopmu (GTX 1650) jauh lebih cepat dari mesin Muse. Perkiraan full
3.000 frame di concurrency 4: **sekitar 10-25 menit**. Script mencetak
progres + sisa waktu tiap 60 frame, jadi angka pastinya terlihat di
menit pertama preview. Kalau jauh lebih lambat, berhenti dan kabari,
nanti scene dioptimasi tanpa mengubah tampilan.

## Kalau ada masalah

- Chrome tidak ketemu otomatis:
  `$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"`
  sebelum perintah render.
- GPU bermasalah: tambah `$env:GL="swiftshader"` (CPU, jauh lebih lambat,
  hanya untuk memastikan scene jalan).
- Kirim balik hasil preview/full MP4-nya ke chat untuk dinilai bareng.

## Kredit wajib saat publikasi

- Corvette Stingray: Harri3D, CC-BY-4.0.
- Jalan pantai: buatan Mahyuda sendiri.
- Pohon kelapa: lisensi belum terverifikasi — jangan upload publik sebelum
  sumbernya dicek (perlu link Sketchfab aslinya).
