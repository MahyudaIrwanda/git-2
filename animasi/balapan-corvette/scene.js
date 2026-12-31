import * as THREE from 'three';
import { GLTFLoader } from '../alat/vendor/GLTFLoader.js';

// Versi 50 detik: intro 0-7 + engine prep 7-14 (mobil diam, rev) +
// balapan 14-50 (launch, battle, challenge, photo finish ~44,5, ending).
// Fokus mobil 85%, driver 15% (satu shot windshield 12-14, satu reaksi
// singkat 33,5-36). Deterministik: renderFrame(t) murni fungsi waktu.
// Resolusi mengikuti viewport render (env WIDTH/HEIGHT di alat/render.mjs):
// vertikal TikTok 1080x1920 (9:16) atau landscape 1280x720, scene sama.
const W = window.innerWidth || 1280, H = window.innerHeight || 720, OPEN = 14, DUR = 50;
const PORTRAIT = W < H;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ec8f7);
scene.fog = new THREE.Fog(0xcfe8f7, 65, 280);

const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 600);

// ---------- util ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const seg = (t, a, b) => smooth((t - a) / (b - a));
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- cahaya siang: matahari terang + langit biru ----------
scene.add(new THREE.HemisphereLight(0xcfe9ff, 0xb09a7a, 0.95)); // pantulan hangat dinding gang
const moon = new THREE.DirectionalLight(0xfff2d8, 2.9); // matahari (nama dipertahankan)
moon.position.set(30, 88, -34); // miring dari atas celah gang
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -46; moon.shadow.camera.right = 46;
moon.shadow.camera.top = 46; moon.shadow.camera.bottom = -46;
moon.shadow.camera.far = 200;
moon.shadow.bias = -0.0004;
scene.add(moon); scene.add(moon.target);
const fillSky = new THREE.DirectionalLight(0xffe2b8, 0.42); // bounce matahari dari dinding seberang
fillSky.position.set(40, 30, 60);
scene.add(fillSky);

// langit siang: gradien biru + matahari + awan tipis berlapis
function softDiscTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.45)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, inner); grad.addColorStop(0.45, mid); grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
const softTex = softDiscTexture();
{
  // kubah langit gradien
  const skyGeo = new THREE.SphereGeometry(520, 24, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3f9be0) }, mid: { value: new THREE.Color(0x8fd0f7) }, bot: { value: new THREE.Color(0xe6f5ff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; void main(){ float h=normalize(vP).y; vec3 c=h>0.18?mix(mid,top,smoothstep(0.18,0.75,h)):mix(bot,mid,smoothstep(-0.08,0.18,h)); gl_FragColor=vec4(c,1.0); }',
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 40),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
  sunDisc.position.set(-150, 190, -420); sunDisc.lookAt(0, 0, 0); scene.add(sunDisc);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffeeb8, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
  sunGlow.scale.set(190, 190, 1); sunGlow.position.copy(sunDisc.position); scene.add(sunGlow);
  // awan: gumpalan sprite lembut berlapis, jauh di atas kota
  const r = rng(11);
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 4 + (r() * 4 | 0);
    for (let j = 0; j < puffs; j++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffffff, transparent: true, opacity: 0.5 + r() * 0.35, fog: false, depthWrite: false }));
      const s = 26 + r() * 42;
      sp.scale.set(s * 1.7, s * 0.52, 1);
      sp.position.set((j - puffs / 2) * s * 0.55 + (r() - 0.5) * 10, (r() - 0.5) * 6, (r() - 0.5) * 8);
      cloud.add(sp);
    }
    cloud.position.set((r() - 0.5) * 620, 85 + r() * 110, -140 - r() * 300);
    scene.add(cloud);
  }
}

// ---------- trek & kota siang (bergerak relatif, di-recycle modulo) ----------
const world = new THREE.Group(); scene.add(world);
const ROAD_LEN = 320;

// tekstur prosedural via canvas
function canvasTex(w,h,draw,repeatX=1,repeatY=1){
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const tex=new THREE.CanvasTexture(cv);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(repeatX,repeatY);
  tex.anisotropy=8; tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
// aspal siang: butiran halus, variasi abu, tambalan tipis, bekas ban samar
const asphaltTex = canvasTex(512,512,(ctx,w,h)=>{
  const r=rng(1234);
  ctx.fillStyle='#62666f'; ctx.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){ // variasi abu lebar
    ctx.fillStyle=`rgba(${82+r()*36|0},${86+r()*36|0},${94+r()*36|0},0.18)`;
    ctx.beginPath(); ctx.ellipse(r()*w,r()*h,40+r()*130,26+r()*80,r()*3,0,7); ctx.fill();
  }
  for(let i=0;i<15000;i++){ // butiran
    const v=78+r()*80|0;
    ctx.fillStyle=`rgba(${v},${v+3},${v+8},${0.35+r()*0.5})`;
    ctx.fillRect(r()*w,r()*h,1.4,1.4);
  }
  for(let i=0;i<5;i++){ // tambalan tipis
    ctx.fillStyle='rgba(52,54,60,0.22)';
    const x=r()*w,y=r()*h,pw=60+r()*130,ph=34+r()*70;
    ctx.fillRect(x,y,pw,ph);
    ctx.strokeStyle='rgba(40,42,48,0.30)'; ctx.lineWidth=2; ctx.strokeRect(x,y,pw,ph);
  }
  for(const fx of [0.30,0.38,0.62,0.70]){ // bekas ban samar memanjang
    const grd=ctx.createLinearGradient(w*(fx-0.035),0,w*(fx+0.035),0);
    grd.addColorStop(0,'rgba(28,29,34,0)'); grd.addColorStop(0.5,'rgba(28,29,34,0.20)'); grd.addColorStop(1,'rgba(28,29,34,0)');
    ctx.fillStyle=grd; ctx.fillRect(w*(fx-0.035),0,w*0.07,h);
  }
},1,26);
const sidewalkTex = canvasTex(256,256,(ctx,w,h)=>{
  const r=rng(77);
  ctx.fillStyle='#b9bcc0'; ctx.fillRect(0,0,w,h);
  for(let i=0;i<5000;i++){const v=150+r()*70|0;ctx.fillStyle=`rgba(${v},${v},${v-4},0.5)`;ctx.fillRect(r()*w,r()*h,1.6,1.6);}
  ctx.strokeStyle='rgba(110,114,120,0.85)'; ctx.lineWidth=3;
  for(let i=0;i<=2;i++){ctx.beginPath();ctx.moveTo(0,i*h/2);ctx.lineTo(w,i*h/2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(i*w/2,0);ctx.lineTo(i*w/2,h);ctx.stroke();}
},2,80);
const grassTex = canvasTex(256,256,(ctx,w,h)=>{
  const r=rng(55);
  ctx.fillStyle='#79b45e'; ctx.fillRect(0,0,w,h);
  for(let i=0;i<7000;i++){ctx.fillStyle=`rgba(${70+r()*60|0},${140+r()*70|0},${60+r()*40|0},0.55)`;ctx.fillRect(r()*w,r()*h,2,3);}
},40,40);
// fasad gedung: warna dasar + panel + jendela berbingkai reflektif
function facadeTex(base, trim, seed){
  return canvasTex(256,512,(ctx,w,h)=>{
    const r=rng(seed);
    ctx.fillStyle=base; ctx.fillRect(0,0,w,h);
    for(let i=0;i<4000;i++){ctx.fillStyle=`rgba(0,0,0,${r()*0.05})`;ctx.fillRect(r()*w,r()*h,2,2);}
    ctx.fillStyle=trim;
    for(let y=0;y<h;y+=64) ctx.fillRect(0,y,w,5); // garis lantai/panel
    const cols=6, rows=12, cw=w/cols, ch=h/rows;
    for(let cx=0;cx<cols;cx++) for(let cy=0;cy<rows;cy++){
      const x=cx*cw+7, y=cy*ch+8, ww=cw-14, hh=ch-16;
      ctx.fillStyle='#f4f6f8'; ctx.fillRect(x-3,y-3,ww+6,hh+6); // bingkai
      const g=ctx.createLinearGradient(x,y,x+ww,y+hh);
      const warm=r()<0.22;
      g.addColorStop(0, warm?'#ffe9bd':'#cfeaff');
      g.addColorStop(0.45, warm?'#e8c890':'#7fb6d9');
      g.addColorStop(1, warm?'#b98d55':'#4d7fa8');
      ctx.fillStyle=g; ctx.fillRect(x,y,ww,hh);
      ctx.fillStyle='rgba(255,255,255,0.55)'; // pantulan diagonal
      ctx.beginPath(); ctx.moveTo(x+ww*0.15,y+hh); ctx.lineTo(x+ww*0.55,y); ctx.lineTo(x+ww*0.78,y); ctx.lineTo(x+ww*0.38,y+hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle='rgba(240,244,248,0.9)'; ctx.fillRect(x+ww/2-1.5,y,3,hh); // mullion
      ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fillRect(x-3,y+hh+3,ww+6,4); // bayangan ambang
    }
  });
}
const facades=[
  ['#ead9bd','#c9b18c'],['#dfe7ee','#aebfd0'],['#f2e3d5','#d3ae94'],['#dcead9','#a9c4a4'],
  ['#e6e0f2','#b6a9d4'],['#f6ecd2','#d8c08a'],['#d9e6f2','#9db8d4'],['#f0dcd8','#cfa39b'],
].map(([b,t],i)=>facadeTex(b,t,300+i*17));
const roofMat=new THREE.MeshStandardMaterial({color:0x8d929c,roughness:0.95});

{
  // GANG SEMPIT: aspal hanya 8,6 m, dinding bangunan di x=+-4,75
  const road = new THREE.Mesh(new THREE.PlaneGeometry(8.6, ROAD_LEN),
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.94, metalness: 0.0 }));
  road.rotation.x = -Math.PI / 2; road.position.z = -ROAD_LEN / 2 + 30;
  road.receiveShadow = true; world.add(road);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, ROAD_LEN),
    new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.06, -ROAD_LEN / 2 + 30);
  ground.receiveShadow = true; world.add(ground);
  // trotoar tipis + kerb menempel dinding gang
  for(const sx of [-1,1]){
    const walk=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.20,ROAD_LEN),
      new THREE.MeshStandardMaterial({map:sidewalkTex,roughness:0.95}));
    walk.position.set(sx*4.32,0.10,-ROAD_LEN/2+30);
    walk.receiveShadow=true; world.add(walk);
    const kerb=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.24,ROAD_LEN),
      new THREE.MeshStandardMaterial({color:0xd7dade,roughness:0.9}));
    kerb.position.set(sx*3.95,0.12,-ROAD_LEN/2+30);
    kerb.receiveShadow=true; world.add(kerb);
  }
}
// marka jalan gang + dinding bangunan rapat dua sisi (di-recycle modulo)
const movers = []; // {obj, z}
function addMover(obj, z) { obj.position.z = z; world.add(obj); movers.push({ obj, z }); return obj; }
{
  const r = rng(42);
  const dashTex = canvasTex(64,128,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h); ctx.fillStyle='rgba(252,252,248,0.96)'; ctx.fillRect(4,4,w-8,h-8);
    const rr=rng(9);
    ctx.globalCompositeOperation='destination-out';
    for(let i=0;i<260;i++){ctx.fillStyle=`rgba(0,0,0,${0.25+rr()*0.6})`;ctx.fillRect(rr()*w,rr()*h,2.5,2.5);}
  });
  const dashMat = new THREE.MeshBasicMaterial({ map: dashTex, transparent: true });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf5f7f2 });
  for (let i = 0; i < 44; i++) {
    const z = 24 - i * 8;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 3.0), dashMat);
    dash.rotation.x = -Math.PI / 2; dash.position.set(0, 0.02, 0); addMover(dash, z);
    for (const x of [-3.72, 3.72]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 7.6), edgeMat);
      e.rotation.x = -Math.PI / 2; e.position.set(x, 0.015, 0); addMover(e, z);
    }
  }
  // tekstur dinding gang: plester/bata hangat, jendela kecil berbingkai, noda AC, band bawah
  function alleyTex(base, trim, seed){
    return canvasTex(384,512,(ctx,w,h)=>{
      const rr=rng(seed);
      ctx.fillStyle=base; ctx.fillRect(0,0,w,h);
      // bata/plester halus
      for(let y=0;y<h;y+=14){ctx.fillStyle=`rgba(0,0,0,${0.03+rr()*0.04})`;ctx.fillRect(0,y,w,2);}
      for(let i=0;i<6000;i++){ctx.fillStyle=`rgba(${rr()<0.5?0:255},${rr()<0.5?0:250},240,${rr()*0.05})`;ctx.fillRect(rr()*w,rr()*h,2,2);}
      ctx.fillStyle=trim; ctx.fillRect(0,h-58,w,58); // band bawah toko/dinding
      ctx.fillStyle='rgba(255,255,255,0.25)'; ctx.fillRect(0,h-64,w,6);
      const cols=4, rows=7, cw=w/cols, ch=(h-70)/rows;
      for(let cx=0;cx<cols;cx++) for(let cy=0;cy<rows;cy++){
        if(rr()<0.12) continue;
        const x=cx*cw+16, y=cy*ch+12, ww=cw-32, hh=ch-26;
        ctx.fillStyle='#f6f1e6'; ctx.fillRect(x-4,y-4,ww+8,hh+8);
        const g=ctx.createLinearGradient(x,y,x+ww,y+hh);
        const warm=rr()<0.3;
        g.addColorStop(0,warm?'#ffe9bd':'#d8f0ff'); g.addColorStop(0.5,warm?'#d9ae72':'#7fb6d9'); g.addColorStop(1,warm?'#a87c4c':'#446f92');
        ctx.fillStyle=g; ctx.fillRect(x,y,ww,hh);
        ctx.fillStyle='rgba(255,255,255,0.5)';
        ctx.beginPath();ctx.moveTo(x+ww*0.2,y+hh);ctx.lineTo(x+ww*0.6,y);ctx.lineTo(x+ww*0.82,y);ctx.lineTo(x+ww*0.42,y+hh);ctx.closePath();ctx.fill();
        ctx.fillStyle='rgba(246,241,230,0.95)'; ctx.fillRect(x+ww/2-2,y,4,hh); ctx.fillRect(x,y+hh/2-2,ww,4);
        ctx.fillStyle='rgba(0,0,0,0.20)'; ctx.fillRect(x-4,y+hh+4,ww+8,5);
        if(rr()<0.4){ // noda tetesan AC di bawah jendela
          ctx.fillStyle='rgba(70,72,66,0.16)'; ctx.fillRect(x+ww*0.3,y+hh+8,ww*0.35,26+rr()*36);
        }
      }
    });
  }
  const alleyFacades=[
    ['#e8cfa8','#b5533c'],['#dfd3bd','#4a7a72'],['#e6bfae','#8c4a56'],['#d8dfc8','#5d7a4a'],
    ['#ecd9b8','#c07a2e'],['#d9d3e8','#5a5f9e'],['#f0e2cc','#a85f3d'],['#cfe0e2','#3e6e7e'],
  ].map(([b,t],i)=>alleyTex(b,t,700+i*23));
  const signColors=[0xd95f4b,0x2e8e7e,0xe0a83c,0x3e6fc1,0xc94f7c,0x6a9a3e];
  // dinding gang: segmen rapat tanpa celah, muka dalam tepat x=+-4,75
  for (const side of [-1,1]) {
    for (let i = 0; i < 32; i++) {
      const bw = 5.5 + r() * 3.5;              // tebal bangunan ke luar
      const bh = 13 + r() * 17;                // tinggi 13-30
      const bd = 10.4;                          // panjang segmen (spacing 10, overlap tipis)
      const b = new THREE.Group();
      const facade = alleyFacades[(r() * alleyFacades.length) | 0];
      const facadeClone = facade.clone(); facadeClone.needsUpdate = true;
      facadeClone.repeat.set(1, Math.max(1, Math.round(bh / 15)));
      const sideMat = new THREE.MeshStandardMaterial({ map: facadeClone, roughness: 0.9 });
      const plainMat = new THREE.MeshStandardMaterial({ color: 0xd8cfbc, roughness: 0.95 });
      const mats = side>0
        ? [plainMat, sideMat, roofMat, roofMat, sideMat, sideMat]   // muka -x menghadap gang
        : [sideMat, plainMat, roofMat, roofMat, sideMat, sideMat];  // muka +x menghadap gang
      const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats);
      body.position.y = bh / 2;
      body.castShadow = true; body.receiveShadow = true;
      b.add(body);
      const innerX = -side * (bw / 2); // koordinat lokal muka gang
      // lis atap / parapet menonjol ke gang
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, bd),
        new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.9 }));
      cornice.position.set(innerX - side * 0.12, bh - 0.1, 0);
      cornice.castShadow = true; b.add(cornice);
      if (r() < 0.7) {
        const hut = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.4, 1.5 + r() * 1.3, bd * 0.38),
          new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 0.95 }));
        hut.position.set(side * bw * 0.18, bh + 0.85, (r() - 0.5) * bd * 0.4);
        hut.castShadow = true; b.add(hut);
      }
      // balkon kecil + railing menonjol ke gang (tidak sampai jalur mobil)
      const balcMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x6a7482, roughness: 0.5, metalness: 0.55 });
      const floors = Math.min(5, Math.floor(bh / 5));
      for (let f = 0; f < floors; f++) for (let cx = 0; cx < 2; cx++) {
        if (r() < 0.45) continue;
        const bz = -bd / 2 + bd * (0.28 + cx * 0.44), by = 4.6 + f * 4.4;
        if (by > bh - 2.4) continue;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.15, 2.3), balcMat);
        slab.position.set(innerX - side * 0.34, by, bz); slab.castShadow = true; b.add(slab);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 2.3), railMat);
        rail.position.set(innerX - side * 0.66, by + 0.36, bz); b.add(rail);
        for (const rz of [-1.1, 1.1]) {
          const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.06), railMat);
          sideRail.position.set(innerX - side * 0.34, by + 0.36, bz + rz); b.add(sideRail);
        }
        // tanaman pot di balkon sesekali
        if (r() < 0.5) {
          const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1),
            new THREE.MeshStandardMaterial({ color: 0x4e9a4a, roughness: 0.95, flatShading: true }));
          plant.position.set(innerX - side * 0.42, by + 0.42, bz + (r() - 0.5) * 1.4);
          plant.castShadow = true; b.add(plant);
        }
      }
      // unit AC + pipa vertikal di dinding gang
      const acMat = new THREE.MeshStandardMaterial({ color: 0xdde2e6, roughness: 0.6, metalness: 0.3 });
      for (let a = 0; a < 3; a++) {
        if (r() < 0.3) continue;
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.95), acMat);
        ac.position.set(innerX - side * 0.24, 3.4 + r() * (bh - 6), (r() - 0.5) * bd * 0.8);
        ac.castShadow = true; b.add(ac);
      }
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, bh, 8),
        new THREE.MeshStandardMaterial({ color: 0x8a929c, roughness: 0.55, metalness: 0.5 }));
      pipe.position.set(innerX - side * 0.12, bh / 2, (r() - 0.5) * bd * 0.85);
      b.add(pipe);
      // kanopi toko + papan tanda warna (tanpa teks) di lantai dasar
      if (r() < 0.8) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 3.4),
          new THREE.MeshStandardMaterial({ color: signColors[(r() * signColors.length) | 0], roughness: 0.85 }));
        awning.position.set(innerX - side * 0.48, 3.05, (r() - 0.5) * 4);
        awning.rotation.z = side * 0.22; awning.castShadow = true; b.add(awning);
      }
      if (r() < 0.65) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.75),
          new THREE.MeshStandardMaterial({ color: signColors[(r() * signColors.length) | 0], roughness: 0.7 }));
        sign.position.set(innerX - side * 0.40, 4.3 + r() * 1.6, (r() - 0.5) * bd * 0.7);
        sign.castShadow = true; b.add(sign);
        for (const byy of [0.62, -0.62]) {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.07), railMat);
          bracket.position.set(innerX - side * 0.20, sign.position.y + byy, sign.position.z); b.add(bracket);
        }
      }
      // etalase toko lantai dasar: kaca gelap berbingkai + pintu
      if (r() < 0.85) {
        const shop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.45, 5.6),
          new THREE.MeshPhysicalMaterial({ color: 0x2e5d6e, roughness: 0.12, metalness: 0.25, clearcoat: 1 }));
        shop.position.set(innerX - side * 0.06, 1.42, (r() - 0.5) * 2.4);
        b.add(shop);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.85 });
        for (let mz = -2.8; mz <= 2.8; mz += 1.4) {
          const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.45, 0.10), frameMat);
          mull.position.set(innerX - side * 0.13, 1.42, shop.position.z + mz); b.add(mull);
        }
        const header = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 5.6),
          new THREE.MeshStandardMaterial({ color: signColors[(r() * signColors.length) | 0], roughness: 0.8 }));
        header.position.set(innerX - side * 0.10, 2.82, shop.position.z); b.add(header);
      }
      // lampu dinding gang
      if (r() < 0.7) {
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.07), railMat);
        armL.position.set(innerX - side * 0.38, 5.6, (r() - 0.5) * bd * 0.8); b.add(armL);
        const headL = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.30, 12),
          new THREE.MeshStandardMaterial({ color: 0x39424e, roughness: 0.5, metalness: 0.6 }));
        headL.position.set(innerX - side * 0.78, 5.45, armL.position.z); headL.castShadow = true; b.add(headL);
      }
      b.position.x = side * (4.75 + bw / 2);
      addMover(b, 25 - i * 10);
    }
  }
  // lapisan belakang: gedung lebih tinggi mengintip di atas atap gang
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const bw = 12 + r() * 10, bh = 30 + r() * 26, bd = 12 + r() * 8;
    const facade = facades[(r() * facades.length) | 0];
    const sideMat = new THREE.MeshStandardMaterial({ map: facade, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd),
      [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
    body.position.y = bh / 2;
    const g = new THREE.Group(); g.add(body);
    g.position.x = side * (17 + r() * 10);
    addMover(g, 20 - Math.floor(i / 2) * 25 - r() * 8);
  }
  // jembatan penyeberangan antar-gedung di atas gang (rasa melesat di bawahnya)
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xe6ddc8, roughness: 0.9 });
  const bridgeRail = new THREE.MeshStandardMaterial({ color: 0x6a7482, roughness: 0.5, metalness: 0.55 });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const y = 7.5 + (i % 3) * 1.7;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.45, 2.6), bridgeMat);
    deck.position.y = y; deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
    for (const rz of [-1.24, 1.24]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.09, 0.09), bridgeRail);
      rail.position.set(0, y + 0.95, rz); g.add(rail);
      for (let px = -5; px <= 5; px += 1.25) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), bridgeRail);
        post.position.set(px, y + 0.48, rz); g.add(post);
      }
    }
    // tanaman gantung di tepi jembatan
    for (let px = -4.5; px <= 4.5; px += 1.5) {
      if (r() < 0.35) continue;
      const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1),
        new THREE.MeshStandardMaterial({ color: 0x57a34e, roughness: 0.95, flatShading: true }));
      plant.position.set(px, y + 0.25, 1.35); plant.castShadow = true; g.add(plant);
    }
    addMover(g, 8 - i * 38);
  }
  // kabel melintang gang (kurva kendur) + lampu gantung kecil
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x2c3138 });
  for (let i = 0; i < 20; i++) {
    const g = new THREE.Group();
    const y0 = 6.4 + r() * 3.6, sag = 0.7 + r() * 0.9;
    for (let c = 0; c < 3; c++) {
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        pts.push(new THREE.Vector3(-4.8 + u * 9.6, y0 + c * 0.28 - Math.sin(u * Math.PI) * sag, (c - 1) * 0.35));
      }
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.028, 5), cableMat);
      g.add(tube);
    }
    if (i % 2 === 0) {
      for (let lx = -3.2; lx <= 3.2; lx += 1.6) {
        const u = (lx + 4.8) / 9.6;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
          new THREE.MeshStandardMaterial({ color: [0xffd98a, 0xff9a7a, 0x9ad4ff][(lx * 10 | 0) % 3 < 0 ? 0 : (lx * 10 | 0) % 3], roughness: 0.4 }));
        bulb.position.set(lx, y0 - Math.sin(u * Math.PI) * sag - 0.22, 0);
        g.add(bulb);
      }
    }
    addMover(g, 14 - i * 17 - r() * 5);
  }
  // properti tepi gang: peti, tong, pot tanaman (di luar jalur mobil, x>=4,05)
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb08a58, roughness: 0.95 });
  const barrelMats = [0x3e6e7e, 0xb5533c, 0x5d7a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.3 }));
  for (let i = 0; i < 40; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const kind = i % 3;
    if (kind === 0) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), crateMat);
      c1.position.y = 0.31; c1.castShadow = true; c1.receiveShadow = true; g.add(c1);
      if (r() < 0.6) {
        const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), crateMat);
        c2.position.set(0.05, 0.87, 0.04); c2.rotation.y = 0.4; c2.castShadow = true; g.add(c2);
      }
    } else if (kind === 1) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.88, 14), barrelMats[i % 3]);
      barrel.position.y = 0.44; barrel.castShadow = true; barrel.receiveShadow = true; g.add(barrel);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.025, 6, 18), barrelMats[i % 3]);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.72; g.add(rim);
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 12),
        new THREE.MeshStandardMaterial({ color: 0xa85f3d, roughness: 0.95 }));
      pot.position.y = 0.28; pot.castShadow = true; g.add(pot);
      for (let j = 0; j < 4; j++) {
        const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + r() * 0.2, 1),
          new THREE.MeshStandardMaterial({ color: 0x4e9a4a, roughness: 0.95, flatShading: true }));
        blob.position.set((r() - 0.5) * 0.5, 0.78 + r() * 0.45, (r() - 0.5) * 0.5);
        blob.castShadow = true; g.add(blob);
      }
    }
    g.position.x = side * 4.38;
    addMover(g, 18 - Math.floor(i / 2) * 16.5 - r() * 7);
  }
}
// gerbang finish (muncul di akhir)
const finish = new THREE.Group();
{
  const post = new THREE.MeshStandardMaterial({ color: 0x3a4356, roughness: 0.5, metalness: 0.5 });
  for (const x of [-4.35, 4.35]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9, 0.7), post);
    p.position.set(x, 4.5, 0); p.castShadow = true; finish.add(p);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.5, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.55 }));
  beam.position.y = 8.6; finish.add(beam);
  // papan catur di beam
  const sq = 0.75;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(sq, sq),
      new THREE.MeshBasicMaterial({ color: (i + j) % 2 ? 0x111111 : 0xffffff }));
    c.position.set(-4.15 + i * sq, 8.25 + j * sq, 0.37); finish.add(c);
  }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.18, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xd92632 }));
  strip.position.set(0, 7.75, 0.4); finish.add(strip);
  // garis finish di aspal
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94),
      new THREE.MeshBasicMaterial({ color: (i + j) % 2 ? 0x111111 : 0xffffff }));
    c.rotation.x = -Math.PI / 2;
    c.position.set(-3.76 + i * 0.94, 0.03, -0.47 + j * 0.94); finish.add(c);
  }
  world.add(finish);
}

