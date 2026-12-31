// Set padat film penuh Lamborghini vs Ferrari: ladang, bengkel kopling, kantor Enzo,
// pabrik banteng, peta dua pabrik, jalan supercar, plaza logo banteng golden.
// Arahan Mahyuda: ramai, minim ruang kosong -> tiap set berlapis foreground/mid/background,
// kendaraan bergerak sebagai grup dinamis (pose dari story.dynPose), bendera berkibar,
// burung melintas. Geometri prosedural + tekstur Canvas2D, tanpa logo merek persis.
import * as THREE from "three";
import { Batch, boxGeo, quad, tri, V, lam, house, prop, Kit } from "./build";
import { ctex, grassHD, planksHD, cobbleHD } from "./paint";
import { LADANG, BENGKEL, KANTOR, PABRIK, PETA, JALAN, PLAZA } from "./story";
import { classicCar, miuraCar, wheel } from "./cars";

const M = (c: string) => lam("set" + c, () => ({ color: c }));
const MD = (c: string) => lam("setD" + c, () => ({ color: c, side: THREE.DoubleSide }));
const DARK = "#33291f", CHROME = "#d8dde2";

type Xf = { m: THREE.Matrix4 };
const xf = (x: number, y: number, z: number, yaw = 0): Xf => ({
  m: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z),
});
const loc = (t: Xf, x: number, y: number, z: number, ry = 0, rz = 0, rx = 0) =>
  new THREE.Matrix4().multiplyMatrices(t.m,
    new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const box = (b: Batch, t: Xf, x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry = 0, rz = 0, rx = 0) =>
  b.add(boxGeo(V(-w / 2, -h / 2, -d / 2), V(w / 2, h / 2, d / 2)), M(c), loc(t, x, y, z, ry, rz, rx));
const cyl = (b: Batch, t: Xf, x: number, y: number, z: number, r1: number, r2: number, h: number, c: string, rx = 0, rz = 0, seg = 18) =>
  b.add(new THREE.CylinderGeometry(r1, r2, h, seg), M(c), loc(t, x, y, z, 0, rz, rx));
const sph = (b: Batch, t: Xf, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string) =>
  b.add(new THREE.SphereGeometry(1, 20, 14).scale(sx, sy, sz), M(c), loc(t, x, y, z));
const loft = (b: Batch, t: Xf, secs: [number, number, number, number][], c: string) => {
  const ring = (s: [number, number, number, number]) => {
    const [x, hw, yb, yt] = s, ym = yb + (yt - yb) * 0.72;
    return [[x, yb, -hw], [x, ym, -hw], [x, yt, -hw * 0.8], [x, yt, hw * 0.8], [x, ym, hw], [x, yb, hw]] as [number, number, number][];
  };
  const rings = secs.map(ring);
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < 6; j++) {
      const a = rings[i][j], bb = rings[i][(j + 1) % 6], cc = rings[i + 1][(j + 1) % 6], d = rings[i + 1][j];
      b.add(quad(V(...a), V(...bb), V(...cc), V(...d)), M(c), t.m);
    }
  for (const [ri, flip] of [[0, true], [rings.length - 1, false]] as [number, boolean][]) {
    const r = rings[ri], cen: [number, number, number] = [r[0][0], (r[0][1] + r[2][1]) / 2, 0];
    for (let j = 0; j < 6; j++) {
      const a = r[j], bb = r[(j + 1) % 6];
      b.add(flip ? tri(V(...cen), V(...bb), V(...a)) : tri(V(...cen), V(...a), V(...bb)), M(c), t.m);
    }
  }
};

/** traktor kartun: roda belakang raksasa, kap panjang, knalpot tegak, jok terbuka */
const tractor = (b: Batch, x: number, z: number, yaw: number, body = "#e07a2c") => {
  const t = xf(x, 0, z, yaw);
  loft(b, t, [[-1.15, 0.42, 0.55, 1.05], [-0.4, 0.46, 0.5, 1.12], [0.7, 0.44, 0.52, 1.1], [1.45, 0.4, 0.55, 1.02], [1.62, 0.36, 0.6, 0.95]], body);
  box(b, t, 1.66, 0.78, 0, 0.1, 0.52, 0.62, "#8a8f96");
  sph(b, t, 1.68, 1.02, -0.3, 0.09, 0.09, 0.09, "#ffe9a8"); sph(b, t, 1.68, 1.02, 0.3, 0.09, 0.09, 0.09, "#ffe9a8");
  cyl(b, t, 0.95, 1.55, -0.28, 0.055, 0.055, 0.95, "#4a4f5a");
  cyl(b, t, 0.95, 2.05, -0.28, 0.09, 0.06, 0.12, "#33373f");
  box(b, t, -0.75, 1.18, 0, 0.62, 0.14, 0.66, "#7a4a2c");
  box(b, t, -1.08, 1.42, 0, 0.12, 0.55, 0.66, "#7a4a2c");
  cyl(b, t, -0.25, 1.32, 0, 0.05, 0.05, 0.6, DARK, 0, 0.7);
  b.add(new THREE.TorusGeometry(0.27, 0.035, 8, 24), M(DARK), loc(t, -0.42, 1.52, 0, 0, 0.7, 0));
  for (const s of [-1, 1]) {
    wheel(b, t, -0.85, s * 0.62, 0.74, 0.34, "#f2c14e");
    wheel(b, t, 1.25, s * 0.52, 0.42, 0.24, "#f2c14e");
    box(b, t, -0.85, 1.52, s * 0.62, 1.35, 0.09, 0.44, body);
    box(b, t, 0.1, 0.42, s * 0.58, 1.5, 0.08, 0.3, "#5a4632");
  }
  box(b, t, -1.45, 0.5, 0, 0.5, 0.12, 0.5, "#5a4632");
};

/** banteng kartun kecil */
const bull = (b: Batch, x: number, z: number, yaw: number, s = 1) => {
  const t = xf(x, 0, z, yaw), hide = "#8a5a3c", dark = "#6a4228";
  sph(b, t, 0, 0.78 * s, 0, 0.72 * s, 0.42 * s, 0.4 * s, hide);
  sph(b, t, 0.45 * s, 0.95 * s, 0, 0.34 * s, 0.34 * s, 0.34 * s, dark);
  sph(b, t, 0.88 * s, 0.72 * s, 0, 0.3 * s, 0.3 * s, 0.28 * s, hide);
  sph(b, t, 1.12 * s, 0.58 * s, 0, 0.2 * s, 0.17 * s, 0.22 * s, "#c99a7a");
  sph(b, t, 1.24 * s, 0.62 * s, -0.11 * s, 0.05 * s, 0.05 * s, 0.05 * s, DARK);
  sph(b, t, 1.24 * s, 0.62 * s, 0.11 * s, 0.05 * s, 0.05 * s, 0.05 * s, DARK);
  sph(b, t, 1.02 * s, 0.84 * s, -0.24 * s, 0.055 * s, 0.055 * s, 0.055 * s, DARK);
  sph(b, t, 1.02 * s, 0.84 * s, 0.24 * s, 0.055 * s, 0.055 * s, 0.055 * s, DARK);
  for (const sd of [-1, 1]) {
    b.add(new THREE.TorusGeometry(0.3 * s, 0.05 * s, 8, 18, Math.PI * 0.85), M("#f2e6cf"),
      loc(t, 0.82 * s, 0.92 * s, sd * 0.3 * s, sd > 0 ? 0 : Math.PI, 0, 0.5));
    sph(b, t, 0.72 * s, 0.78 * s, sd * 0.34 * s, 0.16 * s, 0.07 * s, 0.1 * s, dark);
    cyl(b, t, 0.45 * s, 0.3 * s, sd * 0.24 * s, 0.09 * s, 0.075 * s, 0.62 * s, dark);
    cyl(b, t, -0.5 * s, 0.3 * s, sd * 0.24 * s, 0.1 * s, 0.08 * s, 0.62 * s, dark);
    box(b, t, 0.47 * s, 0.04 * s, sd * 0.24 * s, 0.18 * s, 0.08 * s, 0.16 * s, DARK);
    box(b, t, -0.48 * s, 0.04 * s, sd * 0.24 * s, 0.18 * s, 0.08 * s, 0.16 * s, DARK);
  }
  cyl(b, t, -0.78 * s, 0.62 * s, 0, 0.035 * s, 0.05 * s, 0.65 * s, dark, 0, 0.35);
  sph(b, t, -0.9 * s, 0.3 * s, 0, 0.09 * s, 0.13 * s, 0.09 * s, DARK);
};

