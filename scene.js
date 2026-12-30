import * as THREE from 'three';

// Balapan 2 mobil 20 detik, deterministik: renderFrame(t) murni fungsi waktu.
const W = 1280, H = 720, DUR = 20;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0e2a);
scene.fog = new THREE.Fog(0x141038, 60, 240);

const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 600);

// ---------- util ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const seg = (t, a, b) => smooth((t - a) / (b - a));
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- cahaya ----------
scene.add(new THREE.HemisphereLight(0x8899ff, 0x221133, 0.85));
const moon = new THREE.DirectionalLight(0xbfd0ff, 1.6);
moon.position.set(-30, 55, -40);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -40; moon.shadow.camera.right = 40;
moon.shadow.camera.top = 40; moon.shadow.camera.bottom = -40;
moon.shadow.camera.far = 180;
scene.add(moon); scene.add(moon.target);
const sunset = new THREE.DirectionalLight(0xff7733, 1.1);
sunset.position.set(20, 8, -120);
scene.add(sunset);

// langit: bintang + bulan + matahari senja rendah
{
  const r = rng(7), pos = [];
  for (let i = 0; i < 900; i++) pos.push((r() - 0.5) * 700, 40 + r() * 220, -80 - r() * 320);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcdd8ff, size: 1.6, sizeAttenuation: false, fog: false })));
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(16, 40),
    new THREE.MeshBasicMaterial({ color: 0xffaa33, fog: false }));
  sunDisc.position.set(28, 15, -330); scene.add(sunDisc);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(34, 40),
    new THREE.MeshBasicMaterial({ color: 0xff6622, transparent: true, opacity: 0.25, fog: false }));
  glow.position.set(28, 15, -335); scene.add(glow);
}

// ---------- trek & kota (bergerak relatif, di-recycle modulo) ----------
const world = new THREE.Group(); scene.add(world);
const ROAD_LEN = 320;
{
  const road = new THREE.Mesh(new THREE.PlaneGeometry(15, ROAD_LEN),
    new THREE.MeshStandardMaterial({ color: 0x1a1c26, roughness: 0.55, metalness: 0.25 }));
  road.rotation.x = -Math.PI / 2; road.position.z = -ROAD_LEN / 2 + 30;
  road.receiveShadow = true; world.add(road);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, ROAD_LEN),
    new THREE.MeshStandardMaterial({ color: 0x11142a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -ROAD_LEN / 2 + 30);
  ground.receiveShadow = true; world.add(ground);
}
// marka jalan + pembatas + lampu: instanced-ish manual, digeser per frame
const movers = []; // {obj, baseZ}
function addMover(obj, z) { obj.position.z = z; world.add(obj); movers.push({ obj, z }); return obj; }
{
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const edgeL = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const edgeR = new THREE.MeshBasicMaterial({ color: 0xff2e88 });
  for (let i = 0; i < 44; i++) {
    const z = 24 - i * 8;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 3.2), dashMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.02, 0); addMover(dash, z);
    for (const [x, m] of [[-7.1, edgeL], [7.1, edgeR]]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 7.6), m);
      e.position.set(x, 0.11, 0); addMover(e, z);
    }
  }
  // gedung neon dua sisi
  const r = rng(42);
  const winMats = [0xffd97a, 0x9be7ff, 0xff9ad5, 0xb8ffb0].map(c =>
    new THREE.MeshBasicMaterial({ color: c }));
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const bw = 8 + r() * 10, bh = 12 + r() * 42, bd = 8 + r() * 8;
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.68 + r() * 0.1, 0.45, 0.10 + r() * 0.07), roughness: 0.9 }));
    body.position.y = bh / 2; b.add(body);
    const cols = Math.floor(bw / 1.8), rows = Math.floor(bh / 2.6);
    for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) {
      if (r() < 0.45) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), winMats[(r() * 4) | 0]);
      win.position.set(-bw / 2 + 1 + cx * 1.8, 2 + cy * 2.6, side > 0 ? -bd / 2 - 0.03 : bd / 2 + 0.03);
      if (side > 0) win.rotation.y = Math.PI;
      b.add(win);
    }
    // papan neon di atap
    const sign = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.7, 0.5, 0.3),
      new THREE.MeshBasicMaterial({ color: [0xff2e88, 0x00e5ff, 0xffaa00, 0x7c4dff][i % 4] }));
    sign.position.y = bh + 0.6; b.add(sign);
    b.position.x = side * (17 + r() * 14);
    addMover(b, 20 - Math.floor(i / 2) * 15 - r() * 6);
  }
  // lampu jalan
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x333a4d, roughness: 0.6, metalness: 0.6 });
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 7.5, 8), poleMat);
    pole.position.y = 3.75; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), poleMat);
    arm.position.set(-side * 1.1, 7.45, 0); g.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    bulb.position.set(-side * 2.2, 7.3, 0); g.add(bulb);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffbb66, transparent: true, opacity: 0.16 }));
    halo.position.copy(bulb.position); g.add(halo);
    g.position.x = side * 9.2;
    addMover(g, 16 - Math.floor(i / 2) * 30);
  }
}
// gerbang finish (muncul di akhir)
const finish = new THREE.Group();
{
  const post = new THREE.MeshStandardMaterial({ color: 0x22263a, roughness: 0.5, metalness: 0.5 });
  for (const x of [-8.4, 8.4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9, 0.7), post);
    p.position.set(x, 4.5, 0); p.castShadow = true; finish.add(p);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 1.5, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x141830, roughness: 0.5 }));
  beam.position.y = 8.6; finish.add(beam);
  // papan catur di beam
  const sq = 0.75;
  for (let i = 0; i < 22; i++) for (let j = 0; j < 2; j++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(sq, sq),
      new THREE.MeshBasicMaterial({ color: (i + j) % 2 ? 0x111111 : 0xffffff }));
    c.position.set(-8 + i * sq, 8.25 + j * sq, 0.37); finish.add(c);
  }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.18, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  strip.position.set(0, 7.75, 0.4); finish.add(strip);
  // garis finish di aspal
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94),
      new THREE.MeshBasicMaterial({ color: (i + j) % 2 ? 0x111111 : 0xffffff }));
    c.rotation.x = -Math.PI / 2;
    c.position.set(-7.05 + i * 0.94, 0.03, -0.47 + j * 0.94); finish.add(c);
  }
  world.add(finish);
}

