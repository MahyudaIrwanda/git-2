# Model 3D Bersama

Folder ini tempat semua model 3D (GLB) yang dipakai proyek-proyek di
`animasi/`. Model masuk **sekali saja**, sesudah itu proyek mana pun
bisa memakainya lewat `../model/<nama-model>.glb`. Tidak ada download
ZIP lagi.

## Cara memasukkan model baru (dari laptop Mahyuda)

```powershell
Copy-Item D:\model-baru.glb C:\Users\ngahm\git-2\animasi\model\
cd C:\Users\ngahm\git-2
git add animasi\model\model-baru.glb
git commit -m "model baru"
git push
```

Selesai. Muse langsung bisa memakainya di proyek mana pun, dan di
laptop tinggal `git pull` seperti biasa.

Kenapa harus dari laptop? Jalur push Muse hanya bisa file teks,
model GLB itu biner — jadi model selalu masuk sekali lewat commit
dari laptop. Kode scene-nya tetap Muse yang push.

## Model dari internet

Kalau modelnya dari internet dan Muse yang menemukan, Muse yang
menyiapkan link unduhannya di script proyek: saat render pertama
modelnya terunduh otomatis sekali ke folder ini, berikutnya tinggal
pakai.

## Penamaan dan versi

- Nama file huruf kecil pakai tanda hubung: `corvette.glb`,
  `kapal-vasa.glb`, `raka-ronda.glb`.
- Versi baru dari model lama diberi nama baru, jangan menimpa:
  `corvette-v2.glb`. Proyek lama tetap memakai versi lamanya,
  proyek yang mau versi baru diarahkan Muse ke file itu.
- Cantumkan lisensi/atribusi model di bawah ini bila ada.

## Daftar model

| File | Isi | Lisensi |
| --- | --- | --- |
| `corvette.glb` | Corvette Stingray (21 MB) | CC-BY-4.0, Harri3D — atribusi wajib bila dipublikasikan |

Catatan: `corvette.glb` awalnya ter-commit di `balapan-corvette/`
(root repo). Pindahkan sekali ke sini dengan:

```powershell
cd C:\Users\ngahm\git-2
git mv balapan-corvette\corvette.glb animasi\model\corvette.glb
git commit -m "model corvette ke folder bersama"
git push
```