// ---------- mobil BMW M4 Coupe G82 prosedural ----------
// Bodi di-loft dari cross-section sepanjang sumbu Z (hidung z negatif):
// hidung menyempit & rendah, kap panjang, kabin mundur, haunch belakang lebar.
function loftGeometry(stations, section) {
  const rings = stations.map(st => section(st).map(([x, y]) => [x, y, st.z]));
  const pos = [];
  const quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    for (let j = 0; j < A.length; j++) {
      const j2 = (j + 1) % A.length;
      quad(A[j], B[j], B[j2], A[j2]);
    }
  }
  // tutup ujung depan & belakang (fan ke centroid)
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]]) {
    const c = [0, 0, ring[0][2]];
    ring.forEach(p => { c[0] += p[0] / ring.length; c[1] += p[1] / ring.length; });
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j], b = ring[(j + 1) % ring.length];
      if (flip) pos.push(...c, ...b, ...a); else pos.push(...c, ...a, ...b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // non-indexed => facet low-poly rata
  return g;
}
// cross-section bodi bawah: st = {z, hw, yBot, shoulder, top, topHW, dip}
function bodySection(st) {
  const { hw, yBot, shoulder, top } = st;
  const topHW = st.topHW ?? hw * 0.80, dip = st.dip ?? 0.015;
  const mid = yBot + (shoulder - yBot) * 0.52;
  const right = [
    [0, yBot + 0.03],
    [hw * 0.58, yBot],
    [hw * 0.90, yBot + 0.05],
    [hw, yBot + (shoulder - yBot) * 0.30],
    [hw * 0.995, mid],
    [hw * 0.975, shoulder],
    [topHW, top - 0.025],
    [hw * 0.40, top - dip * 0.55],
    [0, top - dip],
  ];
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  return [...right, ...left];
}
// cross-section kabin: lebih membulat, atap menyempit
function cabinSection(st) {
  const { hw, yBot, top } = st;
  const h = top - yBot;
  const right = [
    [0, yBot + 0.02],
    [hw * 0.72, yBot],
    [hw, yBot + h * 0.22],
    [hw * 0.97, yBot + h * 0.55],
    [hw * 0.84, yBot + h * 0.86],
    [hw * 0.52, top - 0.015],
    [0, top],
  ];
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  return [...right, ...left];
}
function shapePanel(points, depth, mat, curve = false) {
  // panel dari poligon XY, diekstrusi ke Z; points [[x,y],...]
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}
function roundedBox(w, h, d, r, mat) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}
// kidney grille G82: sisi dalam lurus, sisi luar melengkung, atas miring
function kidneyMesh(w, h, depth, mat, side) {
  const s = new THREE.Shape();
  const iw = w * 0.5; // setengah lebar; x lokal: -iw sisi dalam, +iw sisi luar (untuk side=1)
  s.moveTo(-iw, -h * 0.42);
  s.quadraticCurveTo(-iw, -h * 0.5, -iw + w * 0.18, -h * 0.5);
  s.lineTo(iw - w * 0.30, -h * 0.5);
  s.quadraticCurveTo(iw, -h * 0.48, iw, -h * 0.18);
  s.lineTo(iw - w * 0.06, h * 0.30);
  s.quadraticCurveTo(iw - w * 0.10, h * 0.5, iw - w * 0.38, h * 0.5);
  s.lineTo(-iw + w * 0.16, h * 0.46);
  s.quadraticCurveTo(-iw, h * 0.44, -iw, h * 0.28);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 12 });
  g.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(g, mat);
  m.scale.x = side; // cerminkan untuk sisi kiri
  m.castShadow = true;
  return m;
}