/** papan banteng emas di perisai gelap (Canvas2D, bukan logo merek persis) */
const bullSignTex = () => ctex("bullSign", 512, 512, (g) => {
  g.fillStyle = "#23202a"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#e8bc4c"; g.lineWidth = 14; g.strokeRect(26, 26, 460, 460);
  g.fillStyle = "#e8bc4c"; g.strokeStyle = "#e8bc4c"; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath();
  g.moveTo(96, 236);
  g.quadraticCurveTo(150, 176, 238, 168);
  g.quadraticCurveTo(316, 160, 356, 196);
  g.quadraticCurveTo(404, 224, 414, 272);
  g.quadraticCurveTo(438, 318, 424, 356);
  g.quadraticCurveTo(396, 380, 366, 362);
  g.quadraticCurveTo(348, 330, 330, 344);
  g.quadraticCurveTo(250, 372, 168, 356);
  g.quadraticCurveTo(104, 344, 96, 236);
  g.closePath(); g.fill();
  g.lineWidth = 26;
  g.beginPath(); g.moveTo(386, 222); g.quadraticCurveTo(330, 196, 292, 118); g.stroke();
  g.lineWidth = 26;
  g.beginPath(); g.moveTo(424, 230); g.quadraticCurveTo(478, 196, 468, 104); g.stroke();
  g.lineWidth = 30;
  g.beginPath(); g.moveTo(150, 340); g.lineTo(128, 448); g.stroke();
  g.beginPath(); g.moveTo(212, 352); g.lineTo(226, 448); g.stroke();
  g.beginPath(); g.moveTo(316, 348); g.lineTo(292, 448); g.stroke();
  g.beginPath(); g.moveTo(362, 336); g.lineTo(386, 438); g.stroke();
  g.lineWidth = 18;
  g.beginPath(); g.moveTo(100, 248); g.quadraticCurveTo(58, 300, 76, 392); g.stroke();
  g.beginPath(); g.ellipse(78, 408, 16, 26, 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#23202a";
  g.beginPath(); g.ellipse(392, 272, 10, 13, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(418, 338, 9, 7, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#23202a"; g.lineWidth = 9;
  g.beginPath(); g.moveTo(372, 248); g.lineTo(406, 260); g.stroke();
});
const carPaintTex = () => ctex("carPaint", 640, 400, (g) => {
  g.fillStyle = "#b8d0ec"; g.fillRect(0, 0, 640, 400);
  g.fillStyle = "#77aa60"; g.fillRect(0, 300, 640, 100);
  g.fillStyle = "#c22e24";
  g.beginPath(); g.moveTo(70, 292); g.quadraticCurveTo(90, 238, 210, 228); g.quadraticCurveTo(280, 168, 380, 172);
  g.quadraticCurveTo(480, 178, 540, 232); g.quadraticCurveTo(585, 248, 578, 292); g.closePath(); g.fill();
  g.fillStyle = "#274b5e";
  g.beginPath(); g.moveTo(262, 224); g.quadraticCurveTo(310, 182, 378, 184); g.quadraticCurveTo(440, 188, 478, 224); g.closePath(); g.fill();
  g.fillStyle = "#26232a";
  for (const x of [165, 478]) { g.beginPath(); g.arc(x, 296, 42, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#d8dde2";
  for (const x of [165, 478]) { g.beginPath(); g.arc(x, 296, 20, 0, Math.PI * 2); g.fill(); }
});
/** pemandangan kota Italia di jendela kantor */
const cityTex = () => ctex("cityWin", 640, 480, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 480);
  gr.addColorStop(0, "#7fb2e8"); gr.addColorStop(0.6, "#cfe3f5"); gr.addColorStop(1, "#f2e3c2");
  g.fillStyle = gr; g.fillRect(0, 0, 640, 480);
  g.fillStyle = "#8fae7a"; g.beginPath(); g.moveTo(0, 330);
  g.quadraticCurveTo(180, 250, 360, 315); g.quadraticCurveTo(520, 365, 640, 300); g.lineTo(640, 480); g.lineTo(0, 480); g.fill();
  const cols = ["#ecd9ae", "#e2b8a0", "#d8a95f", "#c47a5c", "#efdcb8"];
  for (let i = 0; i < 26; i++) {
    const x = r() * 600, h = 45 + r() * 95, w = 34 + r() * 40, y = 480 - h - r() * 40;
    g.fillStyle = cols[i % 5]; g.fillRect(x, y, w, h + 60);
    g.fillStyle = "#b8644f"; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + w / 2, y - 18); g.lineTo(x + w + 4, y); g.fill();
    g.fillStyle = "#3a4a5a";
    for (let wy = y + 14; wy < y + h - 8; wy += 24) for (let wx = x + 7; wx < x + w - 8; wx += 16) g.fillRect(wx, wy, 8, 12);
  }
  g.fillStyle = "#a85a44"; g.fillRect(468, 150, 34, 220); // menara lonceng
  g.fillStyle = "#7a4a2c"; g.beginPath(); g.moveTo(458, 150); g.lineTo(485, 104); g.lineTo(512, 150); g.fill();
  g.fillStyle = "#f3ecd8"; g.beginPath(); g.arc(485, 190, 13, 0, 7); g.fill();
});

const ground = (b: Batch, cx: number, cz: number, w: number, d: number, tex: THREE.Texture, tile = 14) => {
  const m = lam("gnd" + (tex as unknown as { uuid: string }).uuid + tile, () => ({ map: tex }));
  b.add(quad(V(cx - w / 2, 0, cz + d / 2), V(cx + w / 2, 0, cz + d / 2), V(cx + w / 2, 0, cz - d / 2), V(cx - w / 2, 0, cz - d / 2), w / tile, d / tile), m);
};
const hill = (b: Batch, x: number, z: number, r: number, h: number, c: string) => {
  sph(b, xf(x, 0, z), 0, -r + h, 0, r, r, r * 0.7, c);
};
const road = (b: Batch, cx: number, cz: number, len: number, w: number, yaw = 0) => {
  const t = xf(cx, 0, cz, yaw);
  box(b, t, 0, 0.02, 0, len, 0.05, w, "#4a4a52");
  for (let x = -len / 2 + 1; x < len / 2 - 0.5; x += 2.2) box(b, t, x, 0.055, 0, 1.1, 0.02, 0.16, "#f4efe2");
  box(b, t, 0, 0.045, w / 2 - 0.12, len, 0.02, 0.14, "#e8bc4c");
  box(b, t, 0, 0.045, -w / 2 + 0.12, len, 0.02, 0.14, "#e8bc4c");
};
const trees = (b: Batch, kit: Kit, cx: number, list: [number, number, number, string][]) => {
  for (const [x, z, h, n] of list) prop(b, kit, n, cx + x, 0, z, h);
};
const fence = (b: Batch, cx: number, z: number, x0: number, x1: number) => {
  const t = xf(cx, 0, 0);
  for (let x = x0; x <= x1; x += 1.55) box(b, t, x, 0.48, z, 0.12, 0.96, 0.12, "#8a5a3c");
  box(b, t, (x0 + x1) / 2, 0.76, z, x1 - x0, 0.09, 0.09, "#8a5a3c");
  box(b, t, (x0 + x1) / 2, 0.4, z, x1 - x0, 0.09, 0.09, "#8a5a3c");
};
const hay = (b: Batch, cx: number, list: [number, number][]) => {
  for (const [x, z] of list) cyl(b, xf(cx, 0, 0), x, 0.55, z, 0.55, 0.55, 0.9, "#e3c268", Math.PI / 2, 0, 16);
};
const crates = (b: Batch, cx: number, list: [number, number, number, string][]) => {
  for (const [x, z, s, c] of list) {
    box(b, xf(cx, 0, 0), x, s / 2, z, s, s, s, c, x * 0.7);
    box(b, xf(cx, 0, 0), x + s * 0.2, s * 1.35, z - s * 0.1, s * 0.7, s * 0.7, s * 0.7, c, x);
  }
};
const barrels = (b: Batch, cx: number, list: [number, number, string][]) => {
  for (const [x, z, c] of list) {
    cyl(b, xf(cx, 0, 0), x, 0.45, z, 0.34, 0.3, 0.9, c);
    cyl(b, xf(cx, 0, 0), x, 0.72, z, 0.355, 0.355, 0.07, "#4a4f5a");
    cyl(b, xf(cx, 0, 0), x, 0.2, z, 0.345, 0.345, 0.07, "#4a4f5a");
  }
};
const tireStack = (b: Batch, cx: number, x: number, z: number, n: number) => {
  for (let i = 0; i < n; i++)
    b.add(new THREE.TorusGeometry(0.34, 0.15, 10, 24), M("#26232a"), loc(xf(cx, 0, 0), x, 0.16 + i * 0.3, z, 0, 0, Math.PI / 2));
};
const lampPost = (b: Batch, cx: number, x: number, z: number) => {
  const t = xf(cx, 0, 0);
  cyl(b, t, x, 1.9, z, 0.05, 0.07, 3.8, "#33373f");
  sph(b, t, x, 3.95, z, 0.17, 0.2, 0.17, "#ffe9a8");
  cyl(b, t, x, 4.18, z, 0.02, 0.24, 0.16, "#33373f");
};
/** untaian bendera segitiga warna-warni di antara dua tiang (statis, mengisi bagian atas frame) */
const bunting = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
  const cols = ["#c22e24", "#f2c14e", "#3f6fb5", "#2f9a5a", "#f08a1d", "#e8e2d4"];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, sag = Math.sin(u * Math.PI) * 0.55;
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - sag, z = z0 + (z1 - z0) * u;
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);
    b.add(tri(V(-0.15, 0, 0), V(0.15, 0, 0), V(0, -0.33, 0)), MD(cols[i % 6]), loc(xf(x, y, z, yaw), 0, 0, 0));
  }
};

