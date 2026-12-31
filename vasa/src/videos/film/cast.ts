// Tokoh prototipe Lamborghini vs Ferrari: kartu stickman mesin template (Pool/Actor/person/blob dipertahankan),
// stage() menempatkan Ferruccio + Enzo per shot kunci.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, INK, SKINS, fxShadow, fxContact, fxPuff, fxBurst, fxCreak, Outfit, Expr, FrontOpts, SideOpts } from "./toon";
import { FPS, SHOTS, clamp01, LADANG, BENGKEL, KANTOR, PABRIK, PETA, JALAN, PLAZA, dynPose } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = rt ? Math.min(rt.width, rt.height) / 1080 : Math.min(r.domElement.width, r.domElement.height) / 1080; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; fwd: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : d < 45 ? [240, 400, 0.4] : [150, 250, 0.25];

// ---------------- outfits (1628 + 1961-today) ----------------

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: Math.abs(c) < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
/** the expression in force at time t from a cue list [[time, expr], ...] (changes land LEAD before the word) */
const cue = <T,>(t: number, list: [number, T][]): T => { let e = list[0][1]; for (const [ts, x] of list) if (t >= ts - LEAD) e = x; return e; };

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1, roll = 0): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = (who.i * 5 + 3) % 7 + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return { key, x, y, z, scale, mirror, roll, draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)), size: [w, h, k] };
};
const front = { side: false, mirror: false };

const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1, tail = true) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day" && tail) {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};


// ---------------- tokoh cerita ----------------
const FERRUCCIO: Outfit = { jacket: "#a8742e", pants: "#4a3a32", boots: "#3a2a22", hat: "hair", hair: "#3a2a1e",
  moustache: "#3a2a1e", build: "stout", skin: SKINS[1], buttons: "#f2e6cf" };
const ENZO: Outfit = { jacket: "#26222e", pants: "#26222e", boots: INK, hat: "hair", hair: "#b8b0a4",
  build: "adult", skin: SKINS[0], buttons: "#d8dde2" };
const COATS = ["#3f6fb5", "#e07a2c", "#2f9a5a", "#c22e24", "#7b5ac9", "#2f5f6a", "#d9a441", "#8c3b4a"];
const WORKER = (v: number): Outfit => ({ jacket: COATS[v % 8], pants: "#3b3f52", boots: "#3a2a22",
  hat: v % 3 === 2 ? "hair" : "cap", cap: ["#f2c14e", "#c22e24", "#2f9a5a", "#f4efe2"][v % 4],
  hair: ["#3a2a1e", "#5a3b2a", "#26222e", "#8a6a4a"][v % 4], skin: SKINS[v % 4],
  ...(v % 5 === 4 ? { dress: ["#c25a7a", "#5a8fc2", "#d9a441"][v % 3] } : {}) });
const STAFF = (v: number): Outfit => ({ jacket: ["#3a3f52", "#5a4632", "#2f5f6a", "#6a3b4a"][v % 4], pants: "#26222e",
  boots: INK, hat: "hair", hair: ["#26222e", "#5a3b2a", "#b8b0a4", "#3a2a1e"][v % 4], skin: SKINS[v % 4],
  ...(v % 2 ? { dress: ["#8c3b4a", "#2f5f6a", "#d9a441"][v % 3] } : {}) });
const ENGINEER: Outfit = { jacket: "#e8e2d4", pants: "#3b3f52", boots: "#3a2a22", hat: "hair", hair: "#26222e", skin: SKINS[2] };

const put = (cam: CamInfo, out: Stage, who: Who, p: [number, number, number], fo: FrontOpts, scale = 1, mirror = false) => {
  const pl = person(cam, who, p[0], p[1], p[2], front, fo, {}, scale);
  if (mirror) pl.mirror = true;
  out.places.push(pl);
  blob(out, p[0], Math.min(p[1], 0.45), p[2], scale);
};
const ferWho = { i: 7, o: FERRUCCIO, okey: "ferruccio" };
const enzoWho = { i: 21, o: ENZO, okey: "enzo" };
const wWho = (k: number) => ({ i: 31 + k, o: WORKER(k), okey: `worker${k}` });
const sWho = (k: number) => ({ i: 61 + k, o: STAFF(k), okey: `staff${k}` });