function makeCar(bodyColor, accentColor) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.36, metalness: 0.30, clearcoat: 0.85, clearcoatRoughness: 0.22, flatShading: true });
  const paintSmooth = new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.34, metalness: 0.30, clearcoat: 0.85, clearcoatRoughness: 0.22 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0c11, roughness: 0.5, metalness: 0.35 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x232833, roughness: 0.42, metalness: 0.55 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x2e5d82, roughness: 0.10, metalness: 0.25, clearcoat: 1, flatShading: true });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e9f2, roughness: 0.28, metalness: 0.55 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x4a5468, roughness: 0.4, metalness: 0.5 });
  const accent = new THREE.MeshBasicMaterial({ color: accentColor });
  const archMat = new THREE.MeshStandardMaterial({ color: 0x060709, roughness: 0.95 });

  // ----- bodi bawah: hidung rendah menyempit -> kap panjang -> bahu belakang lebar -----
  const bodyStations = [
    { z: -2.42, hw: 0.76, yBot: 0.20, shoulder: 0.58, top: 0.70, topHW: 0.55, dip: 0.01 },
    { z: -2.34, hw: 0.89, yBot: 0.15, shoulder: 0.63, top: 0.74, topHW: 0.68, dip: 0.02 },
    { z: -2.10, hw: 0.945, yBot: 0.13, shoulder: 0.68, top: 0.78, topHW: 0.74, dip: 0.035 },
    { z: -1.75, hw: 0.96, yBot: 0.13, shoulder: 0.72, top: 0.82, topHW: 0.76, dip: 0.04 },
    { z: -1.45, hw: 0.965, yBot: 0.14, shoulder: 0.75, top: 0.85, topHW: 0.77, dip: 0.04 }, // sumbu depan
    { z: -1.05, hw: 0.94, yBot: 0.14, shoulder: 0.82, top: 0.91, topHW: 0.75, dip: 0.03 },
    { z: -0.55, hw: 0.925, yBot: 0.15, shoulder: 0.87, top: 0.95, topHW: 0.74, dip: 0.01 }, // pintu
    { z: 0.15, hw: 0.93, yBot: 0.15, shoulder: 0.90, top: 0.97, topHW: 0.75, dip: 0.01 },
    { z: 0.80, hw: 0.965, yBot: 0.15, shoulder: 0.94, top: 1.00, topHW: 0.77, dip: 0.01 },
    { z: 1.42, hw: 1.00, yBot: 0.15, shoulder: 0.94, top: 1.00, topHW: 0.79, dip: 0.01 }, // haunch / sumbu belakang
    { z: 1.95, hw: 0.985, yBot: 0.16, shoulder: 0.92, top: 0.98, topHW: 0.78, dip: 0.015 },
    { z: 2.32, hw: 0.94, yBot: 0.20, shoulder: 0.89, top: 0.94, topHW: 0.74, dip: 0.02 },
    { z: 2.42, hw: 0.88, yBot: 0.26, shoulder: 0.86, top: 0.92, topHW: 0.68, dip: 0.02 }, // buritan tegas
  ];
  const body = new THREE.Mesh(loftGeometry(bodyStations, bodySection), paint);
  body.castShadow = true; car.add(body);

  // ----- kabin kaca: mundur ke belakang, atap melandai, kaca belakang pendek -----
  const cabinStations = [
    { z: -1.04, hw: 0.66, yBot: 0.88, top: 0.97 },
    { z: -0.82, hw: 0.72, yBot: 0.88, top: 1.16 },
    { z: -0.48, hw: 0.735, yBot: 0.88, top: 1.33 },
    { z: -0.05, hw: 0.72, yBot: 0.88, top: 1.395 },
    { z: 0.45, hw: 0.705, yBot: 0.88, top: 1.40 },
    { z: 0.88, hw: 0.68, yBot: 0.88, top: 1.34 },
    { z: 1.22, hw: 0.645, yBot: 0.88, top: 1.21 },
    { z: 1.58, hw: 0.58, yBot: 0.90, top: 1.07 },
    { z: 1.72, hw: 0.50, yBot: 0.94, top: 1.03 },
  ];
  const cabin = new THREE.Mesh(loftGeometry(cabinStations, cabinSection), glass);
  cabin.castShadow = true; car.add(cabin);
  // atap karbon terpisah dari kaca (panel mengikuti lengkung atap)
  const roofStations = [
    { z: -0.58, hw: 0.56, yBot: 1.285, top: 1.345 },
    { z: -0.05, hw: 0.64, yBot: 1.37, top: 1.425 },
    { z: 0.45, hw: 0.625, yBot: 1.375, top: 1.43 },
    { z: 0.95, hw: 0.54, yBot: 1.29, top: 1.35 },
  ];
  const roof = new THREE.Mesh(loftGeometry(roofStations, cabinSection), carbon);
  roof.castShadow = true; car.add(roof);
  // jendela samping coupe + pilar A/C warna bodi + pilar B tipis: kaca terbaca terpisah dari atap
  const sideGlass = new THREE.MeshPhysicalMaterial({ color: 0x3d739e, roughness: 0.10, metalness: 0.25, clearcoat: 1 });
  for (const sx of [-1, 1]) {
    const win = shapePanel([[-0.80, 0.985], [-0.50, 1.27], [0.32, 1.335], [0.80, 1.27], [1.04, 1.04], [0.72, 0.985]], 0.025, sideGlass);
    win.rotation.y = -Math.PI / 2; win.position.x = sx * 0.732; car.add(win);
    const aPillar = shapePanel([[-1.02, 0.94], [-0.84, 0.94], [-0.42, 1.315], [-0.58, 1.335]], 0.04, carbon);
    aPillar.rotation.y = -Math.PI / 2; aPillar.position.x = sx * 0.715; car.add(aPillar);
    const cPillar = shapePanel([[0.76, 0.96], [1.00, 1.295], [1.28, 1.17], [1.64, 1.01], [1.42, 0.96]], 0.04, paintSmooth);
    cPillar.rotation.y = -Math.PI / 2; cPillar.position.x = sx * 0.71; car.add(cPillar);
    const bPillar = roundedBox(0.035, 0.36, 0.05, 0.015, dark);
    bPillar.position.set(sx * 0.74, 1.14, 0.40); car.add(bPillar);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 1.95), chrome);
    trim.position.set(sx * 0.745, 0.965, 0.02); trim.rotation.x = 0.012; car.add(trim);
  }

  // ----- lengkung roda: lingkaran gelap mengikuti ban + bibir fender warna bodi -----
  const wheelDefs = [
    { x: -0.855, z: -1.45, r: 0.345, w: 0.27 }, { x: 0.855, z: -1.45, r: 0.345, w: 0.27 },
    { x: -0.855, z: 1.42, r: 0.355, w: 0.30 }, { x: 0.855, z: 1.42, r: 0.355, w: 0.30 },
  ];
  for (const wd of wheelDefs) {
    const sx = Math.sign(wd.x);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(wd.r + 0.055, 28), archMat);
    arch.position.set(sx * 0.925, wd.r + 0.01, wd.z);
    arch.rotation.y = sx * Math.PI / 2; car.add(arch);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(wd.r + 0.045, 0.032, 8, 26, Math.PI), paintSmooth);
    lip.position.set(sx * 0.955, wd.r + 0.01, wd.z);
    lip.rotation.y = Math.PI / 2; lip.castShadow = true; car.add(lip);
  }

  // ----- fascia depan: panel menyatu + kidney grille vertikal besar -----
  const fascia = shapePanel(
    [[-0.86, 0.16], [0.86, 0.16], [0.90, 0.50], [0.80, 0.74], [0.45, 0.79], [-0.45, 0.79], [-0.80, 0.74], [-0.90, 0.50]],
    0.10, paintSmooth);
  fascia.position.z = -2.40; fascia.rotation.x = 0.05; car.add(fascia);
  // surround gelap menyatukan kedua kidney dengan bumper
  const surround = roundedBox(0.98, 0.62, 0.07, 0.14, dark);
  surround.position.set(0, 0.47, -2.46); surround.rotation.x = 0.05; car.add(surround);
  for (const sx of [-1, 1]) {
    const frame = kidneyMesh(0.44, 0.60, 0.05, chrome, sx);
    frame.position.set(sx * 0.245, 0.47, -2.485); frame.rotation.x = 0.05; car.add(frame);
    const kidney = kidneyMesh(0.395, 0.555, 0.07, dark, sx);
    kidney.position.set(sx * 0.245, 0.47, -2.50); kidney.rotation.x = 0.05; car.add(kidney);
    // bilah vertikal gelap bertepi krom tipis
    for (let i = 0; i < 5; i++) {
      const bx = sx * 0.245 + (i - 2) * 0.072;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.50 - Math.abs(i - 2) * 0.045, 0.025), gunmetal);
      slat.position.set(bx, 0.47, -2.545); slat.rotation.x = 0.05; car.add(slat);
    }
  }
  // emblem bulat di atas grille
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 18), chrome);
  emblem.rotation.x = Math.PI / 2 - 0.45; emblem.position.set(0, 0.79, -2.42); car.add(emblem);
  const emblemIn = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 18),
    new THREE.MeshStandardMaterial({ color: 0x1a4f9e, roughness: 0.3, metalness: 0.4 }));
  emblemIn.rotation.x = Math.PI / 2 - 0.45; emblemIn.position.set(0, 0.793, -2.425); car.add(emblemIn);

  // lampu depan LED ramping tajam + DRL putih + proyektor
  for (const sx of [-1, 1]) {
    const housing = shapePanel(
      [[-0.30, -0.055], [0.24, -0.075], [0.32, 0.01], [0.20, 0.085], [-0.26, 0.075], [-0.34, 0.0]],
      0.09, dark);
    housing.position.set(sx * 0.67, 0.70, -2.43);
    housing.rotation.y = sx * 0.22; car.add(housing);
    // DRL: dua garis menyiku (tanda cahaya siang)
    const drlMat = new THREE.MeshBasicMaterial({ color: 0xeaf7ff });
    const drl1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.040, 0.025), drlMat);
    drl1.position.set(sx * 0.67, 0.725, -2.49); drl1.rotation.y = sx * 0.22; drl1.rotation.z = sx * -0.05; car.add(drl1);
    const drl2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.042, 0.025), drlMat);
    drl2.position.set(sx * 0.815, 0.68, -2.465); drl2.rotation.y = sx * 0.22; drl2.rotation.z = sx * 0.55; car.add(drl2);
    for (const dx of [-0.13, 0.05]) {
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.03, 14),
        new THREE.MeshBasicMaterial({ color: 0x9fd4ff }));
      proj.rotation.x = Math.PI / 2;
      proj.position.set(sx * 0.67 + dx * sx, 0.68, -2.49); car.add(proj);
    }
  }
  // bukaan udara samping besar + fin vertikal + intake bawah + splitter
  for (const sx of [-1, 1]) {
    const intakeSide = shapePanel(
      [[-0.20, -0.14], [0.16, -0.16], [0.22, 0.10], [0.05, 0.17], [-0.18, 0.12]],
      0.07, dark);
    intakeSide.position.set(sx * 0.74, 0.35, -2.44); intakeSide.scale.set(0.82, 0.85, 1);
    intakeSide.rotation.y = sx * 0.28; car.add(intakeSide);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.05), carbon);
    fin.position.set(sx * 0.88, 0.36, -2.40); fin.rotation.y = sx * 0.28; car.add(fin);
  }
  const intakeLow = roundedBox(1.05, 0.15, 0.06, 0.05, dark);
  intakeLow.position.set(0, 0.185, -2.45); car.add(intakeLow);
  const splitter = shapePanel([[-0.98, -0.30], [0.98, -0.30], [0.88, 0.28], [-0.88, 0.28]], 0.045, carbon);
  splitter.rotation.x = Math.PI / 2; splitter.position.set(0, 0.105, -2.34); splitter.scale.set(0.92, 0.55, 1); car.add(splitter);

  // kap: dua tonjolan halus + garis karakter menuju grille
  for (const sx of [-1, 1]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 10), paintSmooth);
    dome.scale.set(0.42, 0.10, 1.55);
    dome.position.set(sx * 0.34, 0.825, -1.62); dome.rotation.x = 0.055; car.add(dome);
  }

  // ----- sisi: garis bahu, satu pintu panjang, vent M, skirt, spion -----
  for (const sx of [-1, 1]) {
    // garis karakter halus di bawah garis bahu, pintu -> haunch
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.016, 1.7), dark);
    crease.position.set(sx * 0.94, 0.78, 0.45); crease.rotation.x = -0.045; car.add(crease);
    // outline satu pintu coupe (tanpa pintu belakang)
    const doorLineMat = new THREE.MeshBasicMaterial({ color: 0x14060a });
    const mkLine = (w, h, y, z) => {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, w), doorLineMat);
      l.position.set(sx * 0.938, y, z); car.add(l);
    };
    mkLine(0.018, 0.52, 0.64, -0.74);        // tepi depan pintu
    mkLine(0.018, 0.54, 0.65, 0.74);         // tepi belakang pintu
    const handle = roundedBox(0.035, 0.04, 0.26, 0.018, chrome);
    handle.position.set(sx * 0.945, 0.875, 0.52); car.add(handle);
    // ventilasi samping khas M di belakang roda depan
    const vent = shapePanel([[-1.06, 0.64], [-0.72, 0.66], [-0.68, 0.78], [-0.98, 0.82], [-1.08, 0.74]], 0.04, carbon);
    vent.rotation.y = -Math.PI / 2;
    vent.position.x = sx * 0.94;
    car.add(vent);
    const ventBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.30), chrome);
    ventBar.position.set(sx * 0.97, 0.735, -0.88); car.add(ventBar);
    const ventStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.07), accent);
    ventStripe.position.set(sx * 0.97, 0.735, -1.04); car.add(ventStripe);
    // side skirt gelap di antara roda
    const skirt = roundedBox(0.08, 0.12, 1.95, 0.04, carbon);
    skirt.position.set(sx * 0.915, 0.20, 0.0); car.add(skirt);
    // spion M bertangkai ganda
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.05), carbon);
    stalk.position.set(sx * 0.82, 0.99, -0.66); car.add(stalk);
    const mirror = roundedBox(0.09, 0.14, 0.24, 0.04, carbon);
    mirror.position.set(sx * 0.90, 1.01, -0.70); car.add(mirror);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.10), glass);
    mGlass.position.set(sx * 0.90, 1.01, -0.575); car.add(mGlass);
  }

  // ----- buritan: lampu LED tipis horizontal, decklid tegas, diffuser, knalpot empat -----
  const rearPanel = shapePanel(
    [[-0.88, 0.30], [0.88, 0.30], [0.92, 0.74], [0.78, 0.93], [-0.78, 0.93], [-0.92, 0.74]],
    0.08, paintSmooth);
  rearPanel.position.z = 2.40; rearPanel.rotation.x = -0.04; car.add(rearPanel);
  for (const sx of [-1, 1]) {
    // lampu belakang tipis berbentuk L memanjang ke tengah + wrap ke sisi
    const tailMain = roundedBox(0.60, 0.075, 0.06, 0.03, new THREE.MeshBasicMaterial({ color: 0xff1626 }));
    tailMain.position.set(sx * 0.56, 0.855, 2.455); tailMain.rotation.y = sx * -0.08; car.add(tailMain);
    const tailInner = roundedBox(0.34, 0.045, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: 0xff4a3d }));
    tailInner.position.set(sx * 0.30, 0.838, 2.46); car.add(tailInner);
    const tailWrap = roundedBox(0.05, 0.07, 0.34, 0.025, new THREE.MeshBasicMaterial({ color: 0xd80f22 }));
    tailWrap.position.set(sx * 0.925, 0.855, 2.30); car.add(tailWrap);
    const reflector = roundedBox(0.05, 0.16, 0.04, 0.02, new THREE.MeshBasicMaterial({ color: 0xb00d1e }));
    reflector.position.set(sx * 0.84, 0.52, 2.44); car.add(reflector);
  }
  const lip = roundedBox(1.38, 0.045, 0.18, 0.02, carbon);
  lip.position.set(0, 0.955, 2.37); lip.rotation.x = -0.12; car.add(lip);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.02), chrome);
  badge.position.set(0.62, 0.915, 2.46); car.add(badge);
  const diffuser = roundedBox(1.55, 0.24, 0.12, 0.05, carbon);
  diffuser.position.set(0, 0.315, 2.44); car.add(diffuser);
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.20), dark);
    fin.position.set((i - 2) * 0.26, 0.30, 2.50); car.add(fin);
  }
  const flames = [];
  for (const x of [-0.74, -0.57, 0.57, 0.74]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.26, 16), chrome);
    pipe.rotation.x = Math.PI / 2; pipe.position.set(x, 0.32, 2.52); car.add(pipe);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16), archMat);
    hole.position.set(x, 0.32, 2.655); car.add(hole);
  }
  for (const x of [-0.655, 0.655]) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.70, 12),
      new THREE.MeshBasicMaterial({ color: 0xffa03c, transparent: true, opacity: 0.34 }));
    fl.rotation.x = Math.PI / 2; fl.position.set(x, 0.32, 2.98); car.add(fl); flames.push(fl);
  }


  // ----- roda: ban lebar profil rendah, velg multi-spoke besar, cakram + kaliper -----
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd7dfea, roughness: 0.34, metalness: 0.3 });
  for (const wd of wheelDefs) {
    const sx = Math.sign(wd.x), r = wd.r;
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, wd.w, 32), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; w.add(tire);
    const shoulder = new THREE.Mesh(new THREE.TorusGeometry(r - 0.035, 0.038, 8, 32), tireMat);
    shoulder.rotation.y = Math.PI / 2; shoulder.position.x = sx * (wd.w / 2 - 0.02); w.add(shoulder);
    const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.80, 28), archMat);
    innerDisc.rotation.y = sx * Math.PI / 2; innerDisc.position.x = sx * (wd.w / 2 - 0.09); w.add(innerDisc);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.035, 26),
      new THREE.MeshStandardMaterial({ color: 0xc3ccd8, roughness: 0.42, metalness: 0.3 }));
    disc.rotation.z = Math.PI / 2; disc.position.x = sx * (wd.w / 2 - 0.055); w.add(disc);
    const caliper = roundedBox(0.06, 0.19, 0.11, 0.02, accent);
    caliper.position.set(sx * (wd.w / 2 - 0.045), 0.085, -r * 0.40); w.add(caliper);
    // 5 pasang spoke (double-spoke khas M)
    for (let i = 0; i < 5; i++) {
      for (const off of [-0.11, 0.11]) {
        const a = (i / 5) * Math.PI * 2 + off;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, r * 0.82, 0.075), rimMat);
        spoke.position.set(sx * (wd.w / 2 - 0.028), Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
        spoke.rotation.x = a; // radial
        w.add(spoke);
      }
    }
    const rimLip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.80, 0.024, 8, 32), chrome);
    rimLip.rotation.y = Math.PI / 2; rimLip.position.x = sx * (wd.w / 2 - 0.015); w.add(rimLip);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 16), gunmetal);
    hub.rotation.z = Math.PI / 2; hub.position.x = sx * (wd.w / 2 - 0.03); w.add(hub);
    w.position.set(wd.x, r, wd.z);
    car.add(w); wheels.push(w);
  }
  car.userData = { wheels, flames };
  return car;
}
// Mobil diganti model Corvette Stingray GLB kiriman Mahyuda (Harri3D, CC-BY-4.0).
// makeCar prosedural M4 tidak dipakai lagi; grup mobil dipertahankan agar
// kamera, koreografi, headlight, dan efek tidak berubah. Model dimuat async
// di akhir file; window.__ready hanya true setelah model terpasang.
function makeCarGroup() {
  const car = new THREE.Group();
  const flames = []; // tanpa api knalpot tambahan: detail knalpot model sudah cukup,
  // kerucut api prosedural terbaca sebagai titik oranye terpisah di bawah bumper
  car.userData = { wheels: [], flames };
  return car;
}
const carRed = makeCarGroup();   // Corvette merah tua metalik
const carBlue = makeCarGroup();  // Corvette biru metalik
scene.add(carRed, carBlue);