/** pabrik: badan + atap gergaji + jendela grid + gerbang + cerobong (+ papan banteng opsional) */
const factory = (b: Batch, x: number, z: number, yaw: number, w: number, h: number, wall: string, roof: string, sign: boolean, extras: THREE.Object3D[]) => {
  const t = xf(x, 0, z, yaw), d = w * 0.55;
  box(b, t, 0, h / 2, 0, w, h, d, wall);
  for (let i = 0; i < 4; i++) box(b, t, -w / 2 + (i + 0.5) * (w / 4), h + 0.55, 0, w / 4 + 0.15, 0.18, d + 0.5, roof);
  for (let i = 0; i < 4; i++) box(b, t, -w / 2 + (i + 1) * (w / 4), h + 0.28, 0, 0.18, 1.1, d, wall);
  for (let r2 = 0; r2 < 2; r2++) for (let i = 0; i < 6; i++)
    box(b, t, -w / 2 + 1.1 + i * ((w - 2.2) / 5), 1.6 + r2 * (h * 0.42), d / 2 + 0.04, 1.05, 1.25, 0.08, "#2f5f6a");
  box(b, t, 0, 1.35, d / 2 + 0.05, 2.5, 2.7, 0.1, "#4a4f5a");
  box(b, t, 0, 2.85, d / 2 + 0.06, 2.7, 0.3, 0.1, "#33373f");
  for (let i = 0; i < 5; i++) box(b, t, 0, 0.35 + i * 0.52, d / 2 + 0.09, 2.5, 0.07, 0.04, "#33373f");
  cyl(b, t, w / 2 - 1.2, h + 1.9, -d / 4, 0.55, 0.7, 4.6, "#b5653f");
  cyl(b, t, w / 2 - 1.2, h + 4.25, -d / 4, 0.62, 0.58, 0.35, "#8c4a34");
  if (sign) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), lam("papanBanteng", () => ({ map: bullSignTex() })));
    s.position.copy(V(0, h + 1.8, d / 2 + 0.32).applyMatrix4(t.m)); s.rotation.y = yaw;
    extras.push(s);
    box(b, t, -0.9, h + 0.55, d / 2 + 0.28, 0.16, 1.5, 0.16, "#4a4f5a");
    box(b, t, 0.9, h + 0.55, d / 2 + 0.28, 0.16, 1.5, 0.16, "#4a4f5a");
  }
};

// ---------------- registry dinamis ----------------
export type Dyn = Map<string, THREE.Group>;
let flagN = 0, birdN = 0;
const dynVehicle = (root: THREE.Group, dyn: Dyn, name: string, build: (b: Batch) => void) => {
  const b = new Batch(), g = new THREE.Group();
  build(b); b.build(g); root.add(g); dyn.set(name, g);
};
const flag = (root: THREE.Group, dyn: Dyn, b: Batch, x: number, z: number, h: number, col: string) => {
  cyl(b, xf(0, 0, 0), x, h / 2, z, 0.035, 0.05, h, "#5a4632");
  sph(b, xf(0, 0, 0), x, h + 0.07, z, 0.07, 0.07, 0.07, "#e8bc4c");
  const g = new THREE.Group(); g.position.set(x, h - 0.32, z);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.62, 6, 1), MD(col));
  cloth.position.x = 0.6; cloth.castShadow = true; g.add(cloth);
  root.add(g); dyn.set("flag" + flagN++, g);
};
const bird = (root: THREE.Group, dyn: Dyn) => {
  const g = new THREE.Group(), b = new Batch(), t = xf(0, 0, 0);
  sph(b, t, 0, 0, 0, 0.16, 0.11, 0.11, "#3a4a6a");
  sph(b, t, 0.17, 0.05, 0, 0.09, 0.09, 0.09, "#e8e2d4");
  for (const s of [-1, 1]) b.add(tri(V(0.05, 0.04, s * 0.05), V(-0.12, 0.04, s * 0.06), V(-0.02, 0.22, s * 0.55)), MD("#3a4a6a"), t.m);
  b.build(g, false); root.add(g); dyn.set("bird" + birdN++, g);
};

