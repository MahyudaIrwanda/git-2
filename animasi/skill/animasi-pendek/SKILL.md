---
name: animasi-pendek
description: Gunakan saat diminta memadatkan video milik pengguna jadi klip pendek tanpa suara, atau membuat animasi 3D kartun vertikal pendek (9:16) dengan karakter orisinal.
---

# Animasi pendek

Balas dalam bahasa pengguna. Tentukan mode dari permintaan; kalau tidak jelas, tanyakan satu kali.

## Mode 1: potong video
Untuk video buatan pengguna sendiri atau yang sudah diizinkan pembuatnya.
1. Periksa dengan `ffprobe`. Ambil gambar tiap 1-2 detik (`fps=1,tile`) dan lihat adegan serta takarirnya.
2. Pilih bagian yang membentuk cerita: pembuka, masalah, aksi, penutup. Jumlahkan sampai pas durasi target (bawaan 30 detik).
3. `python3 scripts/potong.py input.mp4 hasil.mp4 6-11 41-48 53-61 66-70 79-85`
4. Tambahkan `--ringan` kalau file lambat diputar (percobaan: 6,7 MB jadi 1,7 MB).

Rentang detik di atas hanya contoh. Pilih ulang untuk tiap video.

## Mode 2: animasi 3D orisinal
Video contoh hanya dipakai untuk ritme dan suasana. Karakter, kostum, dan dialog dibuat baru.
1. Salin `scripts/scene.html` dan `scripts/render.py` ke folder kerja, lalu `npm i three@0.160.0`.
2. Ubah cerita di `SUBS`, karakter di `guy(...)`, serta gerak dan kamera di `render(t)`.
3. Pratinjau detik kunci: `python3 render.py 2 6 15.5 24.2`, lalu lihat gambar `pv_*.jpg`.
4. Kirim pratinjau ke pengguna sebelum render penuh.
5. Render: `python3 render.py` menghasilkan `video_30detik.mp4` (720x1280, 30 fps, tanpa audio). Ubah `DUR` untuk durasi lain.

Butuh Python Playwright (Chromium), ffmpeg, dan npm. Versi pertama memakan sekitar 4,5 menit untuk 900 frame.

## Pemeriksaan akhir
- Durasi, resolusi, dan tidak ada stream audio (`ffprobe`).
- Lihat lembar gambar hasil: takarir terbaca, kamera tidak tertutup.

## Masalah yang pernah muncul
- Takarir sangat kecil: urutan font canvas harus `bold 40px Arial`.
- Kamera tertutup kepala karakter: pindahkan kamera atau geser karakter.
- Efek cahaya menutupi tokoh: perkecil dan geser ke samping.
- Hasil bentuk dasar tidak setara model 3D asli. Sampaikan ini di awal, atau minta file `.blend`/`.glb`.