// ---------- partikel: percikan, asap ban, garis kecepatan, confetti ----------
function makePoints(n, color, size, opacity) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false }));
  p.frustumCulled = false; scene.add(p); return p;
}
const sparks = makePoints(160, 0xffc44d, 0.10, 0.8);
// asap ban: gumpalan sprite bulat lembut berlapis (bukan kotak piksel)
function puffTexture(){
  const cv=document.createElement('canvas'); cv.width=cv.height=128;
  const ctx=cv.getContext('2d'); const r=rng(4242);
  for(let i=0;i<26;i++){
    const x=34+r()*60, y=40+r()*48, rad=13+r()*26;
    const g=ctx.createRadialGradient(x,y,1,x,y,rad);
    g.addColorStop(0,'rgba(255,255,255,0.20)');
    g.addColorStop(0.6,'rgba(255,255,255,0.10)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,rad,0,7); ctx.fill();
  }
  return new THREE.CanvasTexture(cv);
}
const puffTex = puffTexture();
const smokePuffs = [];
for(let i=0;i<150;i++){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({
    map:puffTex, color:0xe8ebee, transparent:true, opacity:0,
    depthWrite:false, rotation:(i*2.399)%6.28 }));
  sp.frustumCulled=false; scene.add(sp); smokePuffs.push(sp);
}
const dustPuffs = [];
for(let i=0;i<60;i++){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({
    map:puffTex, color:0xcbbfa8, transparent:true, opacity:0, depthWrite:false }));
  sp.frustumCulled=false; scene.add(sp); dustPuffs.push(sp);
}
const confetti = makePoints(320, 0xffe14d, 0.22, 0.95);

// garis kecepatan di tepi layar (ruang dunia, melesat melewati kamera)
const speedLines = new THREE.Group(); scene.add(speedLines);
{
  const r = rng(99), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
  for (let i = 0; i < 70; i++) {
    const len = 2.5 + r() * 5;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, len), mat);
    const side = r() < 0.5 ? -1 : 1;
    line.position.set(side * (3.75 + r() * 0.75), 0.35 + r() * 4.2, 0);
    line.userData.z = 20 - r() * 160;
    speedLines.add(line);
  }
}

// ---------- koreografi balapan ----------
// jarak tempuh dunia (meter) sebagai fungsi waktu: start pelan lalu ngebut
function distance(t) {
  // integral kecepatan: v naik 0->46 m/s dalam 3.5 dtk, lalu konstan + surge akhir
  if (t < 3.5) { const k = t / 3.5; return 46 * 3.5 * (k * k * k - 0.5 * k * k * k * k); }
  return 46 * 3.5 * 0.5 + 46 * (t - 3.5) + 10 * Math.pow(seg(t, 26.0, 29.5), 2) * 3;
}
function speedAt(t) { const e = 0.01; return (distance(t + e) - distance(t - e)) / (2 * e); }
// Slow-motion singkat photo finish (t abs 43,6-46,4): dunia tertahan
// maks ~3,2 m lalu mengejar lagi; durasi total tetap 50 dtk.
function distAt(rt, tAbs) {
  const u = clamp((tAbs - 43.6) / 2.8, 0, 1);
  const bump = Math.sin(u * Math.PI) ** 2;
  return distance(rt) - 3.2 * bump;
}

// posisi relatif tiap mobil: z negatif = di depan. t = waktu absolut.
// Jalan LURUS di lane masing-masing (x=+-2,15, celah bodi ~2 m, siluet
// tidak menyatu). Keunggulan hanya lewat stagger z kecil yang berubah
// halus: merah unggul awal -> sejajar saat battle -> biru unggul tipis
// di final challenge -> photo finish biru menang margin ~0,35 m.
function carState(t) {
  const eq = seg(t, 21, 31);          // battle: stagger menyempit
  const gain = seg(t, 31, 41);        // challenge: biru mengambil keunggulan
  const settle = seg(t, 41, 44.5);    // photo finish: margin mengecil lagi
  let redZ = lerp(-0.55, -0.15, eq);
  let blueZ = lerp(0.55, 0.15, eq);
  redZ = lerp(redZ, -0.05, gain);
  blueZ = lerp(blueZ, -0.80, gain);
  redZ = lerp(redZ, -0.15, settle);
  blueZ = lerp(blueZ, -0.50, settle); // biru menang ~0,35 m di garis
  return { red: { x: -2.15, z: redZ, yaw: 0 }, blue: { x: 2.15, z: blueZ, yaw: 0 } };
}

// ---------- kamera sinematik: SATU spline kontinu 0-50 dtk ----------
// Permintaan Mahyuda: transisi jangan abrupt. Tidak ada cut sama sekali:
// posisi + look diinterpolasi Catmull-Rom non-uniform (Barry-Goldman)
// melewati semua keyframe. Fokus mobil 85%, driver 15%:
//   0-7 intro wide+low approach, 7-14 engine prep + 1 shot driver,
//   14-21 launch, 21-31 battle, 31-41 challenge + reaksi driver singkat,
//   41-47 photo finish slow-mo, 47-50 ending rear 3/4 pull-back.
// Kamera di dalam gang (|x|<=3,9). [t, pos, look, fov] koordinat dunia;
// mobil merah x=-2,15, biru x=+2,15, kepala driver merah ~(-2,53,1,02).
const camKeys = [
  // 0-7 INTRO: wide establishing -> low-angle approach -> front 3/4
  [0.0,  [0.00, 3.40, -14.5], [0.00, 0.70, 0.00], 55],  // wide establishing gang + dua mobil
  [2.5,  [-1.30, 0.55, -10.6], [0.00, 0.60, -0.50], 57], // low-angle approach dekat aspal
  [5.0,  [-3.70, 0.70, -6.40], [-1.60, 0.60, -0.80], 54], // front 3/4 merah, headlight+refleksi
  [7.0,  [-3.95, 0.60, -1.60], [-2.15, 0.55, -0.55], 52], // low side merah: roda+bodi
  // 7-14 ENGINE PREP: exhaust/roda/detail + SATU shot driver windshield
  [9.0,  [-3.00, 0.45, 3.80], [-2.15, 0.40, 1.60], 50],  // close-up exhaust merah, rev
  [10.0, [-1.20, 0.60, 6.20], [-0.40, 0.45, 1.60], 54],  // kedua exhaust, rev naik, mulai orbit
  [12.4, [-2.80, 1.28, -3.30], [-2.53, 0.99, -0.22], 47], // driver shot: approach windshield
  [13.6, [-2.68, 1.24, -2.72], [-2.53, 0.99, -0.20], 46], // driver di balik setir, final rev
  // 14-21 LAUNCH: low road tracking, side, rear chase
  [14.6, [-3.55, 1.15, -3.60], [-0.40, 0.70, 0.00], 55], // pull ke koridor kiri, launch
  [16.2, [-3.88, 0.52, 3.10], [0.10, 0.55, -1.60], 58],  // low road-level tracking belakang-samping
  [18.2, [-3.90, 1.15, 0.60], [0.00, 0.70, -0.20], 55],  // side tracking dua mobil
  [20.2, [1.70, 1.85, 8.40], [0.00, 0.60, -3.00], 57],   // rear chase akselerasi+exhaust
  [21.4, [3.90, 2.05, 0.20], [0.00, 0.65, -0.60], 55],   // jembatan side-high ke battle
  // 21-31 HIGH-SPEED BATTLE: wide, side, front, rear 3/4, overhead singkat
  [22.8, [3.30, 2.30, -7.60], [0.00, 0.70, 1.00], 55],   // wide front battle
  [25.2, [3.65, 1.15, -6.20], [0.60, 0.65, 0.20], 54],   // front-side tracking kanan (biru)
  [27.6, [3.92, 1.05, 0.60], [0.30, 0.65, -0.40], 54],   // side tracking kanan battle
  [29.6, [3.25, 1.85, 7.90], [0.00, 0.60, -1.50], 56],   // rear 3/4 battle
  // 31-41 FINAL CHALLENGE: biru unggul tipis + reaksi driver singkat
  [32.0, [-3.90, 0.75, 2.60], [-0.20, 0.60, -1.20], 55], // low side belakang, biru mulai unggul
  [34.0, [0.10, 1.18, -0.60], [1.77, 0.99, 0.05], 45],   // reaksi driver biru: approach
  [35.6, [0.20, 1.28, 0.95], [1.77, 0.97, 0.02], 43],    // reaksi driver + gear shift 35,0
  [37.2, [-2.70, 1.70, -8.80], [0.00, 0.70, 0.50], 55],  // pull-out wide front, balik aksi
  [39.4, [3.92, 0.85, -0.20], [0.30, 0.65, -0.40], 54],  // side tracking kanan tegang
  // 41-47 PHOTO FINISH: wide tracking -> side garis finish slow-mo
  [41.8, [-3.55, 1.80, -7.80], [0.00, 0.70, -0.50], 56], // wide tracking menuju finish
  [44.0, [-3.92, 1.65, -4.60], [0.10, 0.60, -2.70], 54], // side photo finish, garis terlihat
  [45.8, [-3.90, 1.35, 0.60], [0.00, 0.65, -0.60], 54],  // side follow sesudah garis
  // 47-50 ENDING: rear 3/4 pull-back mobil menjauh
  [47.6, [2.85, 1.95, 7.80], [0.00, 0.60, -1.80], 55],   // rear 3/4 ending
  [50.0, [1.60, 3.60, 14.0], [0.00, 0.60, -4.50], 56],   // pull-back dramatis, mobil menjauh
];
// Mode vertikal 9:16 (TikTok): bidang pandang horizontal menyempit jauh,
// jadi kamera ditarik mundur dari titik look + FOV vertikal dilebarkan +
// kamera diangkat sedikit agar kedua Corvette (x=+-2,15) tetap masuk frame
// bertumpuk atas-bawah mengikuti arah jalan. Shot driver/detail ditarik
// lebih sedikit agar tetap dekat. Landscape tidak berubah sama sekali.
if (PORTRAIT) {
  const driverT = [12.4, 13.6, 34.0, 35.6];
  const detailT = [5.0, 7.0, 9.0, 10.0];
  for (const k of camKeys) {
    const isDriver = driverT.includes(k[0]);
    const isDetail = detailT.includes(k[0]);
    const scale = isDriver ? 1.12 : isDetail ? 1.22 : 1.32;
    const lift = isDriver ? 0.0 : isDetail ? 0.10 : 0.30;
    k[1] = k[1].map((v, j) => k[2][j] + (v - k[2][j]) * scale);
    k[1][0] = clamp(k[1][0], -3.85, 3.85); // tetap di dalam gang
    k[1][1] += lift;
    if (!isDriver) k[2][1] += 0.12;
    k[3] = Math.min(k[3] + (isDriver ? 14 : isDetail ? 18 : 26), 86);
  }
  // Override vertikal per keyframe (hasil QC still 9:16): shot lebar
  // dibuat diagonal dari depan/belakang-samping agar dua mobil bertumpuk
  // atas-bawah di frame sempit, bukan berdampingan horizontal.
  const portraitKeys = {
    0.0:  [[0.00, 2.60, -11.0], [0.00, 0.60, 0.00], 72],   // intro establishing
    2.5:  [[-1.00, 0.70, -8.60], [0.00, 0.60, -0.50], 74], // low approach
    14.6: [[-3.20, 1.30, -5.20], [0.00, 0.65, 0.00], 76],  // launch pull
    16.2: [[-3.60, 0.80, 5.20], [0.10, 0.55, -1.60], 76],  // low road tracking
    18.2: [[-3.85, 1.60, 2.80], [0.00, 0.65, -0.40], 76],  // side diagonal launch
    20.2: [[1.20, 2.20, 10.5], [0.00, 0.60, -3.00], 74],   // rear chase
    21.4: [[3.85, 2.40, 3.40], [0.00, 0.65, -0.60], 76],   // jembatan ke battle
    22.8: [[2.20, 1.90, -8.20], [0.00, 0.70, 0.80], 76],   // wide front battle
    25.2: [[3.50, 1.35, -6.60], [0.30, 0.65, 0.20], 76],   // front-side biru
    27.6: [[3.90, 1.60, 3.20], [0.20, 0.65, -0.50], 76],   // side diagonal battle
    29.6: [[2.80, 2.20, 9.60], [0.00, 0.60, -1.50], 76],   // rear 3/4 battle
    32.0: [[-3.85, 1.10, 4.60], [-0.10, 0.60, -1.20], 76], // challenge low diagonal
    34.0: [[-1.40, 1.45, -2.40], [1.77, 0.98, 0.05], 54],  // reaksi driver biru
    35.6: [[-1.30, 1.50, 2.20], [1.77, 0.95, 0.02], 54],   // reaksi + gear shift
    37.2: [[-2.40, 2.00, -10.5], [0.00, 0.70, 0.50], 76],  // pull-out wide front
    39.4: [[3.90, 1.40, 3.00], [0.20, 0.65, -0.50], 76],   // side diagonal tegang
    41.8: [[-3.20, 2.10, -9.80], [0.00, 0.70, -0.50], 76], // menuju finish
    44.0: [[-3.90, 1.90, -5.60], [0.10, 0.60, -2.70], 76], // photo finish
    45.8: [[-3.90, 1.70, 2.60], [0.00, 0.65, -0.60], 76],  // sesudah garis
    47.6: [[2.50, 2.30, 9.40], [0.00, 0.60, -1.80], 74],   // rear 3/4 ending
    50.0: [[1.20, 3.40, 13.0], [0.00, 0.60, -4.50], 72],   // pull-back ending
  };
  for (const k of camKeys) {
    const o = portraitKeys[k[0]];
    if (o) { k[1] = o[0].slice(); k[2] = o[1].slice(); k[3] = o[2]; }
  }
  // Keyframe perantara khusus vertikal: jalur challenge->reaksi driver
  // tidak boleh menembus mobil merah / dinding gang.
  camKeys.splice(camKeys.findIndex(k => k[0] === 34.0), 0,
    [33.0, [-3.40, 1.50, 1.20], [0.60, 0.70, -0.30], 72]);
}
// Catmull-Rom non-uniform (Barry-Goldman) untuk vektor 3D / skalar.
function crVec(p0, p1, p2, p3, t0, t1, t2, t3, t) {
  const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const a1 = lerp3(p0, p1, (t - t0) / (t1 - t0));
  const a2 = lerp3(p1, p2, (t - t1) / (t2 - t1));
  const a3 = lerp3(p2, p3, (t - t2) / (t3 - t2));
  const b1 = lerp3(a1, a2, (t - t0) / (t2 - t0));
  const b2 = lerp3(a2, a3, (t - t1) / (t3 - t1));
  return lerp3(b1, b2, (t - t1) / (t2 - t1));
}
function cinematicCameraAt(t) {
  t = clamp(t, 0, DUR - 0.001);
  let i = camKeys.findIndex(k => t < k[0]) - 1;
  if (i < 0) i = 0;
  if (i > camKeys.length - 2) i = camKeys.length - 2;
  const k1 = camKeys[i], k2 = camKeys[i + 1];
  // key tetangga; di ujung dicerminkan agar kecepatan awal/akhir halus
  const k0 = i > 0 ? camKeys[i - 1]
    : [k1[0] - (k2[0] - k1[0]), k1[1].map((v, j) => 2 * v - k2[1][j]), k1[2].map((v, j) => 2 * v - k2[2][j]), 2 * k1[3] - k2[3]];
  const k3 = i + 2 < camKeys.length ? camKeys[i + 2]
    : [k2[0] + (k2[0] - k1[0]), k2[1].map((v, j) => 2 * v - k1[1][j]), k2[2].map((v, j) => 2 * v - k1[2][j]), 2 * k2[3] - k1[3]];
  const pos = crVec(k0[1], k1[1], k2[1], k3[1], k0[0], k1[0], k2[0], k3[0], t);
  const look = crVec(k0[2], k1[2], k2[2], k3[2], k0[0], k1[0], k2[0], k3[0], t);
  const fov = crVec([k0[3], 0, 0], [k1[3], 0, 0], [k2[3], 0, 0], [k3[3], 0, 0],
    k0[0], k1[0], k2[0], k3[0], t)[0];
  pos[0] = clamp(pos[0], -3.9, 3.9); // jangan clipping dinding gang (interior |x|<3,9 juga)
  return { pos, look, fov };
}
window.__cameraAt = cinematicCameraAt; // untuk QC kontinuitas kamera

// Level rev 0..1 sinkron audio mobil_50s: startup 0-4 (keras), idle
// 4-8 lebih pelan, rev prep 8-14 makin agresif, final rev sebelum launch.
function revLevel(t) {
  if (t >= OPEN) return 0;
  if (t < 0.6) return 0.55 + 0.45 * (t / 0.6);              // crank + flare startup
  if (t < 4.0) return 0.62 - 0.25 * seg(t, 0.6, 4.0);       // turun ke idle
  if (t < 8.0) return 0.34 + 0.05 * Math.sin(t * 7.0);      // idle dalam
  let r = 0.36;
  for (const [c, amp, w] of [[8.8, 0.50, 0.30], [10.2, 0.66, 0.34],
                             [11.6, 0.82, 0.38], [13.1, 1.0, 0.55]])
    r += amp * Math.exp(-(((t - c) / w) ** 2));
  return Math.min(r, 1.15);
}