// ---------------- set ladang Italia ----------------
const setLadang = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = LADANG, t = xf(cx, 0, 0);
  ground(b, cx, -26, 240, 150, grassHD(), 16);
  for (let i = 0; i < 8; i++) // petak ladang bergaris + baris tanaman
    box(b, t, -18 + i * 5.2, 0.06, -16, 4.6, 0.12, 20, i % 2 ? "#74ad4c" : "#9cbd52");
  for (let i = 0; i < 26; i++) sph(b, t, -7 + (i % 13) * 1.15, 0.28, -6.5 - Math.floor(i / 13) * 1.6, 0.34, 0.3, 0.34, i % 2 ? "#5d9a44" : "#74ad4c");
  box(b, t, 0, 0.04, 4.1, 34, 0.08, 1.8, "#c9a86a"); // jalan tanah foreground
  for (let x = -14; x < 15; x += 2.4) sph(b, t, x, 0.05, 4.35, 0.4, 0.12, 0.3, "#b89a5e");
  hill(b, cx - 30, -46, 40, 12, "#6fa35c"); hill(b, cx + 28, -50, 46, 15, "#5f9450"); hill(b, cx - 2, -64, 54, 18, "#77aa60");
  for (let i = 0; i < 14; i++) prop(b, kit, i % 2 ? "tree_cone" : "tree_oak", cx - 26 + i * 4.1, 2.2 + (i % 3), -38 - (i % 4) * 3, 5 + (i % 3) * 1.6);
  house(b, cx - 11.5, -15, 0.22, 8, 6, 4.6, 0, 0);
  house(b, cx + 12.5, -17, -0.3, 7, 5.5, 4.2, 3, 0);
  house(b, cx + 4.5, -21, 0.1, 6, 5, 3.8, 5, 0);
  // gudang traktor kiri tengah + traktor parkir berderet
  box(b, t, -7.6, 1.7, -8.5, 6.4, 3.4, 4.4, "#c47a5c");
  box(b, t, -7.6, 3.75, -8.5, 7.0, 0.35, 5.0, "#8f3a2e", 0, 0, 0.06);
  box(b, t, -7.6, 1.25, -6.25, 4.6, 2.5, 0.12, "#4a3426");
  tractor(b, cx - 5.2, -5.4, 0.35, "#3f6fb5");
  tractor(b, cx + 6.4, -5.8, -0.4, "#2f9a5a");
  tractor(b, cx + 8.9, -3.2, 0.9, "#e07a2c");
  trees(b, kit, cx, [[-5.6, -3.2, 7, "tree_cone"], [6.2, -4.4, 8, "tree_cone"], [-9.5, -10, 6, "tree_oak"],
    [10.5, -11, 7, "tree_oak"], [-3.4, -8.6, 5.5, "tree_oak"], [3.8, -9.4, 6, "tree_cone"],
    [-7.8, 0.6, 5, "tree_cone"], [8.2, 1.4, 5.5, "tree_oak"]]);
  fence(b, cx, -1.9, -8.6, -3.4); fence(b, cx, -1.9, 4.2, 9.4);
  hay(b, cx, [[-4.4, 1.9], [5.4, 2.2], [-6.2, -2.9], [7.6, -1.4]]);
  crates(b, cx, [[-3.9, 3.1, 0.8, "#a8744a"], [6.8, 3.3, 0.7, "#8a5a3c"]]);
  barrels(b, cx, [[-4.7, 2.9, "#3f6fb5"], [7.5, 3.0, "#c22e24"]]);
  bunting(b, cx - 5.6, 5.6, -3.2, cx + 6.2, 6.2, -4.4);
  flag(root, dyn, b, cx - 6.4, -6.2, 5.2, "#2f9a5a");
  flag(root, dyn, b, cx + 7.4, -6.6, 5.2, "#f2c14e");
  b.build(root);
  dynVehicle(root, dyn, "tractorLadang", (bb) => tractor(bb, 0, 0, 0));
  dynVehicle(root, dyn, "classicLadang", (bb) => classicCar(bb, 0, 0, 0));
};