// ---------- mobil ----------
function makeCar(bodyColor, accentColor) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.25, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0e16, roughness: 0.4, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fd8ff, roughness: 0.08, metalness: 0.9, emissive: 0x113355 });
  const accent = new THREE.MeshBasicMaterial({ color: accentColor });

  // bodi bawah + hidung miring
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 4.6), paint);
  lower.position.y = 0.48; lower.castShadow = true; car.add(lower);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 1.1), paint);
  nose.position.set(0, 0.42, -2.55); nose.rotation.x = 0.16; nose.castShadow = true; car.add(nose);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.7), dark);
  splitter.position.set(0, 0.16, -2.85); car.add(splitter);
  // kabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 2.1), glass);
  cabin.position.set(0, 0.98, 0.25); cabin.castShadow = true; car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 1.7), paint);
  roof.position.set(0, 1.28, 0.35); car.add(roof);
  // fender lebar
  for (const [x, z] of [[-1.02, -1.55], [1.02, -1.55], [-1.02, 1.55], [1.02, 1.55]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 1.25), paint);
    f.position.set(x, 0.55, z); f.castShadow = true; car.add(f);
  }
  // spoiler
  for (const x of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.3), dark);
    leg.position.set(x, 0.95, 2.15); car.add(leg);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.62), dark);
  wing.position.set(0, 1.26, 2.2); wing.rotation.x = -0.18; wing.castShadow = true; car.add(wing);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.14), accent);
  wingStripe.position.set(0, 1.3, 2.44); wingStripe.rotation.x = -0.18; car.add(wingStripe);
  // strip balap tengah + garis samping neon
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 4.62), accent);
  stripe.position.set(0, 0.75, 0); car.add(stripe);
  for (const x of [-1.01, 1.01]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 4.4), accent);
    s.position.set(x, 0.34, 0); car.add(s);
  }
  // lampu depan + belakang
  for (const x of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xeaf6ff }));
    hl.position.set(x, 0.55, -3.06); car.add(hl);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 13, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.10, depthWrite: false, side: THREE.DoubleSide }));
    cone.rotation.x = -Math.PI / 2 - 0.045;
    cone.position.set(x, 0.5, -9.4); car.add(cone);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2233 }));
  tail.position.set(0, 0.68, 2.32); car.add(tail);
  // knalpot + api sesekali (skala diatur per frame)
  const flames = [];
  for (const x of [-0.45, 0.45]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.4, 10), dark);
    pipe.rotation.x = Math.PI / 2; pipe.position.set(x, 0.34, 2.42); car.add(pipe);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.1, 12),
      new THREE.MeshBasicMaterial({ color: 0x55baff, transparent: true, opacity: 0.9 }));
    fl.rotation.x = Math.PI / 2; fl.position.set(x, 0.34, 3.1); car.add(fl); flames.push(fl);
  }
  // underglow
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.6),
    new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.34, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; car.add(glow);
  const glowLight = new THREE.PointLight(accentColor, 14, 9, 1.8);
  glowLight.position.y = 0.5; car.add(glowLight);
  // roda
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: 0.25, metalness: 0.9 });
  for (const [x, z] of [[-1.0, -1.55], [1.0, -1.55], [-1.0, 1.55], [1.0, 1.55]]) {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 22), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.38, 6), rimMat);
    rim.rotation.z = Math.PI / 2; w.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), accent);
    hub.rotation.z = Math.PI / 2; w.add(hub);
    w.position.set(x, 0.42, z); car.add(w); wheels.push(w);
  }
  car.userData = { wheels, flames };
  return car;
}
const carRed = makeCar(0xd81f3c, 0xff2e88);   // merah-pink
const carBlue = makeCar(0x1450d8, 0x00e5ff);  // biru-cyan
scene.add(carRed, carBlue);