// ---------- GAYA KENTONGAN: cel-shaded + outline tinta, gang kampung malam ----------
// Referensi: Kentongan Bunyi Sendiri — navy malam, kayu/genteng oranye hangat,
// dinding hijau-cokelat, warna flat, outline tinta #241726, kolam cahaya lampu hangat.
{
  const INK = 0x241726;
  renderer.toneMapping = THREE.NoToneMapping;
  scene.background = new THREE.Color(0x16264a);
  scene.fog = new THREE.Fog(0x1b2c52, 55, 240);

  // gradien toon 4 tingkat
  const gradData = new Uint8Array([110, 165, 215, 255]);
  const gradientMap = new THREE.DataTexture(gradData, 4, 1, THREE.RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;

  const carSet = new Set();
  carRed.traverse(o => carSet.add(o)); carBlue.traverse(o => carSet.add(o));

  const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  const toOutline = [];
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.color.set(0x5f7fb8); o.groundColor.set(0x4a3423); o.intensity = 1.25; }
    if (o.isDirectionalLight) { o.color.set(0xa9c4ff); o.intensity = o === moon ? 1.15 : 0.35; }
    if (o.isSprite && o.material && o.material.fog === false) { // awan/matahari siang -> redup malam
      o.material.color.set(0x8fa8d8); o.material.opacity *= 0.16;
    }
    if (!o.isMesh) return;
    const m = o.material;
    if (m && m.isShaderMaterial && m.uniforms && m.uniforms.top) { // kubah langit
      m.uniforms.top.value.set(0x101f42); m.uniforms.mid.value.set(0x1d3464); m.uniforms.bot.value.set(0x3a4a78);
      return;
    }
    if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) {
      const isCar = carSet.has(o);
      const col = m.color.clone();
      if (isCar) col.multiplyScalar(2.6);            // cat mobil tetap pop di malam
      else if (m.map) col.setRGB(0.58, 0.55, 0.48);  // fasad pastel -> malam sejuk
      else col.multiply(new THREE.Color(0.72, 0.66, 0.72));
      o.material = new THREE.MeshToonMaterial({
        color: col, map: m.map || null, gradientMap,
        emissive: m.map && !isCar ? new THREE.Color(0x402a12) : (isCar ? col.clone().multiplyScalar(0.30) : new THREE.Color(0x000000)),
        emissiveMap: m.map && !isCar ? m.map : null,
        transparent: m.transparent, opacity: m.opacity, side: m.side,
      });
    }
    // outline tinta inverted-hull untuk mesh cukup besar
    if (o.geometry && o.material && !o.material.transparent && o.material.side !== THREE.BackSide) {
      o.geometry.computeBoundingSphere();
      const r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
      const isGround = o.geometry.type === 'PlaneGeometry' && r > 40;
      if (r > 0.32 && !isGround) toOutline.push([o, r]);
    }
  });
  for (const [o, r] of toOutline) {
    const s = carSet.has(o) ? 1.055 : (r > 6 ? 1.02 : 1.05);
    const ol = new THREE.Mesh(o.geometry, outlineMat);
    ol.scale.setScalar(s); ol.raycast = () => {};
    o.add(ol);
  }

  const toon = (c, emissive = 0x000000) => new THREE.MeshToonMaterial({ color: c, gradientMap, emissive });
  const woodMat = toon(0x8a5527), woodDark = toon(0x5e3a1c), gentengMat = toon(0xb5501f),
        greenWall = toon(0x2e5d43), creamMat = toon(0xe8dcc0);

  // bintang tipis di celah langit gang
  {
    const n = 260, pos = new Float32Array(n * 3), r = rng(777);
    for (let i = 0; i < n; i++) { pos[i*3] = (r()-0.5)*260; pos[i*3+1] = 55 + r()*130; pos[i*3+2] = -40 - r()*300; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
    const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xf3ead2, fog: false }));
    moonDisc.position.set(-60, 120, -380); moonDisc.lookAt(0, 0, 0); scene.add(moonDisc);
  }

  // elemen kampung berulang: atap genteng menjorok, tiang kayu, lampu jalan hangat, pos ronda + kentongan
  const signTex = canvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1e4634'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#f5eeda'; ctx.font = 'bold 62px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('POS RONDA', w / 2, h / 2 + 2);
  });
  for (let i = 0; i < 20; i++) {
    const z = -i * 16;
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      // atap genteng miring menjorok ke gang
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.30, 15.6), gentengMat);
      roof.position.set(sx * 5.7, 4.9 + (i % 3) * 0.5, 0); roof.rotation.z = sx * 0.34; roof.castShadow = true; g.add(roof);
      const roofEdge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 15.6), woodDark);
      roofEdge.position.set(sx * 4.15, 4.35 + (i % 3) * 0.5, 0); g.add(roofEdge);
      // tiang kayu teras
      for (const dz of [-6, 0, 6]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.0, 0.18), woodMat);
        post.position.set(sx * 4.55, 2.5, dz); g.add(post);
      }
      addMover(g, z);
    }
    // lampu jalan hangat bergantian sisi + kolam cahaya di aspal
    if (i % 2 === 0) {
      const sx = (i / 2) % 2 ? 1 : -1, g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), woodDark);
      pole.position.set(sx * 4.35, 2.3, 0); g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.09), woodDark);
      arm.position.set(sx * 3.9, 4.55, 0); g.add(arm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
      bulb.position.set(sx * 3.45, 4.42, 0); g.add(bulb);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffbe78, transparent: true, opacity: 0.55, depthWrite: false }));
      glow.scale.set(4.6, 4.6, 1); glow.position.copy(bulb.position); g.add(glow);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24),
        new THREE.MeshBasicMaterial({ map: softTex, color: 0xffa95e, transparent: true, opacity: 0.30, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(sx * 2.9, 0.03, 0); g.add(pool);
      const pl = new THREE.PointLight(0xffb066, 15, 20, 1.8);
      pl.position.copy(bulb.position); g.add(pl);
      addMover(g, z - 4);
    }
    // pos ronda + kentongan gantung tiap 64 m
    if (i % 4 === 1) {
      const sx = i % 8 === 1 ? -1 : 1, g = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 5.2), woodMat);
      deck.position.set(sx * 4.15, 0.55, 0); g.add(deck);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.4, 5.2), greenWall);
      back.position.set(sx * 4.85, 2.2, 0); g.add(back);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85),
        new THREE.MeshBasicMaterial({ map: signTex }));
      sign.position.set(sx * 4.74, 3.35, 0); sign.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(sign);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 3.6), woodMat);
      bench.position.set(sx * 4.2, 1.05, 0.4); g.add(bench);
      // kentongan: silinder kayu gantung + celah gelap
      const kent = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 1.7, 14), toon(0xa66a2e));
      kent.add(body);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.15, 0.30), toon(0x241726));
      slot.position.set(-sx * 0.30, 0.05, 0); kent.add(slot);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), woodDark);
      rope.position.y = 1.35; kent.add(rope);
      kent.position.set(sx * 4.05, 2.55, -1.9); g.add(kent);
      const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffc98a, transparent: true, opacity: 0.5, depthWrite: false }));
      lampGlow.scale.set(5.5, 5.5, 1); lampGlow.position.set(sx * 4.0, 3.6, 0); g.add(lampGlow);
      addMover(g, z - 8);
    }
  }

  // headlight: kerucut cahaya + spotlight per mobil
  for (const car of [carRed, carBlue]) {
    for (const sx of [-0.62, 0.62]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 7, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffdfae, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      cone.rotation.x = -Math.PI / 2 - 0.045;
      cone.position.set(sx, 0.62, -5.6);
      car.add(cone);
    }
    const spot = new THREE.SpotLight(0xffd9a3, 34, 28, 0.40, 0.6, 1.4);
    spot.position.set(0, 0.85, -2.2);
    spot.target.position.set(0, 0.1, -18);
    car.add(spot); car.add(spot.target);
    const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xff2a30, transparent: true, opacity: 0.4, depthWrite: false }));
    tailGlow.scale.set(2.6, 0.9, 1); tailGlow.position.set(0, 0.72, 2.45); car.add(tailGlow);
  }
}