// ---------------- set bengkel kopling ----------------
const clutchDisc = (b: Batch, cx: number, x: number, y: number, z: number, r: number, face: string) => {
  const t = xf(cx, 0, 0);
  cyl(b, t, x, y, z, r, r, 0.09, "#8a8f96", Math.PI / 2, 0, 36);
  cyl(b, t, x, y, z + 0.06, r * 0.82, r * 0.82, 0.05, face, Math.PI / 2, 0, 36);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cyl(b, t, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, z + 0.1, r * 0.13, r * 0.13, 0.06, "#4a4f5a", Math.PI / 2, 0, 14);
  }
  cyl(b, t, x, y, z + 0.1, r * 0.2, r * 0.2, 0.08, "#33373f", Math.PI / 2, 0, 20);
};
const setBengkel = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = BENGKEL, t = xf(cx, 0, 0), extras: THREE.Object3D[] = [];
  ground(b, cx, -20, 160, 110, grassHD(), 16);
  hill(b, cx - 26, -44, 40, 12, "#6fa35c"); hill(b, cx + 28, -48, 44, 14, "#5f9450");
  b.add(boxGeo(V(cx - 7.2, -0.04, -5.2), V(cx + 7.2, 0.05, 7.6), 3), lam("bengkelLantai", () => ({ map: cobbleHD() })));
  box(b, t, 0, 3.6, -5.2, 14.6, 7.2, 0.35, "#e2c49a");            // dinding belakang
  box(b, t, 0, 0.8, -5.0, 14.6, 1.6, 0.1, "#8c4a34");
  box(b, t, -7.2, 3.2, -1.2, 0.35, 6.4, 8.4, "#ecd9ae");          // dinding samping
  box(b, t, 7.2, 3.2, -1.2, 0.35, 6.4, 8.4, "#ecd9ae");
  box(b, t, 0, 6.9, -1.6, 14.8, 0.4, 8.2, "#8f3a2e");             // balok atap depan
  for (let i = 0; i < 6; i++) box(b, t, -6 + i * 2.4, 6.35, -4.9, 0.22, 0.9, 0.22, "#7a4a2c");
  for (const wx of [-4.6, 0, 4.6]) {                              // jendela grid tinggi
    box(b, t, wx, 4.9, -5.0, 2.6, 2.2, 0.1, "#a8cdea");
    for (let i = -1; i <= 1; i++) box(b, t, wx + i * 0.85, 4.9, -4.94, 0.09, 2.2, 0.06, "#5a3b2a");
    box(b, t, wx, 4.9, -4.94, 2.6, 0.09, 0.06, "#5a3b2a");
  }
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.45), lam("posterMobil", () => ({ map: carPaintTex() })));
  poster.position.set(cx - 5.9, 3.1, -4.98); extras.push(poster);
  box(b, t, -5.9, 3.1, -5.04, 2.5, 1.65, 0.06, "#5a3b2a");
  // lift dua tiang + lengan di bawah mobil
  for (const s of [-1, 1]) {
    box(b, t, 0.7 + s * 1.85, 2.0, -0.9, 0.34, 4.0, 0.4, "#c22e24");
    box(b, t, 0.7 + s * 1.1, 0.78, -0.9, 1.5, 0.14, 0.3, "#4a4f5a", s * 0.25);
    box(b, t, 0.7 + s * 1.85, 4.15, -0.9, 0.44, 0.3, 0.5, "#8f1f16");
  }
  box(b, t, 0.7, 4.32, -0.9, 4.1, 0.22, 0.3, "#4a4f5a");
  // meja kerja + peralatan kiri, lemari perkakas kanan
  box(b, t, -4.9, 0.95, -3.4, 3.4, 0.14, 1.1, "#7a4a2c");
  for (const dx of [-6.3, -3.5]) box(b, t, dx, 0.45, -3.4, 0.16, 0.9, 0.9, "#5a4632");
  for (let i = 0; i < 7; i++) box(b, t, -6.2 + i * 0.44, 1.12, -3.55 + (i % 2) * 0.3, 0.3, 0.16, 0.22,
    ["#c22e24", "#f2c14e", "#3f6fb5", "#8a8f96"][i % 4], i * 0.4);
  box(b, t, 5.3, 1.5, -4.2, 2.2, 3.0, 0.8, "#c22e24");
  for (let r2 = 0; r2 < 5; r2++) box(b, t, 5.3, 0.45 + r2 * 0.55, -3.78, 1.9, 0.08, 0.06, CHROME);
  // rak suku cadang + ban + drum memenuhi sisi
  box(b, t, -6.55, 1.6, -0.6, 0.7, 3.2, 3.6, "#5f3d24");
  for (let r2 = 0; r2 < 4; r2++) for (let i = 0; i < 4; i++)
    box(b, t, -6.15, 0.55 + r2 * 0.78, -1.95 + i * 0.9, 0.34, 0.5, 0.6, ["#3f6fb5", "#e07a2c", "#2f9a5a", "#f2c14e"][(i + r2) % 4]);
  tireStack(b, cx, 4.6, 1.6, 4); tireStack(b, cx, 5.6, 0.4, 3); tireStack(b, cx, -5.9, 2.6, 3);
  barrels(b, cx, [[6.2, -2.6, "#3f6fb5"], [5.5, -3.3, "#e07a2c"], [-6.3, -3.9, "#2f9a5a"]]);
  crates(b, cx, [[-4.2, 3.4, 0.85, "#a8744a"], [4.9, 3.6, 0.75, "#8a5a3c"]]);
  tractor(b, cx - 5.6, -4.3, 0.5, "#3f6fb5"); // traktor kecil di pojok bengkel
  // lampu gantung
  for (const lx of [-3.6, 0.7, 4.6]) {
    cyl(b, t, lx, 6.2, -0.8, 0.03, 0.03, 1.1, "#33373f");
    cyl(b, t, lx, 5.6, -0.8, 0.12, 0.42, 0.36, "#2f6a43");
    sph(b, t, lx, 5.42, -0.8, 0.13, 0.13, 0.13, "#ffe9a8");
  }
  // dudukan dua cakram kopling BESAR foreground kiri (gag perbandingan)
  box(b, t, -2.75, 0.5, 2.35, 2.3, 0.14, 0.7, "#5a4632");
  for (const dx of [-3.7, -1.8]) box(b, t, dx, 0.25, 2.35, 0.14, 0.5, 0.6, "#4a3426");
  clutchDisc(b, cx, -3.35, 1.25, 2.35, 0.52, "#c22e24");
  clutchDisc(b, cx, -2.15, 1.25, 2.35, 0.52, "#e07a2c");
  // meja koin: tumpukan kecil vs tumpukan uang tinggi (gag harga)
  box(b, t, 3.1, 0.55, 2.7, 1.9, 0.12, 0.8, "#7a4a2c");
  for (const dx of [2.35, 3.85]) box(b, t, dx, 0.27, 2.7, 0.14, 0.55, 0.7, "#5a4632");
  for (let i = 0; i < 3; i++) cyl(b, t, 2.55, 0.65 + i * 0.07, 2.7, 0.17, 0.17, 0.06, "#e8bc4c", 0, 0, 20);
  for (let i = 0; i < 9; i++) box(b, t, 3.55, 0.66 + i * 0.09, 2.7, 0.62, 0.08, 0.34, i % 2 ? "#2f9a5a" : "#7ab648", (i % 3 - 1) * 0.12);
  trees(b, kit, cx, [[-10.5, -6, 8, "tree_cone"], [10.5, -6, 8.5, "tree_cone"], [-9, 1.5, 6, "tree_oak"], [9.2, 2, 6.5, "tree_oak"]]);
  b.build(root);
  for (const o of extras) root.add(o);
  dynVehicle(root, dyn, "classicBengkel", (bb) => classicCar(bb, 0, 0, 0));
};

