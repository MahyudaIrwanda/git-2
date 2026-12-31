// Timeline film penuh "Lamborghini vs Ferrari" (9:16, 30 fps, 2705 frame = 90,17 dtk,
// pas workflow render-vasa existing: 20 potongan x 136 frame).
// VO dipadatkan dari 93,16 dtk: jeda antar beat 0,55->0,38, antar kalimat 0,28->0,19,
// lead 0,30->0,18; ucapan berakhir 90,05 dtk. Beat mulai (dtk): 1=0,23 2=3,61 3=16,55
// 4=27,64 5=40,13 6=45,50 7=62,10 8=78,06. Arahan Mahyuda: ramai, minim ruang kosong ->
// kamera rapat, set padat, tokoh latar + kendaraan + bendera/burung/partikel selalu bergerak.
// Set dipisah sumbu x: ladang 0, bengkel 100, kantor 200, pabrik 300, peta 400, jalan 500, plaza 600.

export const FPS = 30;
export const TOTAL = 2705;
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const seg = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const LADANG = 0, BENGKEL = 100, KANTOR = 200, PABRIK = 300, PETA = 400, JALAN = 500, PLAZA = 600;

export type Light = "day" | "golden";
export type Crowd = string;
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
const T0 = (t: number) => t;
// 1 hook jalan | 2-3 ladang+Ferrari merah | 4-5 bengkel kopling | 6-7 kantor Enzo |
// 8 lelucon traktor/pabrik | 9-10 dua pabrik + insinyur pindah | 11 350 GT keluar |
// 12 Miura 110 cm | 13 Miura melesat + banteng | 14-15 plaza logo banteng golden
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 108, light: "day", crowd: "hook", tau: T0 },
  { id: 2, a: 108, b: 285, light: "day", crowd: "ladang", tau: T0 },
  { id: 3, a: 285, b: 496, light: "day", crowd: "ladang2", tau: T0 },
  { id: 4, a: 496, b: 618, light: "day", crowd: "bengkel", tau: T0 },
  { id: 5, a: 618, b: 829, light: "day", crowd: "bengkel2", tau: T0 },
  { id: 6, a: 829, b: 971, light: "day", crowd: "kantorWait", tau: T0 },
  { id: 7, a: 971, b: 1204, light: "day", crowd: "kantor", tau: T0 },
  { id: 8, a: 1204, b: 1365, light: "day", crowd: "joke", tau: T0 },
  { id: 9, a: 1365, b: 1646, light: "day", crowd: "peta", tau: T0 },
  { id: 10, a: 1646, b: 1863, light: "day", crowd: "peta2", tau: T0 },
  { id: 11, a: 1863, b: 1994, light: "day", crowd: "gt350", tau: T0 },
  { id: 12, a: 1994, b: 2189, light: "day", crowd: "miura", tau: T0 },
  { id: 13, a: 2189, b: 2342, light: "day", crowd: "miuraRun", tau: T0 },
  { id: 14, a: 2342, b: 2561, light: "golden", crowd: "plaza", tau: T0 },
  { id: 15, a: 2561, b: TOTAL, light: "golden", crowd: "plaza2", tau: T0 },
];
export const XFADE: Record<number, number> = { 4: 10, 6: 10, 8: 10, 9: 12, 11: 10, 12: 10, 14: 12 };
export const FLASH_AT = 98; // kilat putih tepat setelah "dihina" (3,23 dtk)

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- kendaraan / benda bergerak (pose murni dari t) ----------------
// Roda menyatu dengan bodi (Batch merged) -> tidak berputar pisah; gerak dijual lewat
// translasi + bob/pitch halus + debu + kamera tracking.
export type DynPose = { x: number; y: number; z: number; yaw: number; pitch?: number; roll?: number; scale?: number };
const bob = (t: number, a = 0.02, hz = 7) => Math.abs(Math.sin(t * hz)) * a;
export const dynPose = (name: string, t: number): DynPose | null => {
  switch (name) {
    case "tractorLadang": {
      const u = (t % 26) / 26, tri = u < 0.5 ? u * 2 : 2 - u * 2;
      return { x: LADANG - 7 + tri * 14, y: bob(t, 0.03, 6), z: -3.4, yaw: u < 0.5 ? 0.06 : Math.PI - 0.06, pitch: Math.sin(t * 6) * 0.012 };
    }
    case "classicLadang": {
      const k = seg(t, 12.2, 14.6);
      return { x: lerp(LADANG + 10.5, LADANG + 2.75, k), y: bob(t, 0.015, 9) * (1 - k), z: 0.85, yaw: Math.PI + 0.1, pitch: Math.sin(t * 9) * 0.01 * (1 - k) };
    }
    case "classicBengkel": {
      const shake = t < 20.4 ? 1 : Math.max(0, 1 - (t - 20.4) / 0.8);
      const y = lerp(0.82, 0.12, seg(t, 20.6, 22.2));
      return { x: BENGKEL + 0.7 + Math.sin(t * 47) * 0.02 * shake, y: y + Math.abs(Math.sin(t * 31)) * 0.03 * shake,
        z: -0.9, yaw: 0.14, roll: Math.sin(t * 39) * 0.014 * shake, pitch: Math.sin(t * 43) * 0.01 * shake };
    }
    case "tractorPabrik": {
      if (t > 45.6) return { x: PABRIK - 7.8, y: 0, z: 2.5, yaw: -0.08 };
      const k = seg(t, 40.0, 45.4);
      return { x: lerp(PABRIK - 3.6, PABRIK + 0.4, k), y: bob(t, 0.035, 5.5), z: 2.5, yaw: -0.08, pitch: Math.sin(t * 5.5) * 0.014 };
    }
    case "gt350": {
      const k = seg(t, 62.3, 66.3);
      return { x: lerp(PABRIK - 6.5, PABRIK + 4.6, k), y: bob(t, 0.012, 10) * (k > 0 && k < 1 ? 1 : 0), z: 0.7, yaw: -0.05 };
    }
    case "miuraJalan": {
      if (t < 4) { const k = seg(t, 1.35, 2.95); return { x: lerp(JALAN - 8.5, JALAN + 8.5, k), y: 0, z: -1.0, yaw: 0.03, pitch: -0.012 }; }
      if (t < 72.9) return { x: JALAN + 0.55, y: 0, z: -0.25, yaw: -0.16 };
      const k = seg(t, 73.2, 77.6); return { x: lerp(JALAN - 7.5, JALAN + 9.5, k), y: bob(t, 0.01, 12), z: 0.35, yaw: 0.02, pitch: -0.014 };
    }
    case "tractorJalan": return { x: JALAN - 3.4, y: bob(t, 0.012, 4), z: 2.7, yaw: 0.5 };
    case "miuraPlaza": {
      const k = seg(t, 88.35, 90.05);
      return { x: lerp(PLAZA + 2.0, PLAZA + 12.5, k), y: bob(t, 0.01, 12) * (k > 0 && k < 1 ? 1 : 0), z: 0.1 - k * 0.8, yaw: -0.32 + k * 0.3, pitch: -0.014 * k };
    }
    case "tractorPlaza": return { x: PLAZA - 2.6, y: 0, z: 0.9, yaw: 0.45 };
    case "craneArm": return { x: PABRIK + 6.4, y: 7.6, z: -6.5, yaw: Math.sin(t * 0.35) * 0.55 };
    default: {
      if (name.startsWith("lineCar")) {
        const i = Number(name.slice(7)) || 0;
        const u = ((t * 0.55 + i * 4.6) % 13.8) - 6.9;
        return { x: PABRIK + u, y: 0.32, z: -3.9, yaw: 0, scale: 0.82 };
      }
      if (name.startsWith("bird")) {
        const i = Number(name.slice(4)) || 0;
        const base = [LADANG, PABRIK, JALAN, PLAZA][i % 4];
        const u = ((t * (0.9 + (i % 3) * 0.25) + i * 7.3) % 34) - 17;
        return { x: base + u, y: 7.5 + (i % 3) * 1.3 + Math.sin(t * 2.2 + i) * 0.35, z: -13 - (i % 4) * 2.5, yaw: Math.PI / 2, roll: Math.sin(t * 9 + i * 2) * 0.5 };
      }
      return null;
    }
  }
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 44, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const pushK = (f: number, f0: number, rate: number, punch = 0, punchDur = 30) =>
  Math.exp(-rate * Math.max(0, f - f0) - punch * Math.min(punchDur, Math.max(0, f - f0)));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: (f) => dolly([JALAN - 0.2, 1.75, 8.2], [JALAN - 0.55, 1.82, 0.4], pushK(f, 0, 0.0022, 0.004, 40), { fov: 44, roll: 0.03 }) },
      { f: 74, dur: 20, s: (f) => dolly([JALAN + 0.3, 1.7, 7.6], [JALAN - 0.4, 1.55, 0.2], pushK(f, 74, 0.002), { fov: 43, roll: -0.035 }) }],
  2: [{ f: 108, s: (f) => dolly([LADANG + 0.7, 2.2, 10.6], [LADANG - 0.1, 1.65, -2.0], pushK(f, 108, 0.0018), { fov: 46, roll: 0.02 }) },
      { f: 205, dur: 34, s: (f) => dolly([LADANG - 0.4, 1.95, 9.2], [LADANG - 0.5, 1.55, -1.0], pushK(f, 205, 0.002), { fov: 45, roll: -0.025 }) }],
  3: [{ f: 285, s: (f) => dolly([LADANG + 0.3, 1.8, 9.0], [LADANG + 0.4, 1.3, 0.1], pushK(f, 285, 0.0018), { fov: 45, roll: -0.02 }) },
      { f: 398, cut: true, s: (f) => dolly([LADANG + 0.15, 1.7, 8.6], [LADANG + 0.45, 1.3, 0.4], pushK(f, 398, 0.0022, 0.004, 30), { fov: 43, roll: 0.03 }) }],
  4: [{ f: 496, s: (f) => dolly([BENGKEL - 0.3, 1.7, 8.8], [BENGKEL - 0.1, 1.82, -0.9], pushK(f, 496, 0.0018), { fov: 45, roll: 0.025 }) }],
  5: [{ f: 618, s: (f) => dolly([BENGKEL - 0.7, 1.65, 8.4], [BENGKEL - 0.5, 1.6, 0.3], pushK(f, 618, 0.0018), { fov: 44, roll: -0.02 }) },
      { f: 718, cut: true, s: (f) => dolly([BENGKEL - 0.85, 1.55, 7.9], [BENGKEL - 1.0, 1.55, 0.9], pushK(f, 718, 0.0022, 0.004, 30), { fov: 42, roll: 0.03 }) }],
  6: [{ f: 829, s: (f) => dolly([KANTOR - 0.7, 1.8, 8.8], [KANTOR - 0.6, 1.85, -1.2], pushK(f, 829, 0.0018), { fov: 45, roll: 0.02 }) }],
  7: [{ f: 971, s: (f) => dolly([KANTOR - 0.35, 1.8, 8.9], [KANTOR - 0.6, 1.8, -0.4], pushK(f, 971, 0.0018), { fov: 44, roll: -0.02 }) },
      { f: 1080, cut: true, s: (f) => dolly([KANTOR - 0.3, 1.72, 8.0], [KANTOR - 0.65, 1.75, -0.2], pushK(f, 1080, 0.002, 0.005, 34), { fov: 42, roll: 0.045 }) }],
  8: [{ f: 1204, s: (f) => { const cx = PABRIK - 3.4 + seg(f / FPS, 40.0, 45.4) * 4.0;
          return dolly([cx + 1.7, 1.7, 9.2], [cx + 0.5, 1.55, 2.3], pushK(f, 1204, 0.0016), { fov: 44, roll: 0.02 }); } },
      { f: 1280, dur: 66, s: (f) => dolly([PABRIK + 0.7, 3.5, 15.8], [PABRIK + 0.2, 2.7, -3.2], pushK(f, 1280, 0.0012), { fov: 47, roll: -0.02 }) }],
  9: [{ f: 1365, s: (f) => dolly([PETA + 0.2, 3.0, 13.8], [PETA, 2.1, -4.0], pushK(f, 1365, 0.0014), { fov: 48, roll: 0.018 }) },
      { f: 1502, cut: true, s: (f) => dolly([PETA - 0.5, 2.0, 10.2], [PETA + 0.2, 1.6, -1.0], pushK(f, 1502, 0.002), { fov: 45, roll: -0.028 }) },
      { f: 1592, dur: 36, s: (f) => dolly([PETA + 0.8, 2.7, 12.8], [PETA + 0.3, 2.0, -3.2], pushK(f, 1592, 0.0014), { fov: 47, roll: 0.02 }) }],
  10: [{ f: 1646, s: (f) => dolly([PETA - 1.2, 2.0, 10.8], [PETA - 0.4, 1.55, -1.0], pushK(f, 1646, 0.0016), { fov: 46, roll: -0.02 }) },
       { f: 1772, dur: 44, s: (f) => dolly([PETA + 1.8, 2.0, 10.6], [PETA + 1.3, 1.55, -1.0], pushK(f, 1772, 0.0016), { fov: 46, roll: 0.025 }) }],
  11: [{ f: 1863, s: (f) => dolly([PABRIK - 1.0, 2.0, 11.8], [PABRIK - 0.5, 1.65, -2.4], pushK(f, 1863, 0.0015), { fov: 46, roll: 0.02 }) },
       { f: 1932, dur: 40, s: (f) => dolly([PABRIK + 2.2, 1.9, 11.2], [PABRIK + 1.9, 1.5, -1.6], pushK(f, 1932, 0.0018), { fov: 45, roll: -0.025 }) }],
  12: [{ f: 1994, s: (f) => dolly([JALAN + 0.2, 1.65, 9.6], [JALAN + 0.05, 1.1, -0.2], pushK(f, 1994, 0.0018), { fov: 45, roll: -0.02 }) },
       { f: 2096, cut: true, s: (f) => dolly([JALAN - 0.25, 1.55, 8.9], [JALAN - 0.1, 1.05, 0.1], pushK(f, 2096, 0.002, 0.004, 30), { fov: 43, roll: 0.03 }) }],
  13: [{ f: 2189, s: (f) => {
          const t = f / FPS, k = seg(t, 73.2, 77.6), cx = lerp(JALAN - 3.4, JALAN + 3.6, k);
          return dolly([cx, 1.7, 9.4], [cx + 0.5, 1.05, -0.6], pushK(f, 2189, 0.0012), { fov: 46, roll: -0.025 });
        } }],
  14: [{ f: 2342, s: (f) => dolly([PLAZA + 0.1, 2.3, 11.6], [PLAZA, 2.5, -2.4], pushK(f, 2342, 0.0015), { fov: 46, roll: 0.02 }) },
       { f: 2448, cut: true, s: (f) => dolly([PLAZA - 0.6, 2.0, 9.8], [PLAZA - 0.3, 2.2, -1.6], pushK(f, 2448, 0.0018, 0.003, 30), { fov: 45, roll: -0.028 }) }],
  15: [{ f: 2561, s: (f) => dolly([PLAZA - 0.2, 2.0, 10.2], [PLAZA - 0.1, 2.0, -0.6], pushK(f, 2561, 0.0016), { fov: 45, roll: 0.025 }) },
       { f: 2646, dur: 52, s: (f) => dolly([PLAZA + 0.5, 3.8, 14.6], [PLAZA + 0.4, 2.5, -2.6], pushK(f, 2646, 0.001), { fov: 47, roll: -0.015 }) }],
};

