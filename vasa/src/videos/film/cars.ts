// Mobil prosedural detail tinggi (revisi 2026-12-31, standar model kapal Vasa):
// bodi loft halus banyak penampang (bukan slab), lengkung bahu/fender, wheel arch,
// lampu berbingkai, grille bertekstur Canvas2D, kaca berpilar, velg jari-jari/multi-spoke,
// trim krom, intake, diffuser. Generik tanpa logo merek, gaya cel/toon + garis tinta.
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex } from "./paint";

const TIRE = "#26232a", CHROME = "#d8dde2", DARK = "#33291f", INK = "#241d26";
type Xf = { m: THREE.Matrix4 };
const xf = (x: number, y: number, z: number, yaw = 0): Xf => ({
  m: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z),
});
const loc = (t: Xf, x: number, y: number, z: number, ry = 0, rz = 0, rx = 0) =>
  new THREE.Matrix4().multiplyMatrices(t.m,
    new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
const M = (c: string) => lam("car" + c, () => ({ color: c }));
const box = (b: Batch, t: Xf, x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry = 0, rz = 0, rx = 0) =>
  b.add(boxGeo(V(-w / 2, -h / 2, -d / 2), V(w / 2, h / 2, d / 2)), M(c), loc(t, x, y, z, ry, rz, rx));
const cyl = (b: Batch, t: Xf, x: number, y: number, z: number, r1: number, r2: number, h: number, c: string, rx = 0, rz = 0, seg = 20) =>
  b.add(new THREE.CylinderGeometry(r1, r2, h, seg), M(c), loc(t, x, y, z, 0, rz, rx));
const sph = (b: Batch, t: Xf, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string) =>
  b.add(new THREE.SphereGeometry(1, 24, 16).scale(sx, sy, sz), M(c), loc(t, x, y, z));
const tube = (b: Batch, t: Xf, pts: [number, number, number][], r: number, c: string, closed = false) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed);
  b.add(new THREE.TubeGeometry(curve, Math.max(16, pts.length * 6), r, 8, closed), M(c), t.m);
};
const torus = (b: Batch, t: Xf, x: number, y: number, z: number, R: number, r: number, c: string,
  ry = 0, rz = 0, rx = 0, arc = Math.PI * 2, sx = 1, sy = 1) =>
  b.add(new THREE.TorusGeometry(R, r, 10, 36, arc).scale(sx, sy, 1), M(c), loc(t, x, y, z, ry, rz, rx));