// ---------------- set kantor Enzo ----------------
const setKantor = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = KANTOR, t = xf(cx, 0, 0), extras: THREE.Object3D[] = [];
  ground(b, cx, -20, 160, 110, grassHD(), 16);
  hill(b, cx - 26, -44, 40, 12, "#6fa35c"); hill(b, cx + 28, -48, 44, 14, "#5f9450");
  b.add(boxGeo(V(cx - 7.4, -0.04, -5.0), V(cx + 7.4, 0.04, 8.4), 3), lam("kantorLantai", () => ({ map: planksHD() })));
  box(b, t, -0.3, 0.07, 0.6, 7.6, 0.05, 5.4, "#8c2f35");
  box(b, t, -0.3, 0.1, 0.6, 7.0, 0.02, 4.8, "#a83a40");
  box(b, t, 0, 4.4, -5.0, 15, 8.8, 0.35, "#ecd9ae");               // dinding belakang tinggi
  box(b, t, 0, 0.8, -4.8, 15, 1.6, 0.1, "#7a4a2c");
  box(b, t, -7.4, 3.8, -0.8, 0.35, 7.6, 8.8, "#e8d3a4");           // dinding samping (bukan panggung 1 dinding)
  box(b, t, 7.4, 3.8, -0.8, 0.35, 7.6, 8.8, "#e8d3a4");
  box(b, t, 0, 7.55, -1.2, 15, 0.45, 8.4, "#7a4a2c");              // balok langit-langit
  // jendela besar kiri: pemandangan kota
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.1), lam("jendelaKota", () => ({ map: cityTex() })));
  win.position.set(cx - 3.6, 3.55, -4.8); extras.push(win);
  for (const dx of [-5.55, -3.6, -1.65]) box(b, t, dx, 3.55, -4.74, 0.15, 3.25, 0.1, "#5a3b2a");
  box(b, t, -3.6, 5.15, -4.74, 4.05, 0.15, 0.1, "#5a3b2a");
  box(b, t, -3.6, 3.55, -4.74, 4.05, 0.1, 0.1, "#5a3b2a");
  box(b, t, -3.6, 1.93, -4.74, 4.05, 0.15, 0.1, "#5a3b2a");
  // lukisan mobil kanan + jam dinding + rak buku
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.7), lam("lukisanMobil", () => ({ map: carPaintTex() })));
  paint.position.set(cx + 3.4, 3.8, -4.8); extras.push(paint);
  box(b, t, 3.4, 3.8, -4.87, 2.92, 1.92, 0.07, "#5a3b2a");
  cyl(b, t, 0.4, 4.75, -4.78, 0.52, 0.52, 0.09, "#f3ecd8", Math.PI / 2, 0, 32);
  cyl(b, t, 0.4, 4.75, -4.84, 0.58, 0.58, 0.06, "#5a3b2a", Math.PI / 2, 0, 32);
  box(b, t, 0.4, 4.97, -4.72, 0.06, 0.42, 0.04, DARK);
  box(b, t, 0.62, 4.67, -4.72, 0.34, 0.06, 0.04, DARK, 0, -0.5);
  box(b, t, 6.5, 1.9, -4.45, 1.6, 3.8, 0.55, "#5f3d24");
  for (let r2 = 0; r2 < 4; r2++) for (let i = 0; i < 6; i++)
    box(b, t, 5.95 + i * 0.22, 0.72 + r2 * 0.85, -4.14, 0.17, 0.6, 0.09,
      ["#c22e24", "#2f4f9a", "#2f6a43", "#e0a83a", "#7a4b6a", "#b5653f"][(i + r2) % 6]);
  // meja besar Enzo (Enzo BERDIRI di sampingnya, gestur tidak tertutup) + kursi + kertas + lampu + telepon
  box(b, t, 1.9, 0.52, -1.5, 3.4, 0.9, 1.3, "#5f3d24");
  box(b, t, 1.9, 1.02, -1.5, 3.65, 0.13, 1.5, "#7a4a2c");
  box(b, t, 1.1, 1.11, -1.35, 0.58, 0.03, 0.42, "#f3ecd8", 0.2);
  box(b, t, 2.4, 1.11, -1.7, 0.52, 0.03, 0.4, "#f3ecd8", -0.15);
  box(b, t, 3.05, 1.16, -1.25, 0.42, 0.14, 0.34, "#26222e");
  cyl(b, t, 3.2, 1.32, -1.85, 0.04, 0.04, 0.48, "#33373f");
  cyl(b, t, 3.2, 1.6, -1.85, 0.16, 0.27, 0.25, "#2f6a43");
  box(b, t, 1.9, 0.75, -2.75, 0.9, 1.5, 0.85, "#4a2f1c");
  box(b, t, 1.9, 2.2, -3.12, 0.95, 1.7, 0.16, "#4a2f1c");
  box(b, t, 1.9, 2.22, -3.02, 0.74, 1.45, 0.08, "#8c2f35");
  // meja staf foreground kiri/kanan + mesin tik + tumpukan kertas
  for (const [dx, dz] of [[-3.1, 2.9], [3.3, 3.1], [-3.9, -0.6]] as [number, number][]) {
    box(b, t, dx, 0.78, dz, 1.9, 0.12, 0.95, "#7a4a2c");
    for (const s of [-1, 1]) box(b, t, dx + s * 0.8, 0.38, dz, 0.14, 0.76, 0.8, "#5a4632");
    box(b, t, dx - 0.25, 0.98, dz - 0.1, 0.55, 0.24, 0.45, "#33373f", 0.1);
    box(b, t, dx - 0.25, 1.22, dz - 0.28, 0.42, 0.34, 0.03, "#f3ecd8", 0, 0, -0.25);
    for (let i = 0; i < 4; i++) box(b, t, dx + 0.55, 0.88 + i * 0.05, dz + 0.15, 0.44, 0.045, 0.34, "#f3ecd8", i * 0.16);
  }
  // kursi tunggu Ferruccio + tanaman + mobil merah showroom kanan belakang
  box(b, t, -1.55, 0.48, 2.3, 0.85, 0.14, 0.8, "#8c2f35");
  box(b, t, -1.55, 0.82, 1.8, 0.85, 0.72, 0.13, "#8c2f35");
  for (const s of [-1, 1]) box(b, t, -1.55 + s * 0.34, 0.24, 2.3, 0.1, 0.48, 0.7, "#5a3b2a");
  prop(b, kit, "plant_bush", cx - 6.6, 0.55, -3.9, 1.6);
  cyl(b, t, -6.6, 0.3, -3.9, 0.44, 0.34, 0.6, "#b5653f");
  prop(b, kit, "plant_bush", cx + 6.7, 0.55, 1.8, 1.4);
  cyl(b, t, 6.7, 0.3, 1.8, 0.4, 0.3, 0.6, "#b5653f");
  classicCar(b, cx + 4.9, -3.1, -0.42);
  for (const lx of [-3.4, 0.6, 4.4]) { // lampu gantung kantor
    cyl(b, t, lx, 6.9, -0.6, 0.03, 0.03, 0.9, "#33373f");
    cyl(b, t, lx, 6.38, -0.6, 0.14, 0.46, 0.38, "#e0a83a");
    sph(b, t, lx, 6.2, -0.6, 0.14, 0.14, 0.14, "#ffe9a8");
  }
  trees(b, kit, cx, [[-10.5, -6, 8, "tree_cone"], [10.5, -6, 8.5, "tree_cone"]]);
  b.build(root);
  for (const o of extras) root.add(o);
};

