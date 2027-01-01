# Timeline Tes GTR R34 — Vehicle Test (50 detik, audio modular)

⚠️ Nissan Skyline GT-R R34 C-West: lisensi **CC-BY-NC-SA-4.0** — TES NON-KOMERSIAL SAJA,
jangan masuk episode monetisasi. Kota Veyron asli di-keep, layout tidak diubah.
Suara GTR dipisah Mahyuda per adegan; file original di `BAHAN MOBIL/` TIDAK diubah.

## Inspeksi 5 rekaman (prompt menyebut four; yang ada 5 file)
Analisis envelope RMS + spektral per 0,5 dtk:
- `GTR 1 starter_idle.wav` 8 dtk: starter 0–2, naik/rev 2–5, settle idle 5–6,5, rev 7–8.
- `GTR 2 geber.wav` 10 dtk: idle rendah 1,5–3, burst rev berulang 3,5–10.
- `GTR 3 melaju.wav` 7 dtk: akselerasi naik 0–4,5, sustain kencang 4,5–7.
- `GTR 4 ganti_gigi.wav` 15 dtk: akselerasi + dip ganti gigi di ±3,5–4,5, ±6,5–7,5, ±14,5.
- `GTR 5 ending.wav` 10 dtk: deselerasi menurun, fade ending 8–10.
Tidak ada suara ban/skid terisolasi di kelima file (konten frekuensi tinggi rendah),
jadi skid dibuat sintetis dan dilabeli jelas, bukan diklaim rekaman asli.

## Klip modular editable (`audio/modular/`, WAV 48 kHz stereo)
| Klip | Sumber | Isi |
|---|---|---|
| 01-startup | GTR1 0,0–2,2 | starter + mesin hidup |
| 02-idle | GTR1 5,0–7,0 | idle settle |
| 03-rev | GTR2 3,2–5,8 | geber naik |
| 04-acceleration | GTR3 0,4–6,6 | akselerasi launch |
| 05-gear-shift | GTR4 2,6–7,8 | akselerasi + dip ganti gigi |
| 06-acceleration-2 | GTR4 7,6–14,4 | akselerasi lanjutan |
| 07-deceleration | GTR5 0,0–3,6 | lepas gas/deselerasi |
| 08-ending | GTR5 6,4–10,0 | ending fade |
| 09-rev-blip | GTR2 7,8–9,8 | blip rev |
| 10-tire-skid-synthetic | sintetis | skid ban (bukan rekaman) |

## Assign sesuai perilaku mobil (crossfade equal-power 0,35 dtk, tanpa hard-cut)
| Waktu | Perilaku | Klip |
|---|---|---|
| 00:00–00:02 | starter, diam di garage | 01-startup |
| 00:01,7–00:02,5 | geber sebelum launch | 03-rev |
| 00:02,5–00:09,4 | launch + akselerasi lurus barat | 04-acceleration (pitch 0,94) |
| 00:09,4–00:12,6 | pengereman masuk hairpin | 07-deceleration |
| 00:12,6–00:17,8 | drift hairpin + ganti gigi | 05-gear-shift + skid 13,8–17,8 |
| 00:17,8–00:24,4 | akselerasi menuju S-bend | 06-acceleration-2 |
| 00:24,4–00:27,8 | deselerasi + drift S-bend | 07-deceleration (pitch 1,06) + skid 25,6–29,4 |
| 00:27,8–00:32,8 | keluar S-bend, ganti gigi | 05-gear-shift (pitch 1,04) |
| 00:32,8–00:43,2 | akselerasi lurus/industri | 04 + 06 (pitch 1,03–1,05) |
| 00:43,2–00:48,5 | deselerasi + drift industri, berhenti | 07-deceleration + skid 44,6–48,3 |
| 00:48,5–00:50 | ending idle fade | 08-ending |

Pitch trim 0,94–1,06 adalah aproksimasi RPM/throttle per fase (pipeline render
frame tidak punya audio engine real-time); RPM/throttle/gear terukur di scene
(`window.__vehicle.stateAt`) dan dicatat di QC. Skid hanya di jendela slip drift.

## File gabungan
- `audio/gtr-modular-50detik.wav` = `audio/gtr-tes-50detik.wav`, 50,0 dtk,
  −16,0 LUFS, true peak −4,0 dBTP. MP3 render: `assets/gtr-tes-50detik.mp3`.
- Hak pakai suara: tidak ada metadata lisensi di file — konfirmasi sumber ke
  Mahyuda sebelum publikasi.