type Mood = "cheer" | "work" | "watch";
/** barisan tokoh latar beraktivitas: sorak melompat / bekerja / menonton menunjuk */
const crowd = (cam: CamInfo, out: Stage, cx: number, list: [number, number][], mood: Mood, t: number, base = 0, scale = 0.98) => {
  list.forEach(([dx, z], k) => {
    const v = base + k, ph = t * (2.1 + (v % 3) * 0.35) + v * 1.7;
    const jump = mood === "cheer" ? Math.abs(Math.sin(ph)) * 0.16 : Math.abs(Math.sin(ph * 0.6)) * 0.03;
    const arms: FrontOpts["arms"] = mood === "cheer" ? (k % 2 ? "cheer" : "up")
      : mood === "work" ? (k % 3 === 0 ? "hold" : k % 3 === 1 ? "fist" : "point")
      : (k % 2 ? "point" : "up");
    put(cam, out, wWho(v), [cx + dx, jump, z],
      { mode: "stand", expr: mood === "work" && k % 3 === 2 ? "neutral" : k % 3 === 1 ? "laugh" : "grin",
        arms, wave: Math.sin(ph) * 0.8, look: Math.sin(t * 0.7 + v) * 0.6, blink: lidAt(t, 31 + v) }, scale * (0.94 + (v % 4) * 0.035));
  });
};
/** tokoh latar berjalan bolak-balik (tampak samping) */
const walker = (cam: CamInfo, out: Stage, who: Who, x0: number, x1: number, z: number, t: number, speed = 0.55, expr: Expr = "grin") => {
  const span = Math.abs(x1 - x0), cyc = (t * speed) % (2 * span), dir = cyc < span ? 1 : -1;
  const x = dir > 0 ? x0 + cyc : x1 - (cyc - span);
  const view = viewOf(cam, x, z, dir * Math.sign(x1 - x0), 0);
  out.places.push(person(cam, who, x, 0, z, view, { mode: "stroll", phase: (t * speed) / 1.5, expr, blink: lidAt(t, who.i) },
    { mode: "march", phase: (t * speed) / 1.5, expr, blink: lidAt(t, who.i) }, 0.98));
  blob(out, x, 0, z, 0.98);
};
const dust = (out: Stage, x: number, y: number, z: number, t: number, n = 3, spread = 0.9) => {
  for (let i = 0; i < n; i++) {
    const u = ((t * 1.4 + i / n) % 1);
    out.fx.push({ key: `puff|${q(u, 24)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, u),
      x: x - u * spread, y: y + u * 0.35, z, w: 0.9 + u * 1.5, h: 0.9 + u * 1.5, soft: true });
  }
};
const smoke = (out: Stage, x: number, y: number, z: number, t: number) => {
  for (let i = 0; i < 4; i++) {
    const u = ((t * 0.8 + i / 4) % 1);
    out.fx.push({ key: `puff|${q(u, 24)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, u),
      x: x + Math.sin(t * 3 + i * 2) * 0.2 - u * 0.5, y: y + u * 1.5, z, w: 1 + u * 2, h: 1 + u * 2, soft: true });
  }
};
const leaves = (out: Stage, cx: number, t: number, n = 7) => {
  for (let i = 0; i < n; i++) {
    const u = ((t * 0.16 + i / n) % 1), x = cx - 6 + u * 12, y = 0.5 + ((i * 37) % 10) / 4 + Math.sin(t * 2.4 + i * 2.1) * 0.4;
    out.fx.push({ key: `leaf|${i % 3}`, cw: 120, ch: 120, rot: t * 2 + i,
      draw: (p) => { p.ell(60, 60, 34, 18, ["#74ad4c", "#e0a83a", "#c47a5c"][i % 3], 6, 0, 360, 30); },
      x, y, z: 2.6 - (i % 3) * 1.4, w: 0.34, h: 0.34, soft: true });
  }
};
const burst = (out: Stage, x: number, y: number, z: number, t: number, t0: number, col = "#ffd84a") => {
  const u = (t - t0) / 0.55;
  if (u < 0 || u > 1) return;
  out.fx.push({ key: `burst|${col}|${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, col),
    x, y, z, w: 2.6, h: 2.6, soft: true });
};
const seatedDriver = (cam: CamInfo, out: Stage, who: Who, name: string, t: number, expr: Expr, arms: FrontOpts["arms"]) => {
  const p = dynPose(name, t); if (!p) return;
  const sx = p.x - Math.cos(p.yaw) * 0.78, sz = p.z + Math.sin(p.yaw) * 0.78;
  put(cam, out, who, [sx, 1.02 + p.y, sz], { mode: "sit", expr, arms, look: 0.4, blink: lidAt(t, who.i), tilt: Math.sin(t * 5.5) * 0.03 }, 1.04);
};

/** siapa tampil di shot `id` pada waktu t: padat di semua lapisan, ekspresi cue mengikuti kata */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  switch (id) {
    case 1: { // hook: Ferruccio besar tersinggung, supercar melesat di belakang
      crowd(cam, out, JALAN, [[-2.7, -3.1], [-1.8, -3.3], [1.7, -3.2], [2.7, -3.0], [3.5, -3.4]], "watch", t, 0);
      crowd(cam, out, JALAN, [[-2.3, 4.4], [2.4, 4.4]], "cheer", t, 8, 1.08);
      put(cam, out, ferWho, [JALAN - 0.9, 0, 1.7],
        { mode: "stand", expr: cue(t, [[0, "grin"], [2.42, "shock"], [2.95, "stern"]]) as Expr,
          arms: cue(t, [[0, "point"], [2.9, "fist"]]) as FrontOpts["arms"], look: 1, blink: lidAt(t, 7), tilt: -0.03 }, 1.22);
      const mp = dynPose("miuraJalan", t);
      if (mp && t > 1.3 && t < 3.1) dust(out, mp.x - 2.7, 0.45, mp.z, t, 4, 1.6);
      leaves(out, JALAN, t, 5);
      break;
    }
    case 2: { // ladang: traktor melintas + pekerja + Ferruccio bangga
      crowd(cam, out, LADANG, [[-2.8, -1.2], [-2.0, -2.6], [2.1, -2.4], [3.0, -1.1], [-3.6, -4.6], [3.8, -4.9], [1.2, -5.6], [-1.3, -5.9]], "work", t, 0);
      walker(cam, out, wWho(12), LADANG - 6.5, LADANG + 6.5, 3.6, t, 0.6);
      walker(cam, out, wWho(13), LADANG + 5.5, LADANG - 5.5, -0.4, t + 4, 0.5);
      seatedDriver(cam, out, wWho(14), "tractorLadang", t, "grin", "hold");
      put(cam, out, ferWho, [LADANG - 0.75, 0, 1.3],
        { mode: "stand", expr: cue(t, [[0, "grin"], [5.6, "laugh"], [9.2, "grin"]]) as Expr, arms: "point", look: 1, blink: lidAt(t, 7) }, 1.12);
      leaves(out, LADANG, t, 5);
      break;
    }
    case 3: { // mobil merah tiba, sorak
      crowd(cam, out, LADANG, [[-2.7, -1.4], [-1.9, -2.8], [2.9, -2.2], [3.7, -0.9], [-3.7, -4.8], [1.4, -5.4]], t > 13.6 ? "cheer" : "work", t, 2);
      crowd(cam, out, LADANG, [[-2.4, 4.5], [2.5, 4.5]], "cheer", t, 16, 1.05);
      walker(cam, out, wWho(18), LADANG - 6, LADANG + 6, 3.7, t, 0.65, "laugh");
      put(cam, out, ferWho, [LADANG - 0.55, Math.abs(Math.sin(t * 3.2)) * (t > 14.4 ? 0.1 : 0.02), 1.55],
        { mode: "stand", expr: cue(t, [[0, "grin"], [12.4, "shock"], [13.4, "laugh"]]) as Expr,
          arms: cue(t, [[0, "point"], [13.2, "cheer"]]) as FrontOpts["arms"], look: 1, blink: lidAt(t, 7) }, 1.14);
      if (t > 12.2 && t < 14.7) { const cp = dynPose("classicLadang", t); if (cp) dust(out, cp.x + 2.7, 0.4, cp.z, t, 3, -1.2); }
      burst(out, LADANG + 2.4, 1.7, 0.9, t, 14.55);
      break;
    }
    case 4: { // bengkel: mobil bergetar di lift, asap kopling
      crowd(cam, out, BENGKEL, [[-2.4, -2.2], [2.8, -2.4], [-3.2, -0.4], [3.4, -0.2], [1.9, -3.6], [-1.7, -3.8]], "work", t, 4);
      put(cam, out, wWho(20), [BENGKEL - 1.35, 0, 0.7], { mode: "stand", expr: "nervous", arms: "up", wave: Math.sin(t * 6) * 0.7, blink: lidAt(t, 51) }, 1.02);
      put(cam, out, ferWho, [BENGKEL - 1.15, 0, 1.7],
        { mode: "stand", expr: cue(t, [[0, "nervous"], [18.6, "stern"]]) as Expr, arms: "fist", look: 1, blink: lidAt(t, 7), tilt: 0.03 }, 1.1);
      smoke(out, BENGKEL + 1.6, 1.5, -0.9, t);
      out.fx.push({ key: `creak|${q(t, 20)}`, cw: 300, ch: 300, draw: (p) => fxCreak(p, t), x: BENGKEL + 0.7, y: 2.6, z: -0.6, w: 1.3, h: 1.3, soft: true });
      break;
    }
    case 5: { // dua kopling mirip, harga beda jauh
      crowd(cam, out, BENGKEL, [[4.4, -2.3], [5.4, -0.3], [2.8, -3.7], [-4.8, -2.6], [0.9, -4.1]], "work", t, 6);
      put(cam, out, wWho(22), [BENGKEL - 4.05, 0, 1.85], { mode: "stand", expr: cue(t, [[0, "neutral"], [23.1, "shock"], [24.4, "grin"]]) as Expr,
        arms: "point", look: 1, blink: lidAt(t, 53) }, 1.04);
      put(cam, out, ferWho, [BENGKEL - 1.05, 0, 1.85],
        { mode: "stand", expr: cue(t, [[0, "nervous"], [23.2, "shock"], [25.6, "stern"]]) as Expr,
          arms: cue(t, [[0, "hold"], [23.2, "up"], [25.8, "point"]]) as FrontOpts["arms"], look: -1, blink: lidAt(t, 7) }, 1.12, true);
      burst(out, BENGKEL - 2.75, 1.55, 2.3, t, 23.25, "#fff3b0");
      burst(out, BENGKEL + 3.55, 1.7, 2.7, t, 26.4, "#7ab648");
      smoke(out, BENGKEL + 1.8, 1.2, -0.9, t);
      break;
    }
    case 6: { // kantor: menunggu lama, staf sibuk lalu-lalang
      put(cam, out, sWho(0), [KANTOR - 3.1, 0.42, 3.35], { mode: "sit", expr: "neutral", arms: "hold", wave: Math.sin(t * 7) * 0.5, blink: lidAt(t, 61) }, 0.98);
      put(cam, out, sWho(1), [KANTOR + 3.3, 0.42, 3.55], { mode: "sit", expr: "grin", arms: "hold", wave: Math.cos(t * 6.4) * 0.5, blink: lidAt(t, 62) }, 0.98);
      put(cam, out, sWho(2), [KANTOR - 3.9, 0.42, -0.15], { mode: "sit", expr: "neutral", arms: "hold", blink: lidAt(t, 63) }, 0.98);
      walker(cam, out, sWho(3), KANTOR - 5.5, KANTOR + 5.5, 1.5, t, 0.7, "neutral");
      walker(cam, out, sWho(4), KANTOR + 4.5, KANTOR - 4.5, -2.9, t + 3, 0.6, "grin");
      put(cam, out, enzoWho, [KANTOR + 0.15, 0, -1.2], { mode: "stand", expr: "stern", arms: "hold", look: -1, blink: lidAt(t, 21) }, 1.08);
      put(cam, out, ferWho, [KANTOR - 1.55, 0.42, 2.15],
        { mode: "sit", expr: cue(t, [[0, "nervous"], [29.3, "stern"], [31.6, "nervous"]]) as Expr, arms: "hold",
          look: Math.sin(t * 1.1) * 0.9, blink: lidAt(t, 7), headTilt: Math.sin(t * 0.9) * 0.07 }, 1.08);
      break;
    }
    case 7: { // hinaan: Enzo berdiri menunjuk, Ferruccio mengecil lalu keras kepala
      crowd(cam, out, KANTOR, [[-2.3, 0.6], [-2.0, -1.6], [2.2, 0.9], [2.7, -1.2], [-2.8, 2.6], [3.0, 2.8]], t > 36 ? "watch" : "work", t, 24);
      const shrink = 1.08 - 0.15 * (t < 36.1 ? 0 : t < 38.8 ? (t - 36.1) / 2.7 : Math.max(0, 1 - (t - 38.8) / 0.7));
      put(cam, out, ferWho, [KANTOR - 1.4, 0, 1.0],
        { mode: "stand", expr: cue(t, [[0, "stern"], [36.05, "nervous"], [38.7, "stern"]]) as Expr,
          arms: cue(t, [[0, "point"], [36.05, "hold"], [38.9, "fist"]]) as FrontOpts["arms"], look: 1, blink: lidAt(t, 7), tilt: -0.04 }, shrink);
      put(cam, out, enzoWho, [KANTOR + 0.4, 0, -0.7],
        { mode: "stand", expr: "stern", arms: cue(t, [[0, "hold"], [35.9, "point"]]) as FrontOpts["arms"],
          look: -1, blink: lidAt(t, 21), headTilt: 0.05, wave: t > 35.9 ? Math.sin(t * 4.5) * 0.35 : 0 }, 1.16, true);
      burst(out, KANTOR - 0.7, 2.2, 0.2, t, 36.05, "#ff9a7a");
      break;
    }
    case 8: { // lelucon: menyetir traktor, pabrik raksasa di belakang
      crowd(cam, out, PABRIK, [[-3.5, -0.6], [-2.7, -2.2], [3.0, -1.8], [3.9, -0.4], [-1.8, -3.1], [2.0, -3.3], [-4.4, 1.2], [4.6, 1.0]], t > 43.4 ? "cheer" : "work", t, 10);
      put(cam, out, wWho(26), [PABRIK + 9.4, 3.55, -6.8], { mode: "stand", expr: "grin", arms: "up", wave: Math.sin(t * 3) * 0.7, blink: lidAt(t, 57) }, 0.95);
      put(cam, out, wWho(27), [PABRIK + 9.0, 5.25, -7.2], { mode: "stand", expr: "laugh", arms: "cheer", blink: lidAt(t, 58) }, 0.95);
      walker(cam, out, wWho(28), PABRIK - 7, PABRIK + 7, 5.0, t, 0.7, "laugh");
      seatedDriver(cam, out, ferWho, "tractorPabrik", t, t > 42.7 ? "laugh" : "grin", t > 42.9 ? "cheer" : "hold");
      const tp = dynPose("tractorPabrik", t);
      if (tp) dust(out, tp.x - 1.9, 0.4, tp.z, t, 3, 1.1);
      burst(out, PABRIK + 0.5, 8.6, -6, t, 42.75);
      leaves(out, PABRIK, t, 5);
      break;
    }
    case 9: { // dua pabrik berhadapan
      crowd(cam, out, PETA, [[-3.4, 0.4], [-2.9, -1.8], [-2.3, 3.6], [3.4, 0.4], [2.9, -1.8], [2.4, 3.7], [-4.3, 2.6], [4.4, 2.8]], "cheer", t, 0);
      walker(cam, out, wWho(30), PETA - 6.5, PETA + 6.5, 2.9, t, 0.75, "laugh");
      walker(cam, out, wWho(31), PETA + 6, PETA - 6, -0.9, t + 5, 0.65);
      put(cam, out, { i: 41, o: ENGINEER, okey: "engineer" }, [PETA - 4.0, 0, -1.5],
        { mode: "stand", expr: "neutral", arms: "hold", look: 1, blink: lidAt(t, 41) }, 1.0);
      put(cam, out, ferWho, [PETA - 0.2, Math.abs(Math.sin(t * 3)) * 0.06, 2.75],
        { mode: "stand", expr: cue(t, [[0, "grin"], [47.8, "laugh"], [52.5, "grin"]]) as Expr, arms: "point", look: 1, blink: lidAt(t, 7) }, 1.14);
      leaves(out, PETA, t, 6);
      break;
    }
    case 10: { // target + insinyur pindah gerbang
      crowd(cam, out, PETA, [[-3.4, 0.4], [-2.9, -1.8], [3.4, 0.4], [2.9, -1.8], [-2.4, 3.7], [2.5, 3.8], [-4.4, 2.8], [4.5, 3.0]], "cheer", t, 8);
      const ek = Math.max(0, Math.min(1, (t - 59.0) / 2.7));
      const ex = PETA - 4.0 + ek * 8.0;
      if (ek > 0 && ek < 1) {
        const view = viewOf(cam, ex, -0.6, 1, 0);
        out.places.push(person(cam, { i: 41, o: ENGINEER, okey: "engineer" }, ex, 0, -0.6, view,
          { mode: "march", phase: t * 1.15, expr: "grin", blink: lidAt(t, 41) },
          { mode: "march", phase: t * 1.15, expr: "grin", blink: lidAt(t, 41) }, 1.02));
        blob(out, ex, 0, -0.6, 1.02);
      } else {
        put(cam, out, { i: 41, o: ENGINEER, okey: "engineer" }, [ex, ek >= 1 ? Math.abs(Math.sin(t * 3.4)) * 0.12 : 0, -0.6],
          { mode: "stand", expr: ek >= 1 ? "laugh" : "neutral", arms: ek >= 1 ? "cheer" : "hold", look: 1, blink: lidAt(t, 41) }, 1.02);
      }
      put(cam, out, ferWho, [PETA - 0.2, 0, 2.75],
        { mode: "stand", expr: cue(t, [[0, "grin"], [59.0, "laugh"]]) as Expr,
          arms: cue(t, [[0, "shrug"], [57.6, "point"], [59.2, "cheer"]]) as FrontOpts["arms"], look: 1, blink: lidAt(t, 7) }, 1.14);
      burst(out, PETA + 4.0, 3.2, -2.2, t, 61.65);
      leaves(out, PETA, t, 5);
      break;
    }
    case 11: { // 350 GT keluar gerbang
      crowd(cam, out, PABRIK, [[-3.6, 2.4], [-2.9, 0.6], [3.6, 2.5], [4.3, 0.8], [-2.1, -2.6], [2.4, -2.8], [-4.5, -0.8], [5.0, -0.6]], "cheer", t, 16);
      crowd(cam, out, PABRIK, [[-2.5, 5.2], [2.6, 5.2]], "cheer", t, 32, 1.06);
      put(cam, out, ferWho, [PABRIK - 2.0, Math.abs(Math.sin(t * 3.4)) * 0.09, 2.6],
        { mode: "stand", expr: "laugh", arms: "cheer", look: 1, blink: lidAt(t, 7) }, 1.12);
      const gp = dynPose("gt350", t);
      if (gp && t > 62.3 && t < 66.4) dust(out, gp.x - 2.7, 0.4, gp.z, t, 4, 1.4);
      burst(out, PABRIK + 0.5, 8.4, -6, t, 64.2);
      leaves(out, PABRIK, t, 6);
      break;
    }
    case 12: { // Miura 110 cm: bandingkan tinggi dengan tokoh
      crowd(cam, out, JALAN, [[-2.9, -3.2], [-2.0, -3.4], [2.2, -3.3], [3.1, -3.1], [3.9, -3.5]], "watch", t, 4);
      crowd(cam, out, JALAN, [[-2.5, 4.5], [2.6, 4.5]], "cheer", t, 20, 1.06);
      put(cam, out, wWho(35), [JALAN - 2.05, 0, 1.15], { mode: "stand", expr: "shock", arms: "point", look: 1, blink: lidAt(t, 66) }, 0.74);
      put(cam, out, ferWho, [JALAN - 1.15, 0, 0.85],
        { mode: "stand", expr: cue(t, [[0, "grin"], [69.6, "laugh"], [71.4, "shock"], [72.2, "laugh"]]) as Expr,
          arms: "point", look: 1, blink: lidAt(t, 7), tilt: 0.04 }, 1.12);
      burst(out, JALAN + 0.55, 1.75, -0.2, t, 71.45, "#ffb84d");
      leaves(out, JALAN, t, 6);
      break;
    }
    case 13: { // Miura melesat, penonton sorak, banteng di ladang
      crowd(cam, out, JALAN, [[-3.5, -3.2], [-2.4, -3.4], [-1.2, -3.2], [1.1, -3.4], [2.4, -3.2], [3.6, -3.4]], "cheer", t, 12);
      crowd(cam, out, JALAN, [[-2.9, 4.5], [-1.5, 4.7], [1.7, 4.7], [3.1, 4.5]], "cheer", t, 24, 1.07);
      put(cam, out, ferWho, [JALAN - 3.1, Math.abs(Math.sin(t * 3.6)) * 0.1, 2.9],
        { mode: "stand", expr: "laugh", arms: "cheer", look: 1, blink: lidAt(t, 7) }, 1.12);
      const mp = dynPose("miuraJalan", t);
      if (mp && t > 73.2 && t < 77.7) dust(out, mp.x - 2.7, 0.45, mp.z, t, 5, 1.8);
      leaves(out, JALAN, t, 9);
      break;
    }
    case 14: { // plaza: logo banteng, Enzo mengangkat bahu
      crowd(cam, out, PLAZA, [[-3.4, -1.6], [-2.6, 0.4], [3.0, -1.8], [3.8, 0.2], [-4.2, 1.8], [4.4, 2.0]], "cheer", t, 2);
      crowd(cam, out, PLAZA, [[-2.7, 4.6], [-1.3, 4.9], [1.6, 4.9], [3.0, 4.6]], "cheer", t, 28, 1.07);
      walker(cam, out, wWho(38), PLAZA - 7, PLAZA + 7, 3.4, t, 0.7, "laugh");
      put(cam, out, enzoWho, [PLAZA + 3.35, 0, 1.35],
        { mode: "stand", expr: cue(t, [[0, "stern"], [82.4, "neutral"]]) as Expr,
          arms: cue(t, [[0, "hold"], [82.4, "shrug"]]) as FrontOpts["arms"], look: -1, blink: lidAt(t, 21) }, 1.08, true);
      put(cam, out, ferWho, [PLAZA - 0.85, Math.abs(Math.sin(t * 3.1)) * 0.07, 2.0],
        { mode: "stand", expr: cue(t, [[0, "laugh"], [82.4, "grin"], [84.6, "laugh"]]) as Expr,
          arms: cue(t, [[0, "cheer"], [80.6, "point"], [82.4, "shrug"], [84.8, "cheer"]]) as FrontOpts["arms"], look: 0, blink: lidAt(t, 7) }, 1.16);
      burst(out, PLAZA, 6.2, -5.2, t, 78.15, "#ffd84a");
      leaves(out, PLAZA, t, 6);
      break;
    }
    case 15: { // penutup: menunjuk penonton, supercar meluncur, kerumunan sorak
      crowd(cam, out, PLAZA, [[-3.4, -1.6], [-2.6, 0.4], [3.1, -1.9], [3.9, 0.1], [-4.3, 1.9], [4.5, 2.1], [-2.0, -2.9], [2.2, -3.1]], "cheer", t, 6);
      crowd(cam, out, PLAZA, [[-2.8, 4.7], [-1.4, 5.0], [1.6, 5.0], [3.0, 4.7]], "cheer", t, 36, 1.08);
      put(cam, out, enzoWho, [PLAZA + 3.5, 0, 1.5], { mode: "stand", expr: "neutral", arms: "shrug", look: -1, blink: lidAt(t, 21) }, 1.06, true);
      put(cam, out, ferWho, [PLAZA - 0.85, Math.abs(Math.sin(t * 3.3)) * 0.08, 2.05],
        { mode: "stand", expr: cue(t, [[0, "grin"], [88.3, "laugh"]]) as Expr,
          arms: cue(t, [[0, "point"], [88.3, "cheer"]]) as FrontOpts["arms"], look: 0, blink: lidAt(t, 7) }, 1.18);
      const mp = dynPose("miuraPlaza", t);
      if (mp && t > 88.35 && t < 90.1) dust(out, mp.x - 2.7, 0.45, mp.z, t, 5, 1.8);
      burst(out, PLAZA, 6.4, -5.2, t, 88.4, "#ffd84a");
      leaves(out, PLAZA, t, 8);
      break;
    }
  }
  return out;
};
export { FPS };