// ---------- LAPISAN GRAFIK PRO (diminta Mahyuda) ----------
// procedural instancing + PBR texture + planar reflection + emissive bloom
// + volumetric light + color grading. Desain M4/kamera/gerakan tidak diubah.
const __proStats = { instancing: {}, pbr: [], reflection: 'planar 640x360', bloom: 'bright-pass + gaussian 5 tahap', volumetric: 0, grading: 'split-tone + vignette' };
let __proUpdate = () => {};
let __proRender = () => renderer.render(scene, camera);
{
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // ===== PBR texture prosedural: albedo + roughness + normal dari height =====
  function normalFromHeight(heightCv, strength = 2.0) {
    const w = heightCv.width, h = heightCv.height;
    const src = heightCv.getContext('2d').getImageData(0, 0, w, h).data;
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const ctx = out.getContext('2d'); const img = ctx.createImageData(w, h);
    const hv = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (hv(x - 1, y) - hv(x + 1, y)) * strength;
      const dy = (hv(x, y - 1) - hv(x, y + 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      img.data[i] = (dx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return out;
  }
  function pbrSet(size, painter, rx = 1, ry = 1) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
    const alb = mk(), rgh = mk(), hgt = mk();
    painter(alb.getContext('2d'), rgh.getContext('2d'), hgt.getContext('2d'), size);
    const tex = (cv, srgb) => {
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
      t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return { map: tex(alb, true), roughnessMap: tex(rgh, false), normalMap: tex(normalFromHeight(hgt), false) };
  }
  const asphaltPBR = pbrSet(512, (a, r, h, s) => {
    const rr = rng(2024);
    a.fillStyle = '#33373d'; a.fillRect(0, 0, s, s);
    r.fillStyle = '#8a8a8a'; r.fillRect(0, 0, s, s);          // agak basah: roughness sedang
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 26000; i++) {                          // butiran agregat
      const v = 40 + rr() * 110 | 0, x = rr() * s, y = rr() * s, d = 1 + rr() * 2.2;
      a.fillStyle = `rgb(${v},${v + 3},${v + 8})`; a.fillRect(x, y, d, d);
      h.fillStyle = rr() < 0.5 ? '#a8a8a8' : '#585858'; h.fillRect(x, y, d, d);
      if (rr() < 0.3) { r.fillStyle = '#5a5a5a'; r.fillRect(x, y, d * 2, d * 2); } // kilap basah acak
    }
    for (let i = 0; i < 26; i++) {                             // retak halus
      a.strokeStyle = 'rgba(16,18,22,0.55)'; h.strokeStyle = '#3a3a3a'; a.lineWidth = h.lineWidth = 1;
      let x = rr() * s, y = rr() * s; a.beginPath(); h.beginPath(); a.moveTo(x, y); h.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (rr() - 0.5) * 46; y += (rr() - 0.5) * 46; a.lineTo(x, y); h.lineTo(x, y); }
      a.stroke(); h.stroke();
    }
    for (let i = 0; i < 7; i++) {                              // genangan: gelap + sangat licin
      const x = rr() * s, y = rr() * s, rad = 26 + rr() * 58;
      const g = a.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, 'rgba(14,18,26,0.85)'); g.addColorStop(1, 'rgba(14,18,26,0)');
      a.fillStyle = g; a.beginPath(); a.arc(x, y, rad, 0, 7); a.fill();
      const gr = r.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, 'rgba(18,18,18,0.95)'); gr.addColorStop(1, 'rgba(18,18,18,0)');
      r.fillStyle = gr; r.beginPath(); r.arc(x, y, rad, 0, 7); r.fill();
    }
  }, 2, 60);
  const plasterPBR = pbrSet(256, (a, r, h, s) => {
    const rr = rng(515);
    a.fillStyle = '#cbbfa8'; a.fillRect(0, 0, s, s);
    r.fillStyle = '#d8d8d8'; r.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = 165 + rr() * 70 | 0;
      a.fillStyle = `rgba(${v},${v - 12},${v - 34},0.6)`; a.fillRect(rr() * s, rr() * s, 2, 2);
      h.fillStyle = rr() < 0.5 ? '#9a9a9a' : '#666'; h.fillRect(rr() * s, rr() * s, 2, 2);
    }
    for (let i = 0; i < 12; i++) { // noda lembap vertikal
      const x = rr() * s; const g = a.createLinearGradient(x, 0, x + 14, 0);
      g.addColorStop(0, 'rgba(90,80,60,0)'); g.addColorStop(0.5, 'rgba(90,80,60,0.28)'); g.addColorStop(1, 'rgba(90,80,60,0)');
      a.fillStyle = g; a.fillRect(x, rr() * s * 0.4, 14, s);
    }
  }, 3, 3);
  const tilePBR = pbrSet(256, (a, r, h, s) => {
    const rr = rng(909);
    a.fillStyle = '#8f3d16'; a.fillRect(0, 0, s, s);
    r.fillStyle = '#b4b4b4'; r.fillRect(0, 0, s, s);
    h.fillStyle = '#404040'; h.fillRect(0, 0, s, s);
    const tw = 32, th = 42;
    for (let row = 0; row < s / th + 1; row++) for (let col = -1; col < s / tw + 1; col++) {
      const x = col * tw + (row % 2) * tw / 2, y = row * th;
      const v = 140 + rr() * 70 | 0;
      const g = a.createLinearGradient(x, y, x + tw, y);
      g.addColorStop(0, `rgb(${v * 0.55 | 0},${v * 0.26 | 0},14)`);
      g.addColorStop(0.5, `rgb(${v},${v * 0.45 | 0},24)`);
      g.addColorStop(1, `rgb(${v * 0.5 | 0},${v * 0.24 | 0},12)`);
      a.fillStyle = g; a.fillRect(x + 1, y + 1, tw - 2, th - 2);
      const gh = h.createLinearGradient(x, y, x + tw, y);
      gh.addColorStop(0, '#303030'); gh.addColorStop(0.5, '#e8e8e8'); gh.addColorStop(1, '#303030');
      h.fillStyle = gh; h.fillRect(x + 1, y + 1, tw - 2, th - 2);
    }
  }, 10, 2);
  const paintPBR = pbrSet(256, (a, r, h, s) => {
    const rr = rng(31337);
    a.fillStyle = '#f2f2f2'; a.fillRect(0, 0, s, s);       // dikali warna cat
    r.fillStyle = '#4d4d4d'; r.fillRect(0, 0, s, s);
    h.fillStyle = '#808080'; h.fillRect(0, 0, s, s);
    for (let i = 0; i < 7000; i++) {                        // metal flake
      const v = 190 + rr() * 65 | 0;
      a.fillStyle = `rgb(${v},${v},${v})`; a.fillRect(rr() * s, rr() * s, 1.3, 1.3);
      if (rr() < 0.4) { r.fillStyle = '#2e2e2e'; r.fillRect(rr() * s, rr() * s, 2, 2); }
    }
  }, 4, 4);

  // environment map sederhana untuk refleksi PBR (langit navy + lampu hangat)
  {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1c2c50);
    const warm = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
    warm.position.set(18, 7, -10); envScene.add(warm);
    const warm2 = warm.clone(); warm2.position.set(-16, 5, 12); envScene.add(warm2);
    const cool = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7d9fd8 }));
    cool.position.set(0, 22, 0); envScene.add(cool);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.05).texture;
    pmrem.dispose();
  }

  // ===== konversi material: lingkungan PBR, cat mobil metalik, outline tetap =====
  const carSet = new Set(); carRed.traverse(o => carSet.add(o)); carBlue.traverse(o => carSet.add(o));
  let roadMesh = null;
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.color.set(0x8fb0e0); o.groundColor.set(0x5a4030); o.intensity = 0.52; }
    if (o.isDirectionalLight) o.intensity = (o === moon ? 1.05 : 0.32);
    if (!o.isMesh || !o.material || !o.material.isMeshToonMaterial) return;
    const m = o.material, isCar = carSet.has(o);
    o.geometry.computeBoundingSphere();
    const rad = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
    const isRoad = o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width === 8.6;
    if (isRoad) {
      roadMesh = o;
      o.material = new THREE.MeshStandardMaterial({
        ...asphaltPBR, color: 0xb9c2cc, roughness: 0.42, metalness: 0.08,
        normalScale: new THREE.Vector2(0.7, 0.7), envMapIntensity: 0.9,
      });
      __proStats.pbr.push('aspal basah (albedo+roughness+normal)');
      return;
    }
    if (isCar) {
      const c = m.color, sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
      if (rad > 1.1 && sat > 0.25) { // bodi/kabin cat metalik
        o.material = new THREE.MeshPhysicalMaterial({
          color: c.clone().multiplyScalar(1.18), map: paintPBR.map,
          roughnessMap: paintPBR.roughnessMap, roughness: 0.30, metalness: 0.55,
          clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.1, flatShading: true, emissive: c.clone().multiplyScalar(0.10),
        });
        if (!__proStats.pbr.includes('cat mobil metal-flake')) __proStats.pbr.push('cat mobil metal-flake');
        return;
      }
      o.material = new THREE.MeshStandardMaterial({
        color: c.clone().multiplyScalar(0.55), map: m.map || null,
        roughness: 0.38, metalness: 0.55, envMapIntensity: 1.0,
        emissive: m.emissive ? m.emissive.clone().multiplyScalar(0.5) : 0x000000,
      });
      return;
    }
    // lingkungan
    const isRoofTile = Math.abs(m.color.r - 0.71) < 0.2 && m.color.g < 0.45 && rad > 3;
    o.material = new THREE.MeshStandardMaterial({
      color: m.map ? new THREE.Color(0x6e7887) : m.color.clone().multiplyScalar(0.72),
      map: isRoofTile ? tilePBR.map : (m.map || null),
      roughnessMap: isRoofTile ? tilePBR.roughnessMap : plasterPBR.roughnessMap,
      normalMap: isRoofTile ? tilePBR.normalMap : plasterPBR.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: isRoofTile ? 0.72 : 0.88, metalness: 0.02, envMapIntensity: 0.30,
      emissive: m.emissive || 0x000000, emissiveMap: m.emissiveMap || null, emissiveIntensity: 0.55,
      transparent: m.transparent, opacity: m.opacity, side: m.side,
    });
    if (isRoofTile && !__proStats.pbr.includes('genteng tanah liat')) __proStats.pbr.push('genteng tanah liat');
    if (m.map && !__proStats.pbr.includes('dinding plester + fasad')) __proStats.pbr.push('dinding plester + fasad');
  });
  // emissive boost agar bloom menangkap lampu (bukan seluruh scene)
  scene.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.isMeshBasicMaterial) return;
    const c = o.material.color, mx = Math.max(c.r, c.g, c.b);
    o.geometry.computeBoundingSphere();
    const brad = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 9;
    if (mx > 0.72 && !o.material.map && brad < 0.34) o.material.color = c.clone().multiplyScalar(2.6);
    else if (o.material.map && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.width > 3) o.material.color = new THREE.Color(1.5, 1.5, 1.5); // papan POS RONDA
  });

  // ===== procedural instancing: elemen berulang satu draw call per jenis =====
  const dummy = new THREE.Object3D();
  const instancedSets = [];
  function makeInstanced(name, geo, mat, items) {
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
    const col = new THREE.Color();
    items.forEach((it, i) => { if (it.c) im.setColorAt(i, col.set(it.c)); });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    instancedSets.push({ im, items });
    __proStats.instancing[name] = items.length;
    return im;
  }
  {
    const r = rng(60606);
    // genteng instanced di tepi atap kedua sisi gang
    const tiles = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 46; i++) for (let k = 0; k < 11; k++) {
      tiles.push({
        x: sx * (4.28 + k * 0.30), y: 4.42 + k * 0.105 + (i % 3) * 0.5, z: 14 - i * 7 + (k % 2) * 0.18,
        rz: sx * 0.34, s: 0.92 + r() * 0.2,
        c: new THREE.Color().setHSL(0.045 + r() * 0.02, 0.72, 0.30 + r() * 0.14).getHex(),
      });
    }
    makeInstanced('genteng', new THREE.BoxGeometry(0.34, 0.07, 0.62),
      new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.02 }), tiles);
    // paving trotoar
    const paving = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 150; i++)
      paving.push({ x: sx * 4.48, y: 0.215, z: 16 - i * 2.1, s: 1, c: new THREE.Color().setHSL(0.09, 0.10, 0.24 + r() * 0.10).getHex() });
    makeInstanced('paving trotoar', new THREE.BoxGeometry(0.78, 0.045, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.92 }), paving);
    // pagar bambu/kayu tepi gang
    const fence = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 130; i++)
      fence.push({ x: sx * 4.62, y: 0.55, z: 15 - i * 2.45, rz: (r() - 0.5) * 0.05, s: 0.9 + r() * 0.25, c: new THREE.Color().setHSL(0.08, 0.45, 0.26 + r() * 0.14).getHex() });
    makeInstanced('pagar kayu', new THREE.CylinderGeometry(0.045, 0.05, 1.1, 7),
      new THREE.MeshStandardMaterial({ roughness: 0.95 }), fence);
    // tanaman pot / semak tepi gang
    const plants = [];
    for (let i = 0; i < 170; i++) {
      const sx = i % 2 ? 1 : -1;
      plants.push({ x: sx * (4.25 + r() * 0.3), y: 0.42 + r() * 0.35, z: 16 - r() * 315, ry: r() * 6.28, s: 0.38 + r() * 0.55, c: new THREE.Color().setHSL(0.32 + r() * 0.06, 0.5, 0.13 + r() * 0.10).getHex() });
    }
    makeInstanced('tanaman', new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), plants);
    // bohlam gantung melintang gang (emissive untuk bloom)
    const bulbs = [];
    for (let i = 0; i < 26; i++) for (let k = 0; k < 5; k++) {
      const x = -3.2 + k * 1.6, u = (x + 4.8) / 9.6;
      bulbs.push({ x, y: 6.9 + (i % 4) * 0.8 - Math.sin(u * Math.PI) * 1.1, z: 12 - i * 12.5, s: 1, c: [0xffd9a0, 0xffb37a, 0xffe9c4][(i + k) % 3] });
    }
    const bulbMesh = makeInstanced('bohlam gantung', new THREE.SphereGeometry(0.10, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs);
    bulbMesh.castShadow = false;
    // debu melayang di cahaya lampu
    const dust = [];
    for (let i = 0; i < 420; i++)
      dust.push({ x: (r() - 0.5) * 8.4, y: 0.3 + r() * 4.6, z: 16 - r() * 315, s: 0.5 + r(), c: 0xffe2b8 });
    const dustMesh = makeInstanced('debu cahaya', new THREE.SphereGeometry(0.022, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), dust);
    dustMesh.castShadow = false; dustMesh.receiveShadow = false;
  }

  // ===== volumetric light: kerucut shader fresnel + fade aksial =====
  const volUniformsList = [];
  function volumetricMaterial(color, strength) {
    const uniforms = { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: { value: 0 } };
    volUniformsList.push(uniforms);
    return new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
        void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0);
          vNormal=normalMatrix*normal; vView=-mv.xyz;
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uStrength; uniform float uTime;
        varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
        void main(){
          float axial = pow(clamp(vUv.y,0.0,1.0), 1.7);
          vec3 N = vNormal / max(length(vNormal), 1e-4);
          vec3 V = vView / max(length(vView), 1e-4);
          float rim = clamp(abs(dot(N, V)), 0.0, 1.0);
          float body = pow(rim, 1.6);
          float shimmer = 0.9 + 0.1*sin(vUv.y*26.0 - uTime*2.2 + vUv.x*12.0);
          float a = clamp(axial * body * uStrength * shimmer, 0.0, 0.85);
          gl_FragColor = vec4(uColor * a, a);
        }`,
    });
  }
  {
    // kerucut dari tiap lampu jalan (point light di movers)
    const lampLights = [];
    scene.traverse(o => { if (o.isPointLight) lampLights.push(o); });
    for (const pl of lampLights) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.85, 4.5, 24, 1, true), volumetricMaterial(0xffbe78, 0.24));
      cone.position.copy(pl.position); cone.position.y -= 2.25;
      cone.rotation.x = Math.PI; // apex di bohlam, membuka ke bawah (uv.y=1 di apex)
      pl.parent.add(cone);
      __proStats.volumetric++;
    }
    // headlight: ganti material kerucut lama dengan volumetrik
    for (const car of [carRed, carBlue]) car.traverse(o => {
      if (o.isMesh && o.geometry.type === 'ConeGeometry' && o.material.transparent && o.material.blending === THREE.AdditiveBlending) {
        o.material = volumetricMaterial(0xffdfae, 0.16);
        __proStats.volumetric++;
      }
    });
    // berkas bulan miring menembus celah gang
    for (let i = 0; i < 5; i++) {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 26), volumetricMaterial(0x9db9e8, 0.10));
      shaft.position.set(-1.5 + i * 0.4, 8.5, -18 - i * 34);
      shaft.rotation.set(0.25, 0.35, 0.62);
      scene.add(shaft);
      __proStats.volumetric++;
    }
  }

  // ===== planar reflection di aspal basah (algoritma Reflector) =====
  const reflRT = new THREE.WebGLRenderTarget(640, 360, { samples: 0 });
  const reflUniforms = {
    tReflect: { value: reflRT.texture },
    uTexMatrix: { value: new THREE.Matrix4() },
    uTime: { value: 0 }, uStrength: { value: 0.14 },
  };
  const reflPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, ROAD_LEN),
    new THREE.ShaderMaterial({
      uniforms: reflUniforms, transparent: true, depthWrite: false, fog: false,
      vertexShader: `
        uniform mat4 uTexMatrix; varying vec4 vUvP; varying vec3 vWorld;
        void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorld=wp.xyz;
          vUvP=uTexMatrix*wp; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `
        uniform sampler2D tReflect; uniform float uTime; uniform float uStrength;
        varying vec4 vUvP; varying vec3 vWorld;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec2 ripple = vec2(
            sin(vWorld.z*3.1+uTime*1.7)+sin(vWorld.x*5.0-uTime*1.3),
            cos(vWorld.x*9.0+uTime*1.1)) * 0.0011;
          vec4 uvp = vUvP; uvp.xy += ripple*uvp.w;
          vec3 refl = texture2DProj(tReflect, uvp).rgb;
          float puddle = smoothstep(0.15,0.85,0.5+0.5*sin(vWorld.x*1.7+sin(vWorld.z*0.45)*2.4)*sin(vWorld.z*0.32+1.7));
          float fade = smoothstep(90.0, 18.0, length(vWorld.xz - cameraPosition.xz));
          float a = uStrength * (0.35+0.65*puddle) * fade;
          gl_FragColor = vec4(refl, a);
        }`,
    }));
  reflPlane.rotation.x = -Math.PI / 2; reflPlane.position.y = 0.028;
  reflPlane.renderOrder = 2;
  scene.add(reflPlane);

  const virtualCamera = new THREE.PerspectiveCamera();
  const reflectorPlane = new THREE.Plane(), normal = new THREE.Vector3(0, 1, 0);
  const mirrorWorldPos = new THREE.Vector3(), cameraWorldPos = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4(), lookAtPos = new THREE.Vector3();
  const clipPlane = new THREE.Vector4(), view = new THREE.Vector3(), target = new THREE.Vector3();
  const q = new THREE.Vector4(), textureMatrix = reflUniforms.uTexMatrix.value;
  function renderReflection() {
    mirrorWorldPos.set(0, 0.028, 0);
    cameraWorldPos.setFromMatrixPosition(camera.matrixWorld);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPos.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPos);
    view.subVectors(mirrorWorldPos, cameraWorldPos);
    if (view.dot(normal) > 0) return; // kamera di bawah bidang
    view.reflect(normal).negate().add(mirrorWorldPos);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPos.subVectors(cameraWorldPos, lookAtPos).reflect(normal).negate().add(cameraWorldPos);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    virtualCamera.lookAt(lookAtPos);
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    // oblique frustum clipping agar geometri di bawah aspal tidak ikut
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, mirrorWorldPos);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const pm = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1.0;
    q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    pm.elements[2] = clipPlane.x; pm.elements[6] = clipPlane.y;
    pm.elements[10] = clipPlane.z + 1.0 - 0.003; pm.elements[14] = clipPlane.w;
    reflPlane.visible = false;
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(reflRT);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, virtualCamera);
    renderer.setRenderTarget(prevRT);
    reflPlane.visible = true;
  }

  // ===== emissive bloom + color grading (post-processing manual) =====
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quadMesh.frustumCulled = false; quadScene.add(quadMesh);
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: frag,
  });
  const sceneRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 0 });
  const brightMat = pass(`
    uniform sampler2D tSrc; varying vec2 vUv;
    void main(){ vec3 c=texture2D(tSrc,vUv).rgb;
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      float k=smoothstep(0.72,1.25,l);
      c=mix(c,vec3(0.0),vec3(isnan(c.r),isnan(c.g),isnan(c.b)));
      gl_FragColor=vec4(clamp(c,vec3(0.0),vec3(4.0))*k,1.0); }`, { tSrc: { value: null } });
  const blurMat = pass(`
    uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
    void main(){
      vec3 s=texture2D(tSrc,vUv).rgb*0.227;
      s+=(texture2D(tSrc,vUv+uDir*1.38).rgb+texture2D(tSrc,vUv-uDir*1.38).rgb)*0.316;
      s+=(texture2D(tSrc,vUv+uDir*3.23).rgb+texture2D(tSrc,vUv-uDir*3.23).rgb)*0.070;
      gl_FragColor=vec4(s,1.0); }`, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
  const gradeMat = pass(`
    uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uTime; uniform float uBlur; varying vec2 vUv;
    void main(){
      // motion blur radial: sampel menyebar dari pusat sebanding kecepatan,
      // pusat (mobil) tetap tajam, tepi frame (dinding/aspal) melesat
      vec2 dir=(vUv-vec2(0.5,0.46))*uBlur;
      vec3 c=texture2D(tScene,vUv).rgb*0.40;
      c+=texture2D(tScene,vUv-dir).rgb*0.20;
      c+=texture2D(tScene,vUv-dir*2.0).rgb*0.12;
      c+=texture2D(tScene,vUv+dir).rgb*0.18;
      c+=texture2D(tScene,vUv+dir*2.0).rgb*0.10;
      c=mix(c,vec3(0.0),vec3(isnan(c.r),isnan(c.g),isnan(c.b)));
      c=clamp(c,vec3(0.0),vec3(6.0));
      c+=texture2D(tBloom,vUv).rgb*0.85;                       // emissive bloom
      c=mix(c, c*c*(3.0-2.0*c), 0.26);                          // kontras sinematik
      c=max(c-vec3(0.010,0.009,0.006),0.0);                      // deep cinematic blacks
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      c=mix(vec3(l),c,1.22);                                    // saturasi kaya
      c+=vec3(0.010,0.034,0.095)*(1.0-smoothstep(0.0,0.55,l));  // bayangan cool blue/ungu
      c+=vec3(0.095,0.045,0.0)*smoothstep(0.55,1.15,l);         // highlight warm orange
      float d=distance(vUv,vec2(0.5,0.46));
      c*=1.0-0.40*smoothstep(0.42,0.92,d);                      // vignette
      c*=0.94;
      c=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0); // ACES filmic
      c=pow(c,vec3(0.4545));                                     // sRGB
      gl_FragColor=vec4(c,1.0); }`,
    { tScene: { value: null }, tBloom: { value: null }, uTime: { value: 0 }, uBlur: { value: 0 } });
  const bloomA = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType });
  const bloomB = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType });
  function runPass(mat, target) { quadMesh.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }

  __proUpdate = (t, dist) => {
    for (const { im, items } of instancedSets) {
      items.forEach((it, i) => {
        let z = it.z + dist;
        z = ((z - 30) % ROAD_LEN + ROAD_LEN) % ROAD_LEN - ROAD_LEN + 30;
        dummy.position.set(it.x, it.y, z);
        dummy.rotation.set(0, it.ry || 0, it.rz || 0);
        dummy.scale.setScalar(it.s || 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    }
    for (const u of volUniformsList) u.uTime.value = t;
    reflUniforms.uTime.value = t;
    gradeMat.uniforms.uTime.value = t;
    gradeMat.uniforms.uBlur.value = window.__blurK || 0;
  };
  __proRender = () => {
    renderReflection();
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene, camera);
    brightMat.uniforms.tSrc.value = sceneRT.texture;
    runPass(brightMat, bloomA);
    let src = bloomA, dst = bloomB;
    for (let i = 0; i < 5; i++) {
      const rad = 1.2 + i * 1.15;
      blurMat.uniforms.tSrc.value = src.texture;
      blurMat.uniforms.uDir.value.set(rad / (W >> 1), 0); runPass(blurMat, dst);
      blurMat.uniforms.tSrc.value = dst.texture;
      blurMat.uniforms.uDir.value.set(0, rad / (H >> 1)); runPass(blurMat, src);
    }
    gradeMat.uniforms.tScene.value = sceneRT.texture;
    gradeMat.uniforms.tBloom.value = src.texture;
    runPass(gradeMat, null);
  };
  window.__proStats = __proStats;
}

// ---------- lighting sinematik Hollywood ----------
// Mobil selalu di sekitar origin (dunia yang bergerak), jadi rig lampu
// relatif terhadap mobil: rim biru/ungu dari belakang-samping membentuk
// siluet bodi, key oranye hangat dari depan-atas menonjolkan kap/atap.
const rimBlue = new THREE.PointLight(0x4a7dff, 150, 60, 1.9);
rimBlue.position.set(-7.5, 3.4, 9.5); scene.add(rimBlue);
const rimPurple = new THREE.PointLight(0x8a4dff, 120, 60, 1.9);
rimPurple.position.set(7.5, 3.0, 9.5); scene.add(rimPurple);
const keyWarm = new THREE.PointLight(0xff9a3c, 110, 55, 1.9);
keyWarm.position.set(0, 5.2, -10.5); scene.add(keyWarm);
const fillCool = new THREE.PointLight(0x6fa8ff, 60, 50, 2.0);
fillCool.position.set(0, 6.5, 2); scene.add(fillCool);

// ---------- DRIVER terlihat di kokpit (kedua mobil) ----------
// Driver prosedural low-poly rapi, sama di kedua mobil (hanya warna aksen
// baju/stripe mengikuti warna mobil). Koordinat lokal mobil: depan -Z,
// kabin z -0,5..0,8, driver kiri x=-0,38, kepala y~1,02, setir z~-0,02.
// Animasi murni fungsi t (deterministik): napas + gerak kepala halus,
// badan terdorong ke belakang saat launch & surge akhir, tangan kiri
// selalu di setir, tangan kanan pindah ke tuas persneling pada
// t=13,7 dan t=16,3 (timestamp audio) lalu kembali ke setir.
const DRIVER_X = -0.38;
function driverMaterials(accentColor) {
  const std = (color, rough = 0.75, emissiveK = 0.16) => new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: 0.0, flatShading: true,
    emissive: new THREE.Color(color).multiplyScalar(emissiveK),
  });
  return {
    skin: std(0xe8b088, 0.62, 0.20),
    hair: std(0x33200f, 0.88, 0.12),
    jacket: std(0x3d465e, 0.82, 0.16),
    shirt: std(accentColor, 0.78, 0.30),
    pants: std(0x3a4258, 0.85, 0.20),
    shoe: std(0x17181d, 0.7, 0.10),
    seat: std(0x2a2d38, 0.9, 0.16),
    seatAccent: std(accentColor, 0.8, 0.14),
    trim: std(0x23252d, 0.85, 0.10),
    dark: std(0x101116, 0.6, 0.08),
    eye: new THREE.MeshBasicMaterial({ color: 0x140d0a }),
    eyeWhite: new THREE.MeshBasicMaterial({ color: 0xf4ede2 }),
    screen: new THREE.MeshBasicMaterial({ color: 0x17475c }),
    screenWarm: new THREE.MeshBasicMaterial({ color: 0xa86a30 }),
  };
}
function dMesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function limbMesh(r, mat) {
  // silinder satuan: diposisikan/di-orientasikan antar dua titik tiap frame
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, 1, 10), mat);
  m.castShadow = true;
  return m;
}
const _lv1 = new THREE.Vector3(), _lv2 = new THREE.Vector3(), _lv3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
function setLimb(mesh, ax, ay, az, bx, by, bz) {
  _lv1.set(ax, ay, az); _lv2.set(bx, by, bz);
  _lv3.subVectors(_lv2, _lv1);
  const len = Math.max(_lv3.length(), 0.001);
  mesh.position.copy(_lv1).addScaledVector(_lv3, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(_up, _lv3.normalize());
}
function buildSeat(M, x) {
  const g = new THREE.Group();
  const cushion = dMesh(new THREE.BoxGeometry(0.52, 0.15, 0.54), M.seat, x, 0.42, 0.36);
  g.add(cushion);
  for (const sx of [-1, 1]) {
    const bolster = dMesh(new THREE.BoxGeometry(0.11, 0.20, 0.50), M.seat, x + sx * 0.26, 0.48, 0.36);
    bolster.rotation.z = -sx * 0.35; g.add(bolster);
  }
  const back = dMesh(new THREE.BoxGeometry(0.52, 0.66, 0.15), M.seat, x, 0.75, 0.63);
  back.rotation.x = 0.17; g.add(back);
  const stripe = dMesh(new THREE.BoxGeometry(0.08, 0.60, 0.03), M.seatAccent, x, 0.79, 0.545);
  stripe.rotation.x = 0.17; g.add(stripe);
  for (const sx of [-1, 1]) {
    const wing = dMesh(new THREE.BoxGeometry(0.11, 0.62, 0.16), M.seat, x + sx * 0.27, 0.80, 0.58);
    wing.rotation.x = 0.17; wing.rotation.z = -sx * 0.22; g.add(wing);
  }
  const headrest = dMesh(new THREE.BoxGeometry(0.31, 0.19, 0.13), M.seat, x, 1.05, 0.72);
  headrest.rotation.x = 0.17; g.add(headrest);
  return g;
}
function buildDriver(car, accentColor, phase) {
  const M = driverMaterials(accentColor);
  const root = new THREE.Group(); // ruang lokal mobil
  car.add(root);

  // ----- interior: lantai, panel pintu, dash, konsol, jok -----
  root.add(dMesh(new THREE.BoxGeometry(1.52, 0.09, 1.85), M.trim, 0, 0.30, 0.02)); // lantai kabin
  root.add(dMesh(new THREE.BoxGeometry(1.52, 0.70, 0.10), M.trim, 0, 0.65, 0.92)); // bulkhead belakang jok
  for (const sx of [-1, 1]) {
    root.add(dMesh(new THREE.BoxGeometry(0.07, 0.52, 1.35), M.trim, sx * 0.73, 0.60, 0.02)); // panel pintu
    root.add(dMesh(new THREE.BoxGeometry(0.03, 0.045, 1.10), M.seatAccent, sx * 0.69, 0.74, 0.02)); // strip aksen pintu
  }
  const dash = dMesh(new THREE.BoxGeometry(1.46, 0.22, 0.44), M.trim, 0, 0.79, -0.54);
  dash.rotation.x = 0.10; root.add(dash);
  const dashTop = dMesh(new THREE.BoxGeometry(1.46, 0.07, 0.52), M.dark, 0, 0.905, -0.52);
  dashTop.rotation.x = 0.10; root.add(dashTop);
  const cluster = dMesh(new THREE.BoxGeometry(0.30, 0.14, 0.03), M.screen, DRIVER_X, 0.885, -0.345);
  cluster.rotation.x = -0.28; root.add(cluster);
  const clusterBar = dMesh(new THREE.BoxGeometry(0.28, 0.035, 0.035), M.screenWarm, DRIVER_X, 0.925, -0.335);
  clusterBar.rotation.x = -0.28; root.add(clusterBar);
  const centerScreen = dMesh(new THREE.BoxGeometry(0.30, 0.19, 0.03), M.screen, 0.10, 0.91, -0.46);
  centerScreen.rotation.set(-0.18, 0.28, 0); root.add(centerScreen);
  root.add(dMesh(new THREE.BoxGeometry(0.34, 0.24, 1.00), M.trim, 0, 0.50, 0.20)); // konsol tengah
  root.add(buildSeat(M, DRIVER_X));
  root.add(buildSeat(M, 0.38)); // jok penumpang kosong

  // ----- setir + kolom -----
  const column = limbMesh(0.032, M.dark);
  setLimb(column, DRIVER_X, 0.80, -0.40, DRIVER_X, 0.835, -0.06);
  root.add(column);
  const wheelTilt = new THREE.Group();
  wheelTilt.position.set(DRIVER_X, 0.845, -0.02);
  wheelTilt.rotation.x = -0.30; // bidang setir miring ke driver
  root.add(wheelTilt);
  const wheelSpin = new THREE.Group();
  wheelTilt.add(wheelSpin);
  const rim = dMesh(new THREE.TorusGeometry(0.185, 0.027, 10, 28), M.dark);
  wheelSpin.add(rim);
  const rimAccent = dMesh(new THREE.TorusGeometry(0.185, 0.029, 8, 10, 0.7), M.seatAccent);
  rimAccent.rotation.z = Math.PI / 2 - 0.35; wheelSpin.add(rimAccent); // penanda atas setir
  for (const a of [Math.PI, 0, -Math.PI / 2]) {
    const spoke = dMesh(new THREE.BoxGeometry(0.17, 0.045, 0.035), M.trim,
      Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0);
    spoke.rotation.z = a; wheelSpin.add(spoke);
  }
  const hub = dMesh(new THREE.CylinderGeometry(0.062, 0.062, 0.06, 14), M.trim);
  hub.rotation.x = Math.PI / 2; wheelSpin.add(hub);
  const hubLogo = dMesh(new THREE.CylinderGeometry(0.030, 0.030, 0.065, 12), M.seatAccent);
  hubLogo.rotation.x = Math.PI / 2; wheelSpin.add(hubLogo);

  // ----- tuas persneling (pivot di konsol) -----
  const boot = dMesh(new THREE.CylinderGeometry(0.045, 0.085, 0.10, 12), M.dark, -0.12, 0.64, 0.14);
  root.add(boot);
  const shifter = new THREE.Group();
  shifter.position.set(-0.12, 0.66, 0.14);
  root.add(shifter);
  const lever = dMesh(new THREE.CylinderGeometry(0.016, 0.020, 0.17, 10), M.trim, 0, 0.085, 0);
  shifter.add(lever);
  const knob = dMesh(new THREE.SphereGeometry(0.042, 14, 10), M.dark, 0, 0.185, 0);
  knob.scale.set(0.9, 1.1, 0.9); shifter.add(knob);
  const knobTop = dMesh(new THREE.SphereGeometry(0.020, 10, 8), M.seatAccent, 0, 0.222, 0);
  shifter.add(knobTop);

  // ----- pedal -----
  const gasPedal = dMesh(new THREE.BoxGeometry(0.09, 0.17, 0.03), M.dark, -0.26, 0.24, -0.54);
  gasPedal.rotation.x = -0.55; root.add(gasPedal);
  const brakePedal = dMesh(new THREE.BoxGeometry(0.13, 0.11, 0.03), M.dark, -0.45, 0.26, -0.54);
  brakePedal.rotation.x = -0.55; root.add(brakePedal);

  // ----- badan driver (pivot pinggul, bisa terdorong ke belakang) -----
  const torso = new THREE.Group();
  torso.position.set(DRIVER_X, 0.52, 0.40);
  root.add(torso);
  const pelvis = dMesh(new THREE.SphereGeometry(0.185, 14, 10), M.pants, 0, 0.02, 0.02);
  pelvis.scale.set(1.05, 0.72, 0.85); torso.add(pelvis);
  const chest = dMesh(new THREE.CylinderGeometry(0.160, 0.195, 0.42, 14), M.jacket, 0, 0.22, 0);
  chest.scale.set(1.12, 1, 0.74); torso.add(chest);
  const chestTop = dMesh(new THREE.SphereGeometry(0.175, 14, 10), M.jacket, 0, 0.40, 0);
  chestTop.scale.set(1.22, 0.62, 0.78); torso.add(chestTop);
  const shirtPanel = dMesh(new THREE.BoxGeometry(0.17, 0.36, 0.045), M.shirt, 0, 0.23, -0.125);
  shirtPanel.rotation.x = 0.06; torso.add(shirtPanel);
  const zipper = dMesh(new THREE.BoxGeometry(0.025, 0.38, 0.02), M.dark, 0, 0.23, -0.152);
  torso.add(zipper);
  for (const sx of [-1, 1]) { // bahu + stripe lengan aksen
    const shoulder = dMesh(new THREE.SphereGeometry(0.088, 12, 9), M.jacket, sx * 0.205, 0.40, 0);
    torso.add(shoulder);
  }
  const collar = dMesh(new THREE.CylinderGeometry(0.085, 0.105, 0.09, 12), M.shirt, 0, 0.465, 0.01);
  torso.add(collar);
  const neck = dMesh(new THREE.CylinderGeometry(0.052, 0.058, 0.11, 10), M.skin, 0, 0.475, -0.005);
  torso.add(neck);
  // sabuk pengaman diagonal
  const belt = dMesh(new THREE.BoxGeometry(0.055, 0.52, 0.018), M.dark, -0.03, 0.25, -0.145);
  belt.rotation.z = 0.62; torso.add(belt);

  // ----- kepala + rambut + wajah fokus -----
  const head = new THREE.Group();
  head.position.set(0, 0.50, -0.02); // pusat kepala abs y=1,02
  torso.add(head);
  const skull = dMesh(new THREE.SphereGeometry(0.124, 18, 14), M.skin);
  skull.scale.set(0.90, 1.06, 0.96); head.add(skull);
  const jaw = dMesh(new THREE.SphereGeometry(0.088, 14, 10), M.skin, 0, -0.055, -0.018);
  jaw.scale.set(0.88, 0.82, 0.92); head.add(jaw);
  for (const sx of [-1, 1]) {
    const ear = dMesh(new THREE.SphereGeometry(0.032, 10, 8), M.skin, sx * 0.102, -0.005, 0.005);
    ear.scale.set(0.45, 0.85, 0.65); head.add(ear);
    // mata fokus: putih + pupil menatap lurus ke depan (-Z)
    const eyeW = dMesh(new THREE.SphereGeometry(0.021, 10, 8), M.eyeWhite, sx * 0.041, 0.012, -0.098);
    eyeW.scale.set(1.15, 0.78, 0.55); head.add(eyeW);
    const pupil = dMesh(new THREE.SphereGeometry(0.0105, 8, 8), M.eye, sx * 0.041, 0.012, -0.112);
    head.add(pupil);
    // alis menukik ke tengah = ekspresi fokus/tegang
    const brow = dMesh(new THREE.BoxGeometry(0.052, 0.013, 0.014), M.hair, sx * 0.043, 0.048, -0.104);
    brow.rotation.z = sx * 0.38; brow.rotation.y = -sx * 0.15; head.add(brow);
    const sideburn = dMesh(new THREE.BoxGeometry(0.020, 0.075, 0.045), M.hair, sx * 0.100, 0.030, -0.028);
    head.add(sideburn);
  }
  const nose = dMesh(new THREE.ConeGeometry(0.020, 0.055, 8), M.skin, 0, -0.022, -0.112);
  nose.rotation.x = -Math.PI / 2 - 0.25; head.add(nose);
  const mouth = dMesh(new THREE.BoxGeometry(0.048, 0.011, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x6e3b2e }), 0, -0.068, -0.096);
  head.add(mouth);
  // rambut: cap atas + belakang + poni menyamping (wajah tetap terbuka)
  const hairCap = dMesh(new THREE.SphereGeometry(0.130, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), M.hair, 0, 0.022, 0.020);
  hairCap.scale.set(0.94, 1.04, 1.0); hairCap.rotation.x = -0.30; head.add(hairCap);
  const hairBack = dMesh(new THREE.SphereGeometry(0.108, 14, 10), M.hair, 0, 0.014, 0.058);
  hairBack.scale.set(0.90, 0.98, 0.78); head.add(hairBack);
  const fringe = dMesh(new THREE.BoxGeometry(0.150, 0.040, 0.050), M.hair, 0.012, 0.106, -0.080);
  fringe.rotation.set(0.35, 0, -0.10); head.add(fringe);

  // ----- lengan & kaki (segmen antar titik, di-update per frame) -----
  const armL = { up: limbMesh(0.062, M.jacket), fore: limbMesh(0.050, M.jacket),
                 cuff: limbMesh(0.054, M.shirt), hand: dMesh(new THREE.SphereGeometry(0.044, 12, 9), M.skin) };
  const armR = { up: limbMesh(0.062, M.jacket), fore: limbMesh(0.050, M.jacket),
                 cuff: limbMesh(0.054, M.shirt), hand: dMesh(new THREE.SphereGeometry(0.044, 12, 9), M.skin) };
  for (const a of [armL, armR]) {
    a.hand.scale.set(0.85, 1.05, 1.15);
    root.add(a.up, a.fore, a.cuff, a.hand);
    // ibu jari kecil
    const thumb = dMesh(new THREE.SphereGeometry(0.020, 8, 7), M.skin, 0.035, 0.01, -0.03);
    a.hand.add(thumb);
  }
  const legL = { thigh: limbMesh(0.088, M.pants), shin: limbMesh(0.066, M.pants),
                 shoe: dMesh(new THREE.BoxGeometry(0.11, 0.07, 0.27), M.shoe) };
  const legR = { thigh: limbMesh(0.088, M.pants), shin: limbMesh(0.066, M.pants),
                 shoe: dMesh(new THREE.BoxGeometry(0.11, 0.07, 0.27), M.shoe) };
  for (const l of [legL, legR]) {
    const toe = dMesh(new THREE.BoxGeometry(0.105, 0.05, 0.06), M.seatAccent, 0, -0.008, -0.15);
    l.shoe.add(toe);
    root.add(l.thigh, l.shin, l.shoe);
  }

  // lampu kabin hangat agar driver terbaca di malam hari
  const cabinLight = new THREE.PointLight(0xffd9b0, 2.6, 3.6, 1.8);
  cabinLight.position.set(-0.18, 1.26, 0.02);
  root.add(cabinLight);
  const dashGlow = new THREE.PointLight(0x9fd8e8, 0.12, 1.6, 2.0);
  dashGlow.position.set(DRIVER_X, 0.95, -0.25);
  root.add(dashGlow);

  car.userData.driver = { root, torso, head, armL, armR, legL, legR,
                          wheelSpin, shifter, gasPedal, phase };
  return car.userData.driver;
}
buildDriver(carRed, 0xc22430, 0);
buildDriver(carBlue, 0x2456c8, 2.1);