// ---------------- set pabrik banteng ----------------
const setPabrik = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = PABRIK, t = xf(cx, 0, 0), extras: THREE.Object3D[] = [];
  ground(b, cx, -26, 260, 150, grassHD(), 16);
  hill(b, cx - 34, -50, 44, 14, "#6fa35c"); hill(b, cx + 34, -54, 48, 16, "#5f9450"); hill(b, cx, -68, 56, 19, "#77aa60");
  for (let i = 0; i < 12; i++) prop(b, kit, i % 2 ? "tree_cone" : "tree_oak", cx - 24 + i * 4.4, 2.4 + (i % 3), -36 - (i % 4) * 3, 5 + (i % 3) * 1.6);
  road(b, cx, 3.4, 64, 4.8);
  box(b, t, 0, 0.03, -2.2, 30, 0.06, 3.4, "#c9a86a"); // halaman pabrik
  factory(b, cx + 0.5, -10.5, 0.04, 16, 5.8, "#ecd9ae", "#b8644f", true, extras);
  factory(b, cx - 16.5, -24, -0.18, 11, 4.4, "#e2b8a0", "#8f3a2e", false, extras);
  factory(b, cx + 17, -22, 0.2, 10, 4.2, "#d8c9a8", "#7a8a9a", false, extras);
  house(b, cx - 13, -13, 0.3, 6.5, 5, 4, 2, 0);
  house(b, cx + 13.5, -14, -0.25, 6.5, 5, 4, 6, 0);
  // jalur produksi luar: rel rol + mobil berjalan (lineCar dinamis)
  box(b, t, 0, 0.22, -3.9, 15.5, 0.16, 1.9, "#4a4f5a");
  for (let x = -7.2; x <= 7.2; x += 0.9) cyl(b, t, x, 0.34, -3.9, 0.09, 0.09, 1.8, "#8a8f96", Math.PI / 2, 0, 12);
  for (const s of [-1, 1]) box(b, t, s * 7.6, 0.5, -3.9, 0.3, 1.0, 2.1, "#c22e24");
  // perancah + tumpukan bata + crane (lengan dinamis) di sisi kanan: pabrik "sedang dibangun"
  for (let i = 0; i < 4; i++) cyl(b, t, 8.6 + (i % 2) * 1.6, 2.6, -7.6 + Math.floor(i / 2) * 1.6, 0.05, 0.05, 5.2, "#8a8f96");
  for (const y of [1.7, 3.4, 5.1]) box(b, t, 9.4, y, -6.8, 2.2, 0.12, 2.2, "#a8744a");
  for (let i = 0; i < 12; i++) box(b, t, 7.6 + (i % 4) * 0.52, 0.22 + Math.floor(i / 4) * 0.42, -5.2, 0.48, 0.38, 0.34, "#c47a5c", i * 0.2);
  cyl(b, t, 6.4, 3.8, -6.5, 0.16, 0.22, 7.6, "#e0a83a");
  box(b, t, 6.4, 0.4, -6.5, 1.3, 0.8, 1.3, "#4a4f5a");
  crates(b, cx, [[-6.8, 1.9, 0.9, "#a8744a"], [7.2, 1.7, 0.8, "#8a5a3c"], [-8.6, -1.6, 0.75, "#a8744a"]]);
  barrels(b, cx, [[-7.7, 2.2, "#3f6fb5"], [8.1, 2.1, "#c22e24"], [8.7, 1.4, "#2f9a5a"]]);
  tireStack(b, cx, -5.8, -1.9, 4); tireStack(b, cx, 6.1, -2.1, 3);
  tractor(b, cx - 8.8, -4.6, 0.6, "#2f9a5a");
  classicCar(b, cx + 9.6, -3.4, 0.5, "#3f6fb5");
  trees(b, kit, cx, [[-9.8, -6.5, 8, "tree_cone"], [11, -7.5, 9, "tree_cone"], [-12, -11, 6.5, "tree_oak"],
    [13, -12, 7, "tree_oak"], [-7.4, 5.6, 5.5, "tree_cone"], [8.4, 5.8, 6, "tree_oak"]]);
  fence(b, cx, 6.1, -9.5, -4.5); fence(b, cx, 6.1, 4.5, 9.5);
  lampPost(b, cx, -5.4, 5.9); lampPost(b, cx, 5.4, 5.9);
  bunting(b, cx - 5.4, 4.0, 5.9, cx + 5.4, 4.0, 5.9);
  flag(root, dyn, b, cx - 4.6, -5.6, 6.4, "#e8bc4c");
  flag(root, dyn, b, cx + 5.2, -5.6, 6.4, "#23202a");
  flag(root, dyn, b, cx - 8.2, 0.8, 5.4, "#2f9a5a");
  b.build(root);
  for (const o of extras) root.add(o);
  dynVehicle(root, dyn, "tractorPabrik", (bb) => tractor(bb, 0, 0, 0));
  dynVehicle(root, dyn, "gt350", (bb) => classicCar(bb, 0, 0, 0, "#f2c14e"));
  dynVehicle(root, dyn, "lineCar0", (bb) => classicCar(bb, 0, 0, 0, "#c22e24"));
  dynVehicle(root, dyn, "lineCar1", (bb) => classicCar(bb, 0, 0, 0, "#f08a1d"));
  dynVehicle(root, dyn, "lineCar2", (bb) => miuraCar(bb, 0, 0, 0, "#3f6fb5"));
  // lengan crane berputar pelan membawa balok
  const cg = new THREE.Group(), cb = new Batch(), ct = xf(0, 0, 0);
  box(cb, ct, 2.6, 0.15, 0, 5.6, 0.3, 0.34, "#e0a83a");
  box(cb, ct, -1.1, 0.1, 0, 1.4, 0.55, 0.6, "#4a4f5a");
  cyl(cb, ct, 5.1, -1.5, 0, 0.025, 0.025, 3.0, "#33373f");
  box(cb, ct, 5.1, -3.25, 0, 1.5, 0.5, 0.7, "#c47a5c");
  cb.build(cg); root.add(cg); dyn.set("craneArm", cg);
};

// ---------------- set peta: dua pabrik berhadapan ±35 km ----------------
const setPeta = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = PETA, t = xf(cx, 0, 0), extras: THREE.Object3D[] = [];
  ground(b, cx, -26, 260, 150, grassHD(), 16);
  hill(b, cx - 32, -50, 44, 14, "#6fa35c"); hill(b, cx + 32, -54, 48, 16, "#5f9450"); hill(b, cx, -70, 58, 20, "#77aa60");
  for (let i = 0; i < 12; i++) prop(b, kit, i % 2 ? "tree_cone" : "tree_oak", cx - 24 + i * 4.4, 2.4 + (i % 3), -37 - (i % 4) * 3, 5 + (i % 3) * 1.6);
  // jalan pendek melengkung penghubung dua gerbang (visual jarak dekat, tanpa teks)
  road(b, cx, 1.6, 30, 4.4, 0.05);
  for (let i = 0; i < 9; i++) sph(b, t, -7 + i * 1.75, 0.1, -1.35 + Math.sin(i * 0.8) * 0.3, 0.32, 0.14, 0.26, "#f4efe2");
  factory(b, cx - 8.2, -8.5, 0.42, 12.5, 5.2, "#e8c9b8", "#8f3a2e", false, extras);  // pabrik merah (rival)
  factory(b, cx + 8.2, -8.5, -0.42, 12.5, 5.2, "#ecd9ae", "#b8644f", true, extras);  // pabrik banteng
  // gerbang merah kiri vs gerbang banteng kanan
  for (const s of [-1, 1]) {
    box(b, t, s * 4.9, 1.7, -2.6, 0.4, 3.4, 0.4, s < 0 ? "#c22e24" : "#23202a");
    box(b, t, s * 3.1, 1.7, -2.6, 0.4, 3.4, 0.4, s < 0 ? "#c22e24" : "#23202a");
    box(b, t, s * 4.0, 3.55, -2.6, 2.3, 0.35, 0.45, s < 0 ? "#8f1f16" : "#e8bc4c");
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), lam("papanBantengKecil", () => ({ map: bullSignTex() })));
  sign.position.set(cx + 4.0, 4.6, -2.55); extras.push(sign);
  classicCar(b, cx - 6.3, -3.6, 0.7);
  tractor(b, cx + 6.6, -3.8, -0.6);
  miuraCar(b, cx + 5.9, 3.9, -0.35);
  trees(b, kit, cx, [[-11.5, -4, 8, "tree_cone"], [11.5, -4, 8.5, "tree_cone"], [-6.8, -13, 6.5, "tree_oak"],
    [6.8, -13, 7, "tree_oak"], [-9.6, 3.4, 5.5, "tree_oak"], [10.2, 3.8, 6, "tree_cone"], [0, -15, 7.5, "tree_oak"]]);
  house(b, cx - 14, -16, 0.3, 6.5, 5, 4, 1, 0);
  house(b, cx + 14, -16, -0.3, 6.5, 5, 4, 4, 0);
  crates(b, cx, [[-5.6, 4.6, 0.8, "#a8744a"], [7.8, 5.0, 0.75, "#8a5a3c"]]);
  barrels(b, cx, [[-6.5, 4.3, "#c22e24"], [8.6, 4.6, "#e8bc4c"]]);
  lampPost(b, cx, -3.4, 4.6); lampPost(b, cx, 3.4, 4.6);
  bunting(b, cx - 3.4, 4.0, 4.6, cx + 3.4, 4.0, 4.6);
  flag(root, dyn, b, cx - 5.6, -1.2, 6.0, "#c22e24");
  flag(root, dyn, b, cx + 5.6, -1.2, 6.0, "#e8bc4c");
  flag(root, dyn, b, cx - 9.8, 1.8, 5.2, "#f4efe2");
  flag(root, dyn, b, cx + 9.8, 1.8, 5.2, "#23202a");
  b.build(root);
  for (const o of extras) root.add(o);
};