const shadeHex = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
};
// ---------------- tekstur Canvas2D ----------------
const paintMat = (base: string, light: string, dark: string) => lam("paint" + base, () => ({
  map: ctex("paint" + base, 512, 512, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, light); gr.addColorStop(0.38, base); gr.addColorStop(0.78, base); gr.addColorStop(1, dark);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(255,255,255,0.20)"; g.fillRect(0, 92, 512, 26);      // pita pantulan bahu
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, 150, 512, 44);
    for (let i = 0; i < 2600; i++) {                                          // metalik halus
      g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)";
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  }),
}));
const glassMat = () => lam("carGlass", () => ({
  map: ctex("carGlass", 512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 512, 512);
    gr.addColorStop(0, "#7fb2c9"); gr.addColorStop(0.35, "#2c5a72"); gr.addColorStop(0.75, "#1d3d50"); gr.addColorStop(1, "#2c5a72");
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(255,255,255,0.35)";
    for (const [x, w] of [[70, 54], [190, 26], [330, 70]] as [number, number][]) {
      g.beginPath(); g.moveTo(x, 512); g.lineTo(x + 150, 0); g.lineTo(x + 150 + w, 0); g.lineTo(x + w, 512); g.closePath(); g.fill();
    }
    g.fillStyle = "rgba(10,16,22,0.35)"; g.fillRect(0, 430, 512, 82);         // siluet interior bawah
  }),
}));
const meshMat = () => lam("carMesh", () => ({
  map: ctex("carMesh", 256, 256, (g) => {
    g.fillStyle = "#19161e"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#8a8f96"; g.lineWidth = 3;
    for (let i = -8; i < 18; i++) {
      g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 128, 256); g.stroke();
      g.beginPath(); g.moveTo(i * 24 + 128, 0); g.lineTo(i * 24, 256); g.stroke();
    }
  }),
}));
const lensMat = () => lam("carLens", () => ({
  map: ctex("carLens", 256, 256, (g) => {
    const gr = g.createRadialGradient(108, 100, 12, 128, 128, 126);
    gr.addColorStop(0, "#fffbe8"); gr.addColorStop(0.45, "#ffe9a8"); gr.addColorStop(0.85, "#d9b45c"); gr.addColorStop(1, "#a97f2e");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(120,90,30,0.55)"; g.lineWidth = 4;
    for (let r2 = 34; r2 < 130; r2 += 24) { g.beginPath(); g.arc(128, 128, r2, 0, 7); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.ellipse(92, 84, 34, 20, -0.6, 0, 7); g.fill();
  }),
}));
const plateMat = () => lam("carPlate", () => ({
  map: ctex("carPlate", 256, 128, (g) => {
    g.fillStyle = "#f3ecd8"; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#33291f"; g.lineWidth = 8; g.strokeRect(8, 8, 240, 112);
    g.fillStyle = "#33291f"; g.font = "bold 58px sans-serif"; g.textAlign = "center";
    g.fillText("MO-63", 128, 86);
  }),
}));
const panel = (b: Batch, t: Xf, x: number, y: number, z: number, w: number, h: number,
  mat: THREE.Material, ry = 0, rz = 0, rx = 0) =>
  b.add(new THREE.PlaneGeometry(w, h), mat, loc(t, x, y, z, ry, rz, rx));

// ---------------- loft bodi halus ----------------
type Key = [number, number, number, number, number]; // x, setengahLebar, yBawah, yAtas, faktorLebarAtap
const catmull = (p0: number, p1: number, p2: number, p3: number, u: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
const smoothLoft = (b: Batch, t: Xf, keys: Key[], mat: THREE.Material) => {
  const stations: Key[] = [];
  for (let i = 0; i + 1 < keys.length; i++) {
    const n = Math.max(2, Math.round(Math.abs(keys[i + 1][0] - keys[i][0]) / 0.09));
    for (let j = 0; j < n; j++) {
      const u = j / n, k = (c: number) => catmull(
        keys[Math.max(0, i - 1)][c], keys[i][c], keys[i + 1][c], keys[Math.min(keys.length - 1, i + 2)][c], u);
      stations.push([keys[i][0] + (keys[i + 1][0] - keys[i][0]) * u, k(1), k(2), k(3), k(4)]);
    }
  }
  stations.push(keys[keys.length - 1]);
  const half = (topF: number): [number, number][] => [
    [0, 0], [0.42, 0], [0.74, 0.012], [0.92, 0.055], [0.995, 0.16], [1, 0.34], [0.99, 0.54],
    [0.955, 0.72], [0.89, 0.86], [Math.max(topF, 0.3), 0.965], [topF * 0.55, 0.995], [0, 1]];
  const rings = stations.map(([x, hw, yb, yt, topF]) => {
    const h = half(topF);
    const pts: [number, number, number, number][] = h.map(([zf, yf]) => [x, yb + (yt - yb) * yf, hw * zf, yf]);
    for (let i = h.length - 2; i >= 1; i--) pts.push([x, yb + (yt - yb) * h[i][1], -hw * h[i][0], h[i][1]]);
    return pts;
  });
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const x0 = keys[0][0], x1 = keys[keys.length - 1][0];
  rings.forEach((ring) => ring.forEach(([x, y, z, yf]) => { pos.push(x, y, z); uv.push((x - x0) / (x1 - x0) * 3, yf); }));
  const R = rings[0].length;
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < R; j++) {
    const a = i * R + j, bb = i * R + (j + 1) % R, c = (i + 1) * R + (j + 1) % R, d = (i + 1) * R + j;
    idx.push(a, d, c, a, c, bb);
  }
  for (const [ri, flip] of [[0, true], [rings.length - 1, false]] as [number, boolean][]) {
    const s = stations[ri], cen = pos.length / 3;
    pos.push(s[0], (s[2] + s[3]) / 2, 0); uv.push(0.5, 0.5);
    for (let j = 0; j < R; j++) {
      const a = ri * R + j, bb = ri * R + (j + 1) % R;
      if (flip) idx.push(cen, bb, a); else idx.push(cen, a, bb);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  b.add(g, mat, t.m);
};

// ---------------- roda detail ----------------
export const wheel = (b: Batch, t: Xf, x: number, z: number, r: number, w: number, hub: string, style: "wire" | "spoke" | "plain" = "plain") => {
  const side = Math.sign(z) || 1;
  const prof = [[0.60, -0.5], [0.84, -0.5], [0.97, -0.34], [1, -0.14], [1, 0.14], [0.97, 0.34], [0.84, 0.5], [0.60, 0.5]]
    .map(([rf, wf]) => new THREE.Vector2(r * rf, w * wf));
  b.add(new THREE.LatheGeometry(prof, 36).rotateX(Math.PI / 2), M(TIRE), loc(t, x, r, z));
  for (const dz of [-0.22, 0, 0.22]) torus(b, t, x, r, z + dz * w, r * 0.998, 0.012, "#17141a"); // alur tapak
  const face = z + side * (w / 2 - 0.015);
  cyl(b, t, x, r, face - side * 0.05, r * 0.46, r * 0.46, 0.04, "#9aa0a8", Math.PI / 2, 0, 28); // cakram rem
  box(b, t, x + r * 0.3, r + r * 0.18, face - side * 0.03, r * 0.22, r * 0.3, 0.07, "#c22e24");  // kaliper
  cyl(b, t, x, r, face - side * 0.035, r * 0.62, r * 0.62, 0.035, style === "wire" ? "#565d66" : "#1f1c22", Math.PI / 2, 0, 32); // sumur velg
  torus(b, t, x, r, face, r * 0.62, r * 0.075, hub);                                                // bibir velg
  if (style === "wire") {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, dz = (i % 2 ? 1 : -1) * 0.035;
      tube(b, t, [[x, r, face + side * dz], [x + Math.cos(a) * r * 0.58, r + Math.sin(a) * r * 0.58, face - side * dz]], 0.017, CHROME);
    }
  } else if (style === "spoke") {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      box(b, t, x + Math.cos(a) * r * 0.33, r + Math.sin(a) * r * 0.33, face, r * 0.62, r * 0.2, 0.055, hub, 0, a);
    }
  } else {
    cyl(b, t, x, r, face, r * 0.58, r * 0.58, 0.05, hub, Math.PI / 2, 0, 28);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      box(b, t, x + Math.cos(a) * r * 0.36, r + Math.sin(a) * r * 0.36, face + side * 0.03, r * 0.3, r * 0.15, 0.04, DARK, 0, a);
    }
  }
  cyl(b, t, x, r, face + side * 0.03, r * 0.17, r * 0.2, 0.09, hub, Math.PI / 2, 0, 20);           // hub
  sph(b, t, x, r, face + side * 0.09, r * 0.1, r * 0.1, r * 0.1, CHROME);                           // mur tengah
};
/** lengkung roda: cakram gelap + bibir arch warna bodi, ilusi lubang roda */
const arch = (b: Batch, t: Xf, x: number, zSide: number, r: number, body: string) => {
  b.add(new THREE.RingGeometry(r * 0.97, r + 0.11, 36), M("#17141a"), loc(t, x, r, zSide, zSide > 0 ? 0 : Math.PI));
  torus(b, t, x, r, zSide + Math.sign(zSide) * 0.012, r + 0.085, 0.045, body, 0, 0, 0, Math.PI);
};
const headlight = (b: Batch, t: Xf, x: number, y: number, z: number, r: number, tilt = 0, bucket = CHROME) => {
  cyl(b, t, x - 0.07, y, z, r * 1.08, r * 0.88, 0.15, bucket, 0, Math.PI / 2 - tilt, 28);          // mangkuk lampu
  const lens = new THREE.CircleGeometry(r, 28);
  b.add(lens, lensMat(), loc(t, x + 0.065, y + Math.sin(tilt) * 0.04, z, Math.PI / 2, 0, -tilt));
  torus(b, t, x + 0.07, y + Math.sin(tilt) * 0.04, z, r * 1.02, r * 0.12, CHROME, Math.PI / 2, 0, -tilt);
};
const mirror = (b: Batch, t: Xf, x: number, y: number, z: number, c = CHROME) => {
  tube(b, t, [[x, y - 0.12, z - Math.sign(z) * 0.14], [x - 0.03, y, z]], 0.022, c);
  sph(b, t, x - 0.04, y + 0.03, z, 0.055, 0.075, 0.04, c);
  sph(b, t, x - 0.085, y + 0.03, z, 0.025, 0.065, 0.034, "#a8cdea");
};
const doorLines = (b: Batch, t: Xf, x0: number, x1: number, yBot: number, yTop: number, z: number) => {
  tube(b, t, [[x0, yBot, z], [x0, yTop, z], [x1, yTop, z], [x1, yBot, z]], 0.014, INK);
  box(b, t, x0 + 0.16, yTop - 0.09, z + Math.sign(z) * 0.015, 0.24, 0.045, 0.035, CHROME);       // gagang
};