const KICKS: [number, number][] = [[2.95, 0.5], [14.55, 0.35], [20.45, 0.6], [36.05, 0.55], [42.72, 0.5], [66.3, 0.4], [77.6, 0.45], [88.35, 0.5]];
export const kickAt = (t: number) => {
  let s = 0;
  for (const [kt, amp] of KICKS) {
    const f = Math.round((t - kt) * FPS);
    if (f >= 0 && f < 7) s += amp * (f % 2 ? -1 : 1) * (1 - f / 7);
  }
  return s * 0.012;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), k = kickAt(f / FPS);
  if (k) { c.pos = [c.pos[0] + k, c.pos[1] + Math.abs(k) * 0.7, c.pos[2]]; c.roll += k * 0.6; }
  return c;
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 11, focus: () => [JALAN - 0.9, 1.9, 1.6] },
  { f: 108, cInf: 7, focus: () => [LADANG - 1.2, 1.8, 1.2] },
  { f: 285, cInf: 9, focus: () => [LADANG - 0.6, 1.7, 1.0] },
  { f: 496, cInf: 9, focus: () => [BENGKEL + 0.7, 1.6, -0.9] },
  { f: 618, cInf: 11, focus: () => [BENGKEL - 1.4, 1.6, 1.4] },
  { f: 829, cInf: 9, focus: () => [KANTOR - 1.7, 1.7, 1.8] },
  { f: 971, cInf: 11, focus: () => [KANTOR + 0.4, 1.9, -0.6] },
  { f: 1204, cInf: 9, focus: (f) => [PABRIK - 3.4 + seg(f / FPS, 40, 45.4) * 4, 1.9, 2.5] },
  { f: 1365, cInf: 5, focus: () => [PETA, 1.8, 2.4] },
  { f: 1646, cInf: 7, focus: () => [PETA, 1.7, 0.8] },
  { f: 1863, cInf: 7, focus: (f) => [PABRIK - 6.5 + seg(f / FPS, 62.3, 66.3) * 11.1, 1.1, 0.7] },
  { f: 1994, cInf: 10, focus: () => [JALAN - 0.9, 1.5, 0.6] },
  { f: 2189, cInf: 6, focus: (f) => [JALAN - 7.5 + seg(f / FPS, 73.2, 77.6) * 17, 0.9, 0.35] },
  { f: 2342, cInf: 8, focus: () => [PLAZA - 0.7, 1.9, 1.8] },
  { f: 2561, cInf: 9, focus: () => [PLAZA - 0.7, 1.9, 1.8] },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