// ---------------- set jalan supercar ----------------
const setJalan = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = JALAN, t = xf(cx, 0, 0);
  ground(b, cx, -26, 260, 150, grassHD(), 16);
  hill(b, cx - 32, -50, 44, 14, "#6fa35c"); hill(b, cx + 32, -54, 48, 16, "#5f9450"); hill(b, cx, -70, 58, 20, "#77aa60");
  for (let i = 0; i < 12; i++) prop(b, kit, i % 2 ? "tree_cone" : "tree_oak", cx - 24 + i * 4.4, 2.4 + (i % 3), -37 - (i % 4) * 3, 5 + (i % 3) * 1.6);
  road(b, cx, 0.1, 76, 5.6, -0.02);
  box(b, t, 0, 0.03, 4.5, 60, 0.06, 1.7, "#c9b48a"); // trotoar penonton
  box(b, t, 0, 0.03, -3.4, 60, 0.06, 1.5, "#d8c9a8");
  house(b, cx - 11, -14, 0.25, 7.5, 5.5, 4.4, 0, 0);
  house(b, cx + 11.5, -15, -0.3, 7.5, 5.5, 4.4, 3, 0);
  house(b, cx - 3.5, -19, 0.08, 6.5, 5, 4, 5, 0);
  house(b, cx + 4.5, -20, -0.12, 6.5, 5, 4, 7, 0);
  trees(b, kit, cx, [[-7.2, -4.6, 8.5, "tree_cone"], [7.6, -4.8, 9, "tree_cone"], [-11.5, -9, 6.5, "tree_oak"],
    [12, -10, 7, "tree_oak"], [-4.9, -5.4, 6, "tree_oak"], [5.1, -5.6, 6.5, "tree_cone"],
    [-8.6, 4.9, 5.5, "tree_cone"], [9.0, 5.1, 6, "tree_oak"]]);
  bull(b, cx + 5.6, -4.3, -2.5, 0.95);
  bull(b, cx - 6.4, -6.8, 2.8, 0.8);
  fence(b, cx, -3.15, -9.5, -3.2); fence(b, cx, -3.15, 3.4, 9.8);
  hay(b, cx, [[-5.8, -4.4], [7.0, -3.9]]);
  crates(b, cx, [[-6.9, 4.4, 0.8, "#a8744a"], [7.4, 4.6, 0.75, "#8a5a3c"]]);
  for (const px of [-6.2, -2.1, 2.1, 6.2]) lampPost(b, cx, px, 4.35);
  bunting(b, cx - 6.2, 4.05, 4.35, cx - 2.1, 4.05, 4.35);
  bunting(b, cx - 2.1, 4.05, 4.35, cx + 2.1, 4.05, 4.35);
  bunting(b, cx + 2.1, 4.05, 4.35, cx + 6.2, 4.05, 4.35);
  flag(root, dyn, b, cx - 4.2, -3.9, 5.6, "#f08a1d");
  flag(root, dyn, b, cx + 4.4, -4.1, 5.6, "#c22e24");
  b.build(root);
  dynVehicle(root, dyn, "miuraJalan", (bb) => miuraCar(bb, 0, 0, 0));
  dynVehicle(root, dyn, "tractorJalan", (bb) => tractor(bb, 0, 0, 0));
};

// ---------------- set plaza logo banteng (golden) ----------------
const setPlaza = (root: THREE.Group, kit: Kit, dyn: Dyn) => {
  const b = new Batch(), cx = PLAZA, t = xf(cx, 0, 0), extras: THREE.Object3D[] = [];
  ground(b, cx, -26, 260, 150, grassHD(), 16);
  hill(b, cx - 32, -50, 44, 14, "#6fa35c"); hill(b, cx + 32, -54, 48, 16, "#5f9450"); hill(b, cx, -70, 58, 20, "#77aa60");
  for (let i = 0; i < 12; i++) prop(b, kit, i % 2 ? "tree_cone" : "tree_oak", cx - 24 + i * 4.4, 2.4 + (i % 3), -37 - (i % 4) * 3, 5 + (i % 3) * 1.6);
  b.add(boxGeo(V(cx - 11, -0.03, -6.5), V(cx + 11, 0.05, 8.5), 3), lam("plazaLantai", () => ({ map: cobbleHD() })));
  road(b, cx, 5.6, 64, 4.6);
  factory(b, cx - 10.5, -13, 0.35, 12, 5.0, "#ecd9ae", "#b8644f", false, extras);
  factory(b, cx + 10.5, -13, -0.35, 12, 5.0, "#e2c49a", "#8f3a2e", false, extras);
  house(b, cx - 14.5, -8, 0.4, 6.5, 5, 4.2, 2, 0);
  house(b, cx + 14.5, -8, -0.4, 6.5, 5, 4.2, 6, 0);
  // papan banteng RAKSASA tengah latar di atas tiang + alas bertingkat
  box(b, t, 0, 0.35, -5.6, 7.6, 0.7, 2.2, "#8c4a34");
  box(b, t, 0, 0.95, -5.6, 6.2, 0.55, 1.8, "#c47a5c");
  for (const s of [-1, 1]) cyl(b, t, s * 1.9, 2.6, -5.6, 0.14, 0.18, 3.4, "#4a4f5a");
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), lam("papanBantengRaksasa", () => ({ map: bullSignTex() })));
  sign.position.set(cx, 5.9, -5.55); extras.push(sign);
  box(b, t, 0, 5.9, -5.72, 5.7, 5.7, 0.18, "#23202a");
  bull(b, cx - 4.6, -3.4, 0.7, 1.05);
  bull(b, cx + 4.9, -3.7, -2.4, 0.9);
  trees(b, kit, cx, [[-8.2, -4.2, 8.5, "tree_cone"], [8.4, -4.4, 9, "tree_cone"], [-11, -9, 6.5, "tree_oak"],
    [11.5, -9.5, 7, "tree_oak"], [-6.4, 4.6, 5.5, "tree_oak"], [6.8, 4.8, 6, "tree_cone"]]);
  crates(b, cx, [[-7.6, 3.2, 0.85, "#a8744a"], [8.0, 3.4, 0.8, "#8a5a3c"]]);
  barrels(b, cx, [[-8.5, 2.6, "#e8bc4c"], [8.9, 2.8, "#c22e24"]]);
  for (const px of [-6.2, -2.1, 2.1, 6.2]) lampPost(b, cx, px, 4.1);
  bunting(b, cx - 6.2, 4.05, 4.1, cx - 2.1, 4.05, 4.1);
  bunting(b, cx - 2.1, 4.05, 4.1, cx + 2.1, 4.05, 4.1);
  bunting(b, cx + 2.1, 4.05, 4.1, cx + 6.2, 4.05, 4.1);
  flag(root, dyn, b, cx - 3.6, -4.6, 6.6, "#e8bc4c");
  flag(root, dyn, b, cx + 3.6, -4.6, 6.6, "#23202a");
  flag(root, dyn, b, cx - 7.8, 0.6, 5.6, "#c22e24");
  flag(root, dyn, b, cx + 8.2, 0.8, 5.6, "#2f9a5a");
  b.build(root);
  for (const o of extras) root.add(o);
  dynVehicle(root, dyn, "miuraPlaza", (bb) => miuraCar(bb, 0, 0, 0));
  dynVehicle(root, dyn, "tractorPlaza", (bb) => tractor(bb, 0, 0, 0));
};

export const buildSets = (root: THREE.Group, kit: Kit): Dyn => {
  const dyn: Dyn = new Map();
  setLadang(root, kit, dyn);
  setBengkel(root, kit, dyn);
  setKantor(root, kit, dyn);
  setPabrik(root, kit, dyn);
  setPeta(root, kit, dyn);
  setJalan(root, kit, dyn);
  setPlaza(root, kit, dyn);
  for (let i = 0; i < 8; i++) bird(root, dyn);
  return dyn;
};