// ---------- partikel: percikan, asap ban, garis kecepatan, confetti ----------
function makePoints(n, color, size, opacity) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false }));
  p.frustumCulled = false; scene.add(p); return p;
}
const sparks = makePoints(260, 0xffc44d, 0.14, 0.95);
const smoke = makePoints(220, 0xbfc6dd, 0.85, 0.30);
const confetti = makePoints(320, 0xffe14d, 0.22, 0.95);

// garis kecepatan di tepi layar (ruang dunia, melesat melewati kamera)
const speedLines = new THREE.Group(); scene.add(speedLines);
{
  const r = rng(99), mat = new THREE.MeshBasicMaterial({ color: 0xaaccff, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 70; i++) {
    const len = 2.5 + r() * 5;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, len), mat);
    const side = r() < 0.5 ? -1 : 1;
    line.position.set(side * (5.5 + r() * 9), 0.4 + r() * 5.5, 0);
    line.userData.z = 20 - r() * 160;
    speedLines.add(line);
  }
}

// ---------- koreografi balapan ----------
// jarak tempuh dunia (meter) sebagai fungsi waktu: start pelan lalu ngebut
function distance(t) {
  // integral kecepatan: v naik 0->46 m/s dalam 3.5 dtk, lalu konstan + surge akhir
  if (t < 3.5) { const k = t / 3.5; return 46 * 3.5 * (k * k * k - 0.5 * k * k * k * k); }
  return 46 * 3.5 * 0.5 + 46 * (t - 3.5) + 10 * Math.pow(seg(t, 16.5, 19.5), 2) * 3;
}
function speedAt(t) { const e = 0.01; return (distance(t + e) - distance(t - e)) / (2 * e); }

