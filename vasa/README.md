# Vasa — uji mesin skill 3d-stickman

Film template Kapal Vasa 1628 (2705 frame, 90,17 detik, 1920x1080 @30fps) dari
skill `3d-stickman`: tokoh stickman 2D berkepala kacang di dunia 3D berwarna,
three.js di dalam Remotion. Revisi 2026-12-31: layar terkembang penuh dengan animasi unfurl, air kartun lebih
rapi + foam lambung, shot lebar lebih dekat, dan musik + SFX sintesis
(`public/mix.mp3.b64`, di-decode render-range.mjs; tanpa voice-over).

Render penuhnya dijalankan paralel di GitHub Actions (workflow `render-vasa.yml`):
20 potongan frame dirender bersamaan (software GL `swangle`, tanpa GPU), lalu
digabung jadi `out/vasa-full-1080p.mp4`.

Render satu potongan manual (dari folder ini, setelah `npm ci`):

```bash
FRAME_START=0 FRAME_END=135 SCALE=1 OUT=out/chunk-0.mp4 FILM_GL=swangle \
  CONCURRENCY=3 node scripts/render-range.mjs
```
