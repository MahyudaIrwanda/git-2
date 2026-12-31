# Lamborghini vs Ferrari — catatan proyek

## 2026-12-31 pagi: prototipe 4 frame kunci (gerbang frame-dulu)
- Scaffold dari template skill 3d-stickman (format 9:16). `node_modules` symlink ke proyek uji Vasa
  (package.json identik persis, jadi tidak npm install ulang). `scripts/stills.mjs` disalin dari proyek
  uji (sudah ada override `FILM_GL`). SCRIPT.md tidak ditimpa.
- File baru/diubah di `src/videos/film/`:
  - `story.ts` — diganti total: 4 shot x 120 frame (TOTAL 480), set terpisah x=0/100/200/300,
    kamera + DOF per shot. Helper glide/dolly/pushK dipertahankan dari pola template.
  - `sets.ts` — BARU: traktor oranye, mobil sport klasik merah generik, supercar rendah oranye
    gaya Miura generik, banteng kartun, pabrik + papan banteng Canvas2D, kantor Enzo, ladang.
    Badan kendaraan = loft penampang prosedural. Tanpa logo merek persis.
  - `cast.ts` — bagian umum template dipertahankan (Pool/Actor/person/blob/cue/lidAt), adegan Vasa
    dibuang, diganti Ferruccio (stout, cokelat, kumis), Enzo (jas gelap, rambut abu, duduk di kursi
    tinggi), 3 pekerja pabrik.
  - `world.ts` — langit/cahaya/awan/loop tokoh template dipertahankan; set Vasa (kapal/air/dermaga)
    dibuang, diganti `buildSets()`. `harbour.ts` + `ship.ts` dihapus dari proyek.
- Still: `TEMP_DIR=$PWD/tmp FILM_GL=swangle node scripts/stills.mjs out/prototipe/f_ 60,180,300,420 0.5`
  → 540x960, ±70-84 dtk/frame. Tiga putaran: putaran 1 framing terlalu sempit (subjek terpotong),
  putaran 2 kamera dimundurkan + Enzo dinaikkan + papan banteng diturunkan, putaran 3 poles
  (dinding kantor ditinggikan, mobil/banteng digeser masuk frame, matahari shot 4 diatur).
- Hasil: `out/prototipe/f_00060.jpg` (ladang+traktor), `f_00180.jpg` (kantor Enzo),
  `f_00300.jpg` (pabrik banteng), `f_00420.jpg` (supercar oranye), `f_sheet.jpg` contact sheet.

## Kekurangan tersisa (jujur, untuk produksi penuh)
- Siluet banteng di papan pabrik masih terbaca mirip gajah (tanduk kanan terbaca belalai).
- Banteng 3D dari depan moncongnya kotak, terbaca hewan bertanduk tapi belum banteng yang meyakinkan.
- Badan mobil masih slab/kotak (loft faset), belum sehalus kapal Vasa; mobil merah di kantor
  bagian depannya terpotong tepi kanan frame.
- Lengan menunjuk Enzo tertutup meja; ekspresi stern-nya terbaca, gesturnya tidak.
- Kantor terasa panggung terbuka (satu dinding), bukan interior tertutup.
- Pita foreground bawah frame (tanah/lantai/rumput) cukup kosong di keempat shot.
- Bukit latar flat hijau terang, belum ada tekstur/pohon di bukitnya.
- Ini prototipe diam: belum ada animasi gerak, timing VO, shot lain (hook, kopling, 350 GT, penutup),
  dan belum ada audio. Menunggu penilaian Mahyuda + persetujuan naskah + VO sebelum produksi penuh.

## 2026-12-31: revisi detail model mobil (permintaan Mahyuda, standar kapal Vasa)
- Model mobil ditulis ulang di `src/videos/film/cars.ts` (sets.ts mengimpor classicCar/miuraCar/wheel;
  traktor tetap di sets.ts memakai wheel baru). Bodi = smoothLoft Catmull banyak penampang + profil
  membulat 22 titik + normal halus, cat Canvas2D gradasi metalik + pita pantulan bahu, kaca gradasi
  ber-garis pantulan, grille/lensa/plat bertekstur Canvas2D.
- Klasik merah: punuk fender, lampu bulat berbingkai krom + lensa bertekstur, grille oval mesh,
  bumper tube krom + overrider, velg wire 20 jari-jari + cakram/kaliper, ventilasi samping, lis krom,
  garis pintu/kap, spion, wiper, tutup bensin, antena, knalpot kembar, plat.
- Supercar oranye: hidung sangat rendah, bahu belakang lebar, pod lampu bulu mata ber-sirip, mulut
  intake mesh + splitter, intake samping ber-sirip, louver dek/jendela belakang, panel belakang mesh +
  lampu bersegmen + diffuser bersirip + knalpot empat, velg 5-spoke emas, garis karakter, sill.
- Wheel arch = ring gelap + bibir torus warna bodi; roda digeser keluar supaya lingkaran penuh terbaca.
- Sekalian: siluet banteng papan pabrik digambar ulang (menyeruduk, tanduk sabit ke atas), moncong
  banteng 3D membulat, banteng set Miura digeser ke latar supaya tidak menutupi mobil.