// Seberapa jauh tangan kanan ke tuas (0=setir, 1=tuas) + tarikan tuas.
// Shift pada t=24,5 & 35,0 (35,0 terlihat di shot reaksi driver).
function gearShiftAt(t) {
  let reach = 0, pull = 0;
  for (const c of [24.5, 35.0]) {
    reach = Math.max(reach, seg(t, c - 0.33, c + 0.02) * (1 - seg(t, c + 0.30, c + 0.68)));
    pull = Math.max(pull, seg(t, c + 0.02, c + 0.20) * (1 - seg(t, c + 0.34, c + 0.70)));
  }
  return { reach, pull };
}
function updateDriver(car, t, rt, rev) {
  const d = car.userData.driver;
  if (!d) return;
  const ph = d.phase;
  // reaksi akselerasi: terdorong ke belakang saat launch (rt~0) & surge
  // akhir (rt 16,5-19,5), plus getaran rev opening yang sangat halus
  const launchPress = t >= OPEN ? Math.exp(-rt * 1.15) * seg(rt, 0, 0.28) : 0;
  const surgePress = seg(rt, 17.0, 18.0) * (1 - seg(rt, 20.0, 21.0)) * 0.55
    + seg(rt, 29.5, 30.3) * (1 - seg(rt, 31.5, 32.5)) * 0.5; // surge finish
  const press = clamp(launchPress + surgePress, 0, 1);
  const breathe = Math.sin(t * 1.7 + ph) * 0.004;
  const vib = rev * 0.0035 * Math.sin(t * 61 + ph * 7);
  const dz = press * 0.050 + vib;           // torso mundur ke jok
  const dy = -press * 0.014 + breathe;
  d.torso.position.set(DRIVER_X, 0.52 + dy, 0.40 + dz);
  d.torso.rotation.x = 0.10 + press * 0.10 + rev * 0.012 * Math.sin(t * 3.1 + ph);
  // kepala: fokus ke depan, scan halus, menahan g-force (sedikit menunduk
  // melawan dorongan), anggukan kecil mengikuti rev
  d.head.rotation.set(
    0.10 - press * 0.13 + 0.020 * Math.sin(t * 0.9 + ph) + rev * 0.018 * Math.sin(t * 6.3 + ph),
    0.07 * Math.sin(t * 0.55 + ph * 1.7),
    0.025 * Math.sin(t * 0.8 + ph));
  d.head.position.z = -0.02 + press * 0.018;

  // setir: koreksi kecil kontinu, lebih hidup saat ngebut
  const steer = (0.10 * Math.sin(rt * 0.85 + ph) + 0.05 * Math.sin(rt * 2.3 + ph * 3))
    * clamp(rt / 2.5, 0, 1) + rev * 0.03 * Math.sin(t * 9 + ph);
  d.wheelSpin.rotation.z = steer;

  // titik bahu/siku mengikuti torso; tangan di rim setir (9 & 3 lewat)
  const shY = 0.52 + dy + 0.40, shZ = 0.40 + dz;
  const gripY = 0.845 + 0.012, gripZ = -0.005;
  const handL = [DRIVER_X - 0.185, gripY - Math.sin(steer) * 0.10, gripZ];
  const handRwheel = [DRIVER_X + 0.185, gripY + Math.sin(steer) * 0.10, gripZ];
  const { reach, pull } = gearShiftAt(t);
  d.shifter.rotation.x = -0.06 + pull * 0.42; // tuas ditarik ke belakang
  const knobPos = [-0.12, 0.66 + Math.cos(pull * 0.42) * 0.19, 0.14 + Math.sin(pull * 0.42) * 0.19];
  const handR = handRwheel.map((v, j) => lerp(v, knobPos[j], reach));
  const elbowL = [DRIVER_X - 0.30, 0.66 + dy, 0.16 + dz * 0.6];
  const elbowR = [lerp(DRIVER_X + 0.30, -0.02, reach), lerp(0.66, 0.58, reach) + dy,
                  lerp(0.16, 0.30, reach) + dz * 0.6];
  setLimb(d.armL.up, DRIVER_X - 0.205, shY, shZ, ...elbowL);
  setLimb(d.armL.fore, ...elbowL, ...handL);
  setLimb(d.armL.cuff, lerp(elbowL[0], handL[0], 0.78), lerp(elbowL[1], handL[1], 0.78),
          lerp(elbowL[2], handL[2], 0.78), ...handL);
  d.armL.hand.position.set(...handL);
  d.armL.hand.rotation.z = 0.5;
  setLimb(d.armR.up, DRIVER_X + 0.205, shY, shZ, ...elbowR);
  setLimb(d.armR.fore, ...elbowR, ...handR);
  setLimb(d.armR.cuff, lerp(elbowR[0], handR[0], 0.78), lerp(elbowR[1], handR[1], 0.78),
          lerp(elbowR[2], handR[2], 0.78), ...handR);
  d.armR.hand.position.set(...handR);
  d.armR.hand.rotation.z = lerp(-0.5, 0.15, reach);

  // kaki: kiri istirahat, kanan menekan gas (rev opening / ngebut)
  const gas = t < OPEN ? clamp(rev, 0, 1) : clamp(0.72 + 0.28 * Math.sin(rt * 1.4 + ph), 0, 1);
  d.gasPedal.rotation.x = -0.55 + gas * 0.22;
  const hipY = 0.55 + dy;
  setLimb(d.legL.thigh, DRIVER_X - 0.11, hipY, 0.36, DRIVER_X - 0.14, 0.50, -0.10);
  setLimb(d.legL.shin, DRIVER_X - 0.14, 0.50, -0.10, DRIVER_X - 0.12, 0.17, -0.37);
  d.legL.shoe.position.set(DRIVER_X - 0.12, 0.15, -0.44);
  d.legL.shoe.rotation.x = -0.18;
  const ankleR = [DRIVER_X + 0.12, 0.19 - gas * 0.035, -0.40 - gas * 0.045];
  setLimb(d.legR.thigh, DRIVER_X + 0.11, hipY, 0.36, DRIVER_X + 0.13, 0.50, -0.10);
  setLimb(d.legR.shin, DRIVER_X + 0.13, 0.50, -0.10, ...ankleR);
  d.legR.shoe.position.set(ankleR[0], ankleR[1] - 0.02, ankleR[2] - 0.07);
  d.legR.shoe.rotation.x = -0.30 + gas * 0.28;
}