// ---------------- mobil sport Italia klasik (merah, generik) ----------------
export const classicCar = (b: Batch, x: number, z: number, yaw: number, body = "#c22e24") => {
  const t = xf(x, 0, z, yaw);
  const paint = paintMat(body, shadeHex(body, 1.22), shadeHex(body, 0.55));
  // bodi: hidung rendah membulat, punuk fender di atas roda, kap panjang, bahu belakang lebar
  smoothLoft(b, t, [
    [-2.32, 0.52, 0.34, 0.66, 0.62], [-2.24, 0.72, 0.27, 0.78, 0.66], [-1.95, 0.84, 0.23, 0.86, 0.7],
    [-1.45, 0.89, 0.21, 0.92, 0.72], [-0.8, 0.87, 0.2, 0.88, 0.72], [0, 0.86, 0.2, 0.86, 0.72],
    [0.8, 0.87, 0.2, 0.85, 0.7], [1.45, 0.9, 0.21, 0.93, 0.68], [1.95, 0.86, 0.23, 0.88, 0.64],
    [2.24, 0.74, 0.27, 0.8, 0.6], [2.34, 0.55, 0.34, 0.68, 0.58]], paint);
  // kabin kaca + atap + pilar
  smoothLoft(b, t, [
    [-1.32, 0.5, 0.8, 0.98, 0.5], [-1.05, 0.64, 0.8, 1.24, 0.52], [-0.55, 0.68, 0.8, 1.34, 0.55],
    [0.05, 0.67, 0.8, 1.34, 0.55], [0.45, 0.6, 0.8, 1.16, 0.5], [0.72, 0.46, 0.8, 0.92, 0.46]], glassMat());
  smoothLoft(b, t, [
    [-1.08, 0.56, 1.2, 1.32, 0.6], [-0.55, 0.62, 1.27, 1.38, 0.62], [0.05, 0.61, 1.27, 1.38, 0.62],
    [0.42, 0.52, 1.12, 1.24, 0.55]], paint);
  for (const s of [-1, 1]) {
    tube(b, t, [[0.68, 0.86, s * 0.5], [0.42, 1.18, s * 0.56], [0.08, 1.36, s * 0.58]], 0.026, body);   // pilar A
    tube(b, t, [[-1.28, 0.88, s * 0.52], [-1.02, 1.26, s * 0.58], [-0.58, 1.37, s * 0.6]], 0.03, body); // pilar C
    tube(b, t, [[-1.3, 0.86, s * 0.6], [0.66, 0.86, s * 0.62]], 0.025, CHROME);                          // lis jendela
    arch(b, t, 1.45, s * 0.895, 0.37, body);
    arch(b, t, -1.45, s * 0.885, 0.37, body);
    wheel(b, t, 1.45, s * 0.8, 0.37, 0.27, CHROME, "wire");
    wheel(b, t, -1.45, s * 0.8, 0.37, 0.27, CHROME, "wire");
    headlight(b, t, 2.14, 0.76, s * 0.58, 0.135, 0.1, body);
    sph(b, t, 2.24, 0.55, s * 0.66, 0.06, 0.06, 0.06, "#f0a83a");                                        // sein
    for (let i = 0; i < 3; i++) box(b, t, 0.92, 0.62 - i * 0.11, s * 0.875, 0.34, 0.05, 0.03, INK);       // ventilasi samping
    doorLines(b, t, -0.72, 0.52, 0.3, 0.84, s * 0.875);
    tube(b, t, [[-2.05, 0.52, s * 0.83], [-0.9, 0.56, s * 0.885], [0.7, 0.55, s * 0.88], [1.95, 0.58, s * 0.85]], 0.022, CHROME); // lis samping
    box(b, t, 0, 0.2, s * 0.82, 2.0, 0.09, 0.08, INK);                                                   // rocker
    sph(b, t, -2.3, 0.66, s * 0.52, 0.07, 0.09, 0.11, "#a51f16");                                        // lampu belakang
    sph(b, t, -2.3, 0.5, s * 0.52, 0.055, 0.06, 0.09, "#f0a83a");
    mirror(b, t, 0.62, 1.02, s * 0.82);
    cyl(b, t, -2.36, 0.22, s * 0.42, 0.055, 0.06, 0.34, CHROME, 0, Math.PI / 2);                         // knalpot
    cyl(b, t, -2.52, 0.22, s * 0.42, 0.042, 0.042, 0.03, INK, 0, Math.PI / 2);
  }
  // grille oval krom + mesh + palang tengah + lencana generik
  torus(b, t, 2.3, 0.52, 0, 0.3, 0.045, CHROME, Math.PI / 2, 0, 0, Math.PI * 2, 1, 0.72);
  panel(b, t, 2.29, 0.52, 0, 0.56, 0.4, meshMat(), Math.PI / 2);
  box(b, t, 2.33, 0.52, 0, 0.05, 0.42, 0.07, CHROME);
  cyl(b, t, 2.36, 0.52, 0, 0.075, 0.075, 0.04, "#e8bc4c", 0, Math.PI / 2);
  tube(b, t, [[2.18, 0.3, -0.82], [2.42, 0.3, -0.45], [2.46, 0.3, 0], [2.42, 0.3, 0.45], [2.18, 0.3, 0.82]], 0.05, "#aeb6bf"); // bumper depan
  tube(b, t, [[-2.18, 0.32, -0.8], [-2.42, 0.32, -0.42], [-2.46, 0.32, 0], [-2.42, 0.32, 0.42], [-2.18, 0.32, 0.8]], 0.05, "#aeb6bf");
  for (const s of [-1, 1]) { box(b, t, 2.44, 0.36, s * 0.48, 0.09, 0.2, 0.1, "#aeb6bf"); box(b, t, -2.44, 0.38, s * 0.46, 0.09, 0.2, 0.1, "#aeb6bf"); }
  tube(b, t, [[0.78, 0.87, -0.42], [1.5, 0.9, -0.46], [2.05, 0.84, -0.34]], 0.013, INK);                 // garis kap
  tube(b, t, [[0.78, 0.87, 0.42], [1.5, 0.9, 0.46], [2.05, 0.84, 0.34]], 0.013, INK);
  tube(b, t, [[0.6, 0.92, -0.18], [0.42, 1.14, -0.2]], 0.014, INK);                                      // wiper
  tube(b, t, [[0.6, 0.92, 0.22], [0.42, 1.14, 0.24]], 0.014, INK);
  cyl(b, t, -1.85, 0.9, 0.34, 0.09, 0.09, 0.03, CHROME);                                                 // tutup bensin
  panel(b, t, -2.42, 0.46, 0, 0.52, 0.26, plateMat(), -Math.PI / 2);
  tube(b, t, [[-0.9, 0.9, -0.3], [-0.95, 1.25, -0.34]], 0.012, CHROME);                                  // antena
  sph(b, t, -0.95, 1.27, -0.34, 0.025, 0.025, 0.025, CHROME);
};