- Shot showcase sementara ditambah di story.ts: shot 5 (480-600) supercar 3/4 depan, shot 6 (600-720)
  mobil klasik 3/4 depan; TOTAL 720. Still di out/revisi-mobil/ (180, 300, 420, 540, 660 + sheet),
  skala 0,5 FILM_GL=swangle, 3 putaran perbaikan.
- Kekurangan tersisa: sirip bulu mata supercar di close-up masih terbaca ventilasi hitam di kap
  (lensa tertutup sirip), lampu klasik terbaca setengah lingkaran seperti kelopak, bibir arch agak tebal,
  spion masih lollipop, grille klasik tidak terlihat di sudut showcase (terpotong kanan).

## 2026-12-31: produksi penuh 8 beat / 15 shot, siap render GitHub (workflow existing)
- Arahan Mahyuda: "usahakan vidionya ramai yaa jangan banyak ruang space nya" + "Bisa gk
  digabungin saja? Jangan bikin workflow lagi". Jadi TANPA workflow baru: proyek ini
  menggantikan isi folder `vasa/` di repo MahyudaIrwanda/git-2, memakai ulang
  `.github/workflows/render-vasa.yml` apa adanya (20 potongan x 136 frame, SCALE=1,
  hasil `out/vasa-full-1080p.mp4` — nama hasil tetap, rename saat delivery).
- Durasi pas 2705 frame @30fps = 90,17 dtk, format 9:16 skala 1 = 1080x1920.
- VO dipadatkan 93,16 -> ucapan berakhir 90,05 dtk HANYA dengan memangkas jeda
  (antar beat 0,55->0,38, antar kalimat 0,28->0,19, lead 0,30->0,18), tanpa
  time-stretch, pitch utuh, naskah tidak dipotong. Asli disimpan voice/voice-original.wav
  + words/segments-original.json; words.json/segments.json diperbarui, semua cue mengikuti.
  Beat mulai: 1=0,23 2=3,61 3=16,55 4=27,64 5=40,13 6=45,50 7=62,10 8=78,06.
- 15 shot: hook supercar melesat di belakang Ferruccio (kilat f98) | ladang ramai +
  traktor melintas | Ferrari merah tiba | bengkel mobil di lift bergetar + asap |
  dua kopling mirip + gag koin vs tumpukan uang | kantor menunggu (staf, mesin tik,
  jendela kota) | Enzo BERDIRI di samping meja menunjuk (terbaca, tidak tertutup meja),
  Ferruccio mengecil lalu fist | lelucon traktor -> kamera mundur mengungkap pabrik |
  dua pabrik berhadapan + gerbang merah vs banteng | insinyur pindah gerbang bawa
  langkah | 350 GT kuning keluar gerbang | Miura + Ferruccio/anak banding tinggi 110 cm |
  Miura melesat tracking + penonton + banteng | plaza golden papan banteng raksasa +
  Enzo shrug | penutup supercar meluncur + kerumunan sorak.
- Kepadatan: 7 set berlapis (ladang, bengkel, kantor 3 dinding, pabrik + jalur produksi
  mobil berjalan + crane berputar + perancah, peta dua pabrik, jalan supercar, plaza).
  Kerumunan beraktivitas di semua shot (sorak melompat/bekerja/menonton/berjalan),
  kendaraan bergerak (traktor, mobil merah tiba, mobil lift bergetar, 350 GT, Miura
  melesat 3x), bendera berkibar, burung melintas, awan melayang, debu/asap/daun,
  bunting, ekspresi + gestur cue mengikuti kata.
- Roda menyatu bodi (Batch merged) jadi tidak berputar pisah; gerak dijual translasi +
  bob/pitch + debu + kamera tracking.
- Audio: audio/film_audio.py baru (tema orisinal G mayor pluck/horn/pizzicato, hening
  lelucon 40,0-42,72 + jeda sebelum kutipan, SFX traktor/kopling/pintu kantor/mesin
  tik/pabrik/mesin supercar/sorak/koin). Mix: VO -15,78 LUFS (gain utuh), musik
  -26,73 LUFS terukur setelah ducking (dinormalisasi 8 LU di bawah VO sebelum ducking
  -3 dB), SFX -29,77 (14 LU di bawah VO), mix -15,55 LUFS, -1,30 dBTP, tepat 90,17 dtk.
  public/mix.mp3 (192k) + mix.mp3.b64; scripts/render-range.mjs disalin dari proyek uji
  Vasa (decode b64, chunk tidak muted); Film.tsx <Audio staticFile mix.mp3>.
- QC still skala 0,5 FILM_GL=swangle: out/qc1 (16 frame) -> perbaikan kamera rapat/
  kerumunan masuk frame 9:16/traktor tidak menghalangi 350 GT/tanduk banteng ->
  out/qc2 (11 frame) -> perbaikan posisi Ferruccio/kursi tunggu/tilt kamera -> out/qc3.
  Typecheck bersih. TIDAK render video lokal penuh.
- Kekurangan tersisa (jujur): pita lantai/jalan foreground masih terlihat di beberapa
  shot (tekstur cobble/aspal, bukan kosong polos, tapi tetap ruang bawah); siluet banteng
  papan terbaca banteng bertanduk tapi masih sederhana; bukit latar flat; roda tidak
  berputar pisah; beberapa tokoh latar di tepi frame terpotong sebagian (disengaja
  foreground framing); DOF latar cukup blur di close-up.