// ---------- render satu frame ----------
function setParticles(points, fn) {
  const arr = points.geometry.attributes.position.array;
  fn(arr);
  points.geometry.attributes.position.needsUpdate = true;
}
window.renderFrame = function (t) {
  t = clamp(t, 0, DUR - 0.001);
  const rt = clamp(t - OPEN, 0, 35.999);   // waktu balapan (14-50 dtk)
  const dist = distAt(rt, t), spd = t < OPEN ? 0 : speedAt(rt);
  const st = carState(t);
  const rev = revLevel(t);                 // vibrasi warm-up sinkron audio
  const cars = [[carRed, st.red], [carBlue, st.blue]];

  for (const [car, s] of cars) {
    car.position.set(s.x, 0.004 * Math.sin(t * 31 + s.x * 5) * clamp(spd / 46, 0, 1)
      + 0.0015 * rev * Math.sin(t * 83 + s.x * 7), s.z); // goyangan dikurangi jauh: stabil
    car.rotation.set(0.003 * Math.sin(t * 23 + s.x) + 0.001 * rev * Math.sin(t * 71 + s.x), s.yaw,
      0.006 * Math.sin(t * 17 + s.z) - s.yaw * 0.35 + 0.0008 * rev * Math.sin(t * 97 + s.z));
    const spin = dist / 0.39;
    // roda GLB: node DEF-Wheel berputar mengelilingi sumbu X ruang model
    // (depan model +Z sebelum dibalik wrapper, jadi tanda + agar menggelinding maju)
    for (const w of car.userData.wheels) {
      w.node.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), spin).multiply(w.base);
    }
    const flameK = clamp((spd - 30) / 20, 0, 1) * (0.55 + 0.45 * Math.sin(t * 47 + s.x * 9));
    for (const f of car.userData.flames) { f.scale.set(1, Math.max(flameK, 0.001), 1); f.visible = flameK > 0.05; }
  }

  // driver kedua mobil: reaksi akselerasi, setir, gear shift 24,5/35,0
  updateDriver(carRed, t, rt, rev);
  updateDriver(carBlue, t, rt, rev);

  // dunia bergerak mundur sejauh dist, recycle modulo panjang trek
  for (const m of movers) {
    let z = m.z + dist;
    z = ((z - 30) % ROAD_LEN + ROAD_LEN) % ROAD_LEN - ROAD_LEN + 30;
    m.obj.position.z = z;
  }
  // gerbang + garis finish: hidung biru (pemenang) menyentuh garis di
  // t=44,5 (rt=30,5); garis di z=-2,92 saat itu (hidung biru z=-0,50-2,42)
  finish.position.z = dist - distAt(30.5, 44.5) - 2.92;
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
  sparks.material.opacity = clamp(drift * 1.1 - 0.12, 0, 0.75);
  // asap ban: lahir tepat di ban belakang, memanjang ke belakang, membesar & memudar
  {
    const launch = rt < 2.6 && t >= OPEN ? (1 - rt / 2.6) : 0;
    const intensity = clamp((t < OPEN ? rev * 0.55 : 0.24) + drift * 1.15 + launch * 0.6, 0, 1.1);
    smokePuffs.forEach((sp, i) => {
      const src = i % 2 ? st.red : st.blue;
      const side = (i >> 1) % 2 ? 1 : -1;
      const cycle = 1.15;
      const age = ((t * 0.9 + (i * 0.618) % 1 * cycle) % cycle);
      const k = age / cycle;
      const seedR = rng(5000 + i * 13);
      const jitterX = (seedR() - 0.5), jitterY = seedR();
      sp.position.set(
        clamp(src.x + side * 0.82 + jitterX * (0.22 + k * 0.85), -4.15, 4.15),
        0.30 + k * (1.15 + jitterY * 0.7),
        src.z + 1.55 + age * (5.5 + spd * 0.42));
      const sc = (0.65 + k * 2.3) * (0.8 + jitterY * 0.45);
      sp.scale.set(sc * 1.35, sc * 0.82, 1);
      sp.material.opacity = 0.13 * intensity * Math.sin(Math.PI * clamp(k, 0, 1)) ** 0.7;
      sp.material.rotation += 0.0006 * (i % 2 ? 1 : -1);
      const shade = 0.62 - k * 0.08;
      sp.material.color.setRGB(shade, shade + 0.01, shade + 0.03);
    });
    dustPuffs.forEach((sp, i) => {
      const src = i % 2 ? st.red : st.blue;
      const cycle = 0.9;
      const age = ((t * 1.1 + (i * 0.754) % 1 * cycle) % cycle);
      const k = age / cycle;
      sp.position.set(
        clamp(src.x + ((i * 37) % 10 / 10 - 0.5) * (1.2 + k * 1.2), -4.2, 4.2),
        0.14 + k * 0.42,
        src.z + 1.7 + age * (4.5 + spd * 0.38));
      const sc = 0.9 + k * 2.6;
      sp.scale.set(sc * 1.6, sc * 0.5, 1);
      sp.material.opacity = 0.10 * intensity * Math.sin(Math.PI * k);
    });
  }
  // confetti finish
  const confK = seg(rt, 30.45, 30.85);
  confetti.visible = confK > 0;
  if (confetti.visible) setParticles(confetti, arr => {
    const r = rng(3000);
    const ft = rt - 30.45;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = (r() - 0.5) * 8.6;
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

  // kamera: satu spline kontinu 0-50 dtk (tanpa cut/lompatan)
  const cam = cinematicCameraAt(t);
  // redam shake/FOV-kick/motion-blur selama shot driver (12-14 & 33,5-36,5)
  const interiorK = Math.max(seg(t, 11.8, 12.6) * (1 - seg(t, 13.6, 14.4)),
                             seg(t, 33.4, 34.2) * (1 - seg(t, 35.9, 36.7)));
  const shake = clamp(spd / 46, 0, 1) * 0.007 * (1 - interiorK * 0.75); // sangat halus
  camera.position.set(
    cam.pos[0] + Math.sin(t * 39) * shake + Math.sin(t * 7.3) * shake * 0.7,
    cam.pos[1] + Math.sin(t * 47 + 2) * shake + Math.sin(t * 5.9 + 1) * shake * 0.6,
    cam.pos[2]);
  window.__blurK = clamp((spd - 18) / 46, 0, 1) * 0.008 * (window.__fpsK || 1) * (1 - interiorK * 0.85);
  camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);
  camera.fov = cam.fov + clamp(spd - 40, 0, 14) * 0.38 * (1 - interiorK); // FOV kick halus saat ngebut
  camera.updateProjectionMatrix();
  moon.target.position.set(0, 0, -10);

  __proUpdate(t, dist);
  __proRender();
};
window.__debug = { scene, camera, renderer, carRed, carBlue };

// ---------- muat model Corvette GLB, pasang ke kedua grup mobil ----------
{
  const inkOutlineMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `void main(){ vec3 p = position + normal * 0.045;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(0.055, 0.035, 0.075, 1.0); }`,
  });
  function installCorvette(gltfScene, car, bodyColor) {
    const model = gltfScene.clone(true);
    const wheels = [];
    model.traverse(o => {
      // GLTFLoader menyanitasi nama: "DEF-Wheel.Ft.L_95" -> "DEF-WheelFtL_95"
      if (/^DEF-Wheel(Ft|Bk)[LR]_/.test(o.name)) wheels.push({ node: o, base: o.quaternion.clone() });
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = mats.map(m => {
        const c = m.clone();
        if (c.name === 'material') { // material bodi utama -> tint merah/biru metalik
          return new THREE.MeshPhysicalMaterial({
            color: bodyColor, roughness: 0.20, metalness: 0.68,
            clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.1,
            emissive: new THREE.Color(bodyColor).multiplyScalar(0.05),
          });
        }
        // kaca: TintedGlass alpha 0,786 terlalu opaque -> transparan
        // realistis ~0,30 agar driver terlihat; kaca lain juga transparan
        if (c.name === 'TintedGlass' || c.name === 'Glass' || c.name === 'Glass.001' || c.name === 'RoughGlass') {
          const op = c.name === 'TintedGlass' ? 0.25 : c.name === 'RoughGlass' ? 0.24 : 0.14;
          const gm = new THREE.MeshPhysicalMaterial({
            color: 0x24384a, transparent: true, opacity: op, depthWrite: false,
            roughness: 0.14, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.12,
            envMapIntensity: 0.38, specularIntensity: 0.4,
          });
          gm.name = c.name;
          return gm;
        }
        if (c.name === 'material_14') c.color.set(0x2b2e36); // trim interior jangan hitam pekat
        if (c.name === 'Light' && c.emissive) { c.emissive.set(0xfff3d8); c.emissiveIntensity = 4.6; }      // headlight tajam -> bloom
        if (c.name === 'Glass_Red' && c.emissive) { c.emissive.set(0xff1620); c.emissiveIntensity = 3.0; }
        if ('envMapIntensity' in c) c.envMapIntensity = 1.15;
        return c;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
      if (cloned.some(m => m.transparent && m.depthWrite === false)) o.renderOrder = 6; // kaca digambar terakhir
      // outline tinta tipis hanya pada panel bodi cat (displacement normal,
      // bukan scale); kaca TIDAK boleh kena outline: shell BackSide-nya
      // opaque dan akan menelan driver di balik kaca
      if (mats.some(m => m.name === 'material')) {
        const ol = new THREE.Mesh(o.geometry, inkOutlineMat);
        ol.raycast = () => {}; o.add(ol);
      }
    });
    // bounds model: x lebar 4,51, y tinggi 2,62, z panjang 9,33 (depan +Z),
    // pusat z 2,85. Skala 0,519 -> panjang 4,84 m sama seperti mobil lama,
    // lebar spion 2,34 m, tinggi 1,36 m; dibalik agar depan menghadap -Z.
    model.position.set(0, -0.003, -2.853);
    const wrap = new THREE.Group();
    wrap.add(model);
    wrap.scale.setScalar(0.519);
    wrap.rotation.y = Math.PI;
    car.add(wrap);
    car.userData.wheels = wheels;
    return wheels.length;
  }
  new GLTFLoader().load('../model/corvette.glb',
    gltf => {
      const nRed = installCorvette(gltf.scene, carRed, 0xa8121f);
      const nBlue = installCorvette(gltf.scene, carBlue, 0x1450b4);
      window.__corvette = { wheelsRed: nRed, wheelsBlue: nBlue };
      window.renderFrame(0);
      window.__ready = true;
    },
    undefined,
    err => { window.__ready = 'error: ' + (err && err.message ? err.message : err); });
}