// ---------------- supercar mesin tengah sangat rendah (oranye, generik) ----------------
export const miuraCar = (b: Batch, x: number, z: number, yaw: number, body = "#f08a1d") => {
  const t = xf(x, 0, z, yaw);
  const paint = paintMat(body, shadeHex(body, 1.25), shadeHex(body, 0.6));
  // bodi: hidung sangat rendah, punuk fender depan, kabin maju, bahu belakang sangat lebar, ekor Kamm
  smoothLoft(b, t, [
    [-2.3, 0.66, 0.3, 0.8, 0.7], [-2.24, 0.84, 0.24, 0.88, 0.74], [-1.9, 0.93, 0.2, 0.92, 0.76],
    [-1.42, 0.96, 0.18, 0.94, 0.76], [-0.8, 0.92, 0.16, 0.86, 0.74], [-0.1, 0.9, 0.15, 0.8, 0.72],
    [0.6, 0.9, 0.15, 0.72, 0.7], [1.42, 0.93, 0.16, 0.7, 0.66], [1.9, 0.88, 0.17, 0.62, 0.62],
    [2.24, 0.76, 0.2, 0.52, 0.58], [2.36, 0.58, 0.26, 0.44, 0.55]], paint);
  smoothLoft(b, t, [
    [-1.22, 0.52, 0.76, 0.94, 0.48], [-0.88, 0.65, 0.76, 1.1, 0.52], [-0.3, 0.68, 0.74, 1.14, 0.55],
    [0.3, 0.64, 0.7, 1.08, 0.52], [0.78, 0.52, 0.64, 0.88, 0.46], [1.05, 0.38, 0.62, 0.74, 0.42]], glassMat());
  smoothLoft(b, t, [
    [-0.92, 0.56, 1.04, 1.13, 0.6], [-0.3, 0.6, 1.08, 1.17, 0.62], [0.28, 0.56, 1.02, 1.11, 0.58],
    [0.68, 0.44, 0.86, 0.95, 0.5]], paint);
  for (const s of [-1, 1]) {
    tube(b, t, [[1.0, 0.68, s * 0.42], [0.72, 0.92, s * 0.52], [0.3, 1.1, s * 0.56]], 0.025, body);      // pilar A
    tube(b, t, [[-1.18, 0.8, s * 0.52], [-0.88, 1.1, s * 0.58], [-0.34, 1.16, s * 0.6]], 0.03, body);   // pilar C lebar
    arch(b, t, 1.42, s * 0.925, 0.345, body);
    arch(b, t, -1.42, s * 0.955, 0.365, body);
    wheel(b, t, 1.42, s * 0.83, 0.345, 0.29, "#e8bc4c", "spoke");
    wheel(b, t, -1.42, s * 0.85, 0.365, 0.33, "#e8bc4c", "spoke");
    // pod lampu "bulu mata": lensa miring + sirip-sirip hitam mengelilingi
    headlight(b, t, 1.86, 0.63, s * 0.56, 0.135, 0.5, body);
    for (let i = 0; i < 5; i++) {
      const a = -0.45 + i * 0.4;
      box(b, t, 1.84 + Math.cos(a) * 0.04, 0.63 + Math.sin(a) * 0.155, s * 0.56,
        0.2, 0.024, 0.3, INK, 0, -0.45 + a * 0.35);
    }
    sph(b, t, 2.26, 0.42, s * 0.68, 0.05, 0.05, 0.07, "#f0a83a");                                        // sein
    // intake samping besar ber-sirip di belakang pintu
    box(b, t, -0.92, 0.56, s * 0.905, 0.72, 0.36, 0.07, INK, 0, 0.06);
    for (let i = 0; i < 4; i++) box(b, t, -0.92, 0.43 + i * 0.09, s * 0.945, 0.66, 0.03, 0.03, "#4a4f5a", 0, 0.06);
    tube(b, t, [[-0.55, 0.76, s * 0.9], [-1.28, 0.78, s * 0.93]], 0.03, body);                           // bibir intake atas
    doorLines(b, t, -0.5, 0.62, 0.26, 0.72, s * 0.905);
    tube(b, t, [[-2.1, 0.68, s * 0.88], [-1.2, 0.72, s * 0.945], [0.2, 0.64, s * 0.9], [1.6, 0.56, s * 0.9], [2.15, 0.46, s * 0.78]], 0.018, "#a85a10"); // garis karakter
    box(b, t, -0.05, 0.17, s * 0.86, 1.9, 0.1, 0.1, INK);                                                // sill
    mirror(b, t, 0.72, 0.94, s * 0.84, body);
    cyl(b, t, -2.38, 0.3, s * 0.3, 0.06, 0.065, 0.3, CHROME, 0, Math.PI / 2);                            // knalpot kembar
    cyl(b, t, -2.38, 0.3, s * 0.48, 0.06, 0.065, 0.3, CHROME, 0, Math.PI / 2);
    cyl(b, t, -2.52, 0.3, s * 0.3, 0.047, 0.047, 0.03, INK, 0, Math.PI / 2);
    cyl(b, t, -2.52, 0.3, s * 0.48, 0.047, 0.047, 0.03, INK, 0, Math.PI / 2);
  }
  // mulut intake depan + mesh + splitter
  box(b, t, 2.3, 0.36, 0, 0.14, 0.24, 1.3, INK, 0, -0.18);
  panel(b, t, 2.36, 0.37, 0, 1.24, 0.2, meshMat(), Math.PI / 2, 0, 0.18);
  box(b, t, 2.28, 0.16, 0, 0.42, 0.05, 1.5, INK, 0, -0.06);
  cyl(b, t, 2.18, 0.56, 0, 0.06, 0.06, 0.035, "#e8bc4c", 0, Math.PI / 2 - 0.4);                           // lencana generik
  tube(b, t, [[0.95, 0.72, -0.4], [1.55, 0.68, -0.44], [2.05, 0.56, -0.34]], 0.013, INK);                 // garis kap
  tube(b, t, [[0.95, 0.72, 0.4], [1.55, 0.68, 0.44], [2.05, 0.56, 0.34]], 0.013, INK);
  tube(b, t, [[0.82, 0.8, -0.1], [0.55, 1.02, -0.14]], 0.014, INK);                                      // wiper
  // louver dek belakang + jendela belakang ber-sirip
  for (let i = 0; i < 6; i++) box(b, t, -1.28 - i * 0.15, 0.955 - i * 0.012, 0, 0.1, 0.04, 1.25, INK, 0, 0.22);
  for (let i = 0; i < 4; i++) box(b, t, -0.98 - i * 0.11, 1.02 - i * 0.05, 0, 0.07, 0.03, 0.95, INK, 0, 0.5);
  // panel belakang: mesh + lampu bersegmen + diffuser bersirip + plat
  panel(b, t, -2.32, 0.62, 0, 1.45, 0.34, meshMat(), -Math.PI / 2);
  for (const s of [-1, 1]) {
    box(b, t, -2.34, 0.64, s * 0.52, 0.05, 0.15, 0.34, "#a51f16");
    box(b, t, -2.34, 0.64, s * 0.3, 0.05, 0.15, 0.12, "#f0a83a");
    box(b, t, -2.34, 0.64, s * 0.72, 0.05, 0.15, 0.08, "#e8bc4c");
  }
  box(b, t, -2.3, 0.2, 0, 0.3, 0.16, 1.35, INK, 0, 0.1);
  for (let i = 0; i < 5; i++) box(b, t, -2.34, 0.18, -0.52 + i * 0.26, 0.34, 0.2, 0.035, "#33373f", 0, 0.1);
  panel(b, t, -2.36, 0.42, 0, 0.5, 0.25, plateMat(), -Math.PI / 2);
  cyl(b, t, -0.62, 0.9, 0.42, 0.08, 0.08, 0.03, CHROME);                                                 // tutup bensin
};