// posisi relatif tiap mobil: z negatif = di depan
function carState(t) {
  // merah memimpin awal, biru menyalip drift ~7-10, berdampingan, merah menang tipis di finish
  const lead = -3.2 * seg(t, 1.2, 3.2)          // merah kabur duluan
    + 6.4 * seg(t, 6.8, 10.2)                    // biru menyalip
    - 3.4 * seg(t, 12.5, 15.5)                   // merah membalas
    - 1.6 * seg(t, 17.8, 19.6);                  // sprint akhir merah
  const red = {
    x: lerp(-2.6, -2.2, seg(t, 0, 4)) + 1.9 * seg(t, 11.5, 13.5) - 0.6 * seg(t, 16, 18),
    z: lead * 0.5,
    yaw: 0.10 * Math.sin(t * 1.7) * seg(t, 4, 6) + 0.34 * (seg(t, 12.3, 13.2) - seg(t, 13.8, 14.8)),
  };
  const blue = {
    x: lerp(2.6, 2.3, seg(t, 0, 4)) - 4.1 * seg(t, 7.2, 9.4) + 3.4 * seg(t, 13.5, 15.5) + 0.4 * seg(t, 16.5, 18.5),
    z: -lead * 0.5,
    yaw: -0.10 * Math.sin(t * 1.9 + 2) * seg(t, 4, 6) - 0.42 * (seg(t, 7.4, 8.4) - seg(t, 9.6, 10.8)),
  };
  return { red, blue };
}

// ---------- kamera sinematik ----------
const camShots = [
  // [t0, t1, posisi relatif thd titik tengah mobil, lookAt offset, fov]
  [0.0, 3.4, [0, 1.6, 13.5], [0, 0.9, -8], 62],        // low chase start
  [3.4, 6.6, [-13.5, 2.2, 2], [0, 0.8, -2], 50],       // dolly samping kiri
  [6.6, 9.8, [8.5, 3.4, -13], [0, 0.8, 2], 55],        // depan 3/4 (drift biru)
  [9.8, 12.4, [0.5, 26, 7], [0, 0, -3], 48],           // top-down
  [12.4, 15.6, [6.8, 1.1, -12.5], [0, 0.9, 3], 60],    // low front tracking
  [15.6, 18.2, [-4.5, 2.0, 11], [0, 0.8, -6], 66],     // chase dekat sprint
  [18.2, 20.0, [11, 5.5, -16], [0, 1.2, 4], 52],       // finish wide
];
function cameraAt(t) {
  let i = camShots.findIndex(s => t >= s[0] && t < s[1]);
  if (i < 0) i = camShots.length - 1;
  const s = camShots[i];
  const blend = 0.9; // detik transisi halus antar shot
  let pos = s[2].slice(), look = s[3].slice(), fov = s[4];
  if (i > 0 && t - s[0] < blend) {
    const p = camShots[i - 1], k = smooth((t - s[0]) / blend);
    pos = pos.map((v, j) => lerp(p[2][j], v, k));
    look = look.map((v, j) => lerp(p[3][j], v, k));
    fov = lerp(p[4], fov, k);
  }
  // gerakan halus di dalam shot: push-in / orbit pelan
  const lt = (t - s[0]) / (s[1] - s[0]);
  const ang = (lt - 0.5) * 0.16;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const px = pos[0] * ca - pos[2] * sa, pz = pos[0] * sa + pos[2] * ca;
  pos[0] = px; pos[2] = pz * (1 - 0.10 * lt);
  pos[1] += Math.sin(lt * Math.PI) * 0.5;
  return { pos, look, fov };
}

// ---------- render satu frame ----------
function setParticles(points, fn) {
  const arr = points.geometry.attributes.position.array;
  fn(arr);
  points.geometry.attributes.position.needsUpdate = true;
}
window.renderFrame = function (t) {
  t = clamp(t, 0, DUR - 0.001);
  const dist = distance(t), spd = speedAt(t);
  const st = carState(t);
  const cars = [[carRed, st.red], [carBlue, st.blue]];

  for (const [car, s] of cars) {
    car.position.set(s.x, 0.02 * Math.sin(t * 31 + s.x * 5) * clamp(spd / 46, 0, 1), s.z);
    car.rotation.set(0.012 * Math.sin(t * 23 + s.x), s.yaw, 0.03 * Math.sin(t * 17 + s.z) - s.yaw * 0.35);
    const spin = dist / 0.42;
    for (const w of car.userData.wheels) w.rotation.x = -spin;
    const flameK = clamp((spd - 30) / 20, 0, 1) * (0.55 + 0.45 * Math.sin(t * 47 + s.x * 9));
    for (const f of car.userData.flames) { f.scale.set(1, Math.max(flameK, 0.001), 1); f.visible = flameK > 0.05; }
  }

  // dunia bergerak mundur sejauh dist, recycle modulo panjang trek
  for (const m of movers) {
    let z = m.z + dist;
    z = ((z - 30) % ROAD_LEN + ROAD_LEN) % ROAD_LEN - ROAD_LEN + 30;
    m.obj.position.z = z;
  }
  // gerbang finish: mobil melewatinya di t≈19.2
  finish.position.z = dist - distance(19.2); // negatif = di depan, 0 saat mobil melewati garis
  finish.visible = finish.position.z > -260 && finish.position.z < 40;

  // percikan dari ban saat drift / dekat pembatas
  const drift = Math.abs(st.red.yaw) + Math.abs(st.blue.yaw);
  setParticles(sparks, arr => {
    const r = rng(1000 + Math.floor(t * 30));
    for (let i = 0; i < arr.length / 3; i++) {
      const src = i % 2 ? st.red : st.blue;
      const age = r() * 0.45;
      arr[i * 3] = src.x + (r() - 0.5) * 2.4 + (r() - 0.5) * age * 7;
      arr[i * 3 + 1] = 0.12 + r() * age * 3.2 - age * age * 5;
      arr[i * 3 + 2] = src.z + 1.6 + age * spd * 0.55;
    }
  });
  sparks.material.opacity = clamp(0.25 + drift * 1.6, 0, 0.95);
  // asap ban
  setParticles(smoke, arr => {
    const r = rng(2000 + Math.floor(t * 30));
    for (let i = 0; i < arr.length / 3; i++) {
      const src = i % 2 ? st.red : st.blue;
      const age = r() * 0.9;
      arr[i * 3] = src.x + (r() - 0.5) * (1.6 + age * 2.4);
      arr[i * 3 + 1] = 0.25 + age * 1.5;
      arr[i * 3 + 2] = src.z + 1.8 + age * spd * 0.8;
    }
  });
  smoke.material.opacity = clamp(0.10 + drift * 0.55 + (t < 2.2 ? 0.22 * (1 - t / 2.2) : 0), 0, 0.5);
  // confetti finish
  const confK = seg(t, 19.15, 19.5);
  confetti.visible = confK > 0;
  if (confetti.visible) setParticles(confetti, arr => {
    const r = rng(3000);
    const ft = t - 19.15;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = (r() - 0.5) * 17;
      arr[i * 3 + 1] = 8.5 - ft * (2.2 + r() * 2.4) + Math.sin(t * 6 + i) * 0.2;
      arr[i * 3 + 2] = finish.position.z + (r() - 0.5) * 3 + ft * spd * 0.35;
    }
  });
  // garis kecepatan
  speedLines.visible = spd > 24;
  speedLines.children.forEach((line, i) => {
    let z = line.userData.z + dist * 1.25;
    z = ((z - 24) % 170 + 170) % 170 - 146;
    line.position.z = z;
  });
  speedLines.children.forEach(l => l.material.opacity = clamp((spd - 24) / 40, 0, 0.55));

  // kamera
  const mid = { x: (st.red.x + st.blue.x) / 2, z: (st.red.z + st.blue.z) / 2 };
  const cam = cameraAt(t);
  const shake = clamp(spd / 46, 0, 1) * 0.045;
  camera.position.set(
    mid.x + cam.pos[0] + Math.sin(t * 39) * shake,
    cam.pos[1] + Math.sin(t * 47 + 2) * shake,
    mid.z + cam.pos[2]);
  camera.lookAt(mid.x + cam.look[0], cam.look[1], mid.z + cam.look[2]);
  camera.fov = cam.fov + clamp(spd - 40, 0, 14) * 0.55; // FOV kick saat ngebut
  camera.updateProjectionMatrix();
  moon.target.position.set(mid.x, 0, mid.z - 10);

  renderer.render(scene, camera);
};
window.__ready = true;
window.renderFrame(0);
