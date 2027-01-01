// TES GTR R34 di Kota Veyron — versi lite untuk render laptop (GLB kota + GLB GTR + NPC).
// NPC: mobil Corvette Harri3D CC-BY (versi ringan 33,8rb segitiga) + orang NPC pack CC-BY (10 karakter ringan). Kota asli tidak diubah.
// GTR CC-BY-NC-SA: TES NON-KOMERSIAL SAJA, jangan masuk episode monetisasi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.mjs';

const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(1); renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.26;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b1026);
scene.fog=new THREE.Fog(0x141c3d,420,1550);
const camera=new THREE.PerspectiveCamera(50,16/9,0.1,4000);
scene.add(new THREE.HemisphereLight(0x8fa8f0,0x2a2440,1.18));
const moon=new THREE.DirectionalLight(0xbdd0ff,0.95); moon.position.set(-300,420,-180); scene.add(moon);
const warm=new THREE.DirectionalLight(0xffc890,0.5); warm.position.set(250,160,300); scene.add(warm);
for(const [x,y,z,c,i] of [[-282,10,148,0xff2a3c,220],[60,12,190,0x37ff9a,140],[292,16,128,0x4da3ff,180],[-220,10,-160,0xffbe78,140]]){
  const p=new THREE.PointLight(c,i,85,1.8); p.position.set(x,y,z); scene.add(p);
}
// rute loop yang sama dengan kota (tidak diubah)
const ctrl=[[-260,195],[-262,60],[-260,-70],[-248,-138],[-205,-168],[-150,-138],[-95,-150],
 [-40,-182],[38,-108],[105,-150],[175,-162],[232,-160],[238,-95],[236,-20],
 [240,55],[292,105],[300,158],[248,202],[120,208],[-40,208],[-180,204]]
 .map(([x,z])=>new THREE.Vector3(x,0,z));
const curve=new THREE.CatmullRomCurve3(ctrl,true,'catmullrom',0.35);
const LOOP_LEN=curve.getLength();
function frameAt(u){const p=curve.getPointAt(u),t=curve.getTangentAt(u);t.y=0;t.normalize();
  return{p,t,n:new THREE.Vector3(-t.z,0,t.x)};}
function nearestDist(x,z){let best=0,bd=1e18;
  for(let i=0;i<=1800;i++){const u=i/1800,p=curve.getPointAt(u);
    const d=(p.x-x)**2+(p.z-z)**2; if(d<bd){bd=d;best=u;}} return best*LOOP_LEN;}
const D={start:nearestDist(-260,150),melaju:nearestDist(-261,-30),hairpin:nearestDist(-222,-160),
  sbend:nearestDist(38,-108),industri:nearestDist(292,128),lurus:nearestDist(60,207)};

const gtr={group:new THREE.Group(),wheels:[],smoke:[]};
gtr.group.name='TES_GTR_R34_NC_ONLY'; scene.add(gtr.group);
const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
window.ready=(async()=>{
  const city=await loader.loadAsync('assets/kota-veyron-optimized.glb');
  scene.add(city.scene);
  const root=(await loader.loadAsync('assets/gtr-r34.glb')).scene;
  root.updateWorldMatrix(true,true);
  const box=new THREE.Box3().setFromObject(root);
  const size=box.getSize(new THREE.Vector3()),ctr=box.getCenter(new THREE.Vector3());
  const scale=4.60/Math.max(size.x,size.z);
  const inner=new THREE.Group(); inner.add(root);
  root.position.set(-ctr.x,-box.min.y,-ctr.z);
  inner.scale.setScalar(scale);
  inner.rotation.y=size.z>=size.x?Math.PI/2:0;
  gtr.group.add(inner);
  root.traverse(o=>{ if(/^3DWheel[ _]/.test(o.name)) gtr.wheels.push({o,q0:o.quaternion.clone(),front:/Front/.test(o.name)}); });
  for(const s of [-0.62,0.62]){
    const sp=new THREE.SpotLight(0xcfe4ff,260,55,0.42,0.55,1.6);
    sp.position.set(2.25,0.62,s); sp.target.position.set(24,0,s*1.7);
    gtr.group.add(sp,sp.target);
  }
  const under=new THREE.PointLight(0x3a7bff,14,7,1.8); under.position.set(0,0.25,0); gtr.group.add(under);
  // asap ban
  const c=document.createElement('canvas'); c.width=c.height=128;
  const g=c.getContext('2d'); const gr=g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0,'rgba(235,238,245,0.85)'); gr.addColorStop(0.55,'rgba(200,205,220,0.38)');
  gr.addColorStop(1,'rgba(200,205,220,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128);
  const tex=new THREE.CanvasTexture(c);
  for(let i=0;i<26;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial(
    {map:tex,transparent:true,opacity:0,depthWrite:false})); scene.add(s); gtr.smoke.push(s); }

  // ===== NPC: mobil + orang biar rame (kota asli tidak diubah) =====
  let seed=1234567; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const npcCars=[], npcPeople=[];
  const carTpl=(await loader.loadAsync('assets/npc-car.glb')).scene;
  const pplTpl=(await loader.loadAsync('assets/npc-people.glb')).scene;
  const paintColors=[0xc0c4cc,0x22335e,0x7a1622,0x14532d,0xd97706,0x111827,0xe5e7eb,0x5b21b6,0x0e7490,0x9f1239];
  function makeNpcCar(color,moving){
    const g=new THREE.Group(); const body=carTpl.clone(true);
    body.traverse(o=>{ if(o.isMesh && o.material && o.material.name==='material'){
      o.material=o.material.clone(); o.material.color=new THREE.Color(color);
      o.material.metalness=0.55; o.material.roughness=0.38; }});
    g.add(body);
    const hl=new THREE.MeshBasicMaterial({color:0xfff3c4});
    const tl=new THREE.MeshBasicMaterial({color:0xff2233});
    for(const zz of [-0.62,0.62]){
      const h=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.13,0.42),hl);
      h.position.set(2.38,0.55,zz); g.add(h);
      const t=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.11,0.46),tl);
      t.position.set(-2.38,0.62,zz); g.add(t);
    }
    if(moving){ // genangan cahaya lampu di aspal (tanpa point light, hemat performa)
      const pool=new THREE.Mesh(new THREE.PlaneGeometry(9,3.4),
        new THREE.MeshBasicMaterial({color:0xffedb8,transparent:true,opacity:0.16,
          blending:THREE.AdditiveBlending,depthWrite:false}));
      pool.rotation.x=-Math.PI/2; pool.position.set(6.2,0.04,0); g.add(pool);
    }
    scene.add(g); return g;
  }
  const inDriftZone=d=>{ const dd=((d%LOOP_LEN)+LOOP_LEN)%LOOP_LEN;
    return [[D.hairpin-70,D.hairpin+90],[D.sbend-70,D.sbend+90],
            [D.industri-90,D.industri+70],[D.start-45,D.start+45]]
      .some(([a,b])=>dd>=((a%LOOP_LEN)+LOOP_LEN)%LOOP_LEN && dd<=((b%LOOP_LEN)+LOOP_LEN)%LOOP_LEN
        || (a<0 && dd>=a+LOOP_LEN)); };
  // mobil parkir tepi jalan (di luar zona drift, tidak menghalangi rute)
  let parked=0;
  for(let d=30; d<LOOP_LEN-20 && parked<26; d+=34+rnd()*30){
    if(inDriftZone(d)) continue;
    const side=parked%2?1:-1, {p,t,n}=frameAt(d/LOOP_LEN);
    const g=makeNpcCar(paintColors[parked%paintColors.length],false);
    g.position.copy(p).addScaledVector(n,side*4.95) // clearance: tepi GTR maks 3,57m, tepi mobil parkir 4,0m; g.position.y=0.02;
    const dir=side>0?t:t.clone().multiplyScalar(-1);
    g.rotation.y=Math.atan2(-dir.z,dir.x);
    npcCars.push({g,moving:false}); parked++;
  }
  // lalu lintas lawan arah pelan (lajur seberang, GTR di lajur +2,6)
  const traffic=[];
  for(let i=0;i<10;i++){
    const g=makeNpcCar(paintColors[(i*3+1)%paintColors.length],true);
    traffic.push({g,base:(i/10)*LOOP_LEN+rnd()*80,speed:7.5+rnd()*4});
    npcCars.push({g,moving:true});
  }
  // orang NPC: pejalan trotoar + penonton titik ramai
  const pplMeshes=[]; pplTpl.traverse(o=>{if(o.isMesh)pplMeshes.push(o);});
  function makePerson(dist,side,off,faceRoad,walk){
    const tpl=pplMeshes[Math.floor(rnd()*pplMeshes.length)];
    const m=tpl.clone(); m.scale.setScalar(0.92+rnd()*0.14);
    scene.add(m);
    npcPeople.push({m,dist,side,off,faceRoad,walk,phase:rnd()*6.28});
  }
  for(let d=15; d<LOOP_LEN; d+=10+rnd()*15){
    const side=rnd()>0.5?1:-1;
    makePerson(d,side,7.8+rnd()*1.3,rnd()>0.45,rnd()>0.55?(rnd()>0.5?1:-1)*(0.7+rnd()*0.7):0);
  }
  for(const c of [D.start,D.hairpin,D.sbend,D.industri,D.lurus]){
    for(let i=0;i<12;i++){
      const side=i%2?1:-1;
      makePerson(c+(rnd()-0.5)*46,side,8.0+rnd()*2.4,true,0);
    }
  }
  window.__npc={cars:npcCars,people:npcPeople,traffic};
  window.__npcUpdate=(time,camPos)=>{
    for(const c of traffic){
      const d=((c.base-c.speed*time)%LOOP_LEN+LOOP_LEN)%LOOP_LEN;
      const {p,t,n}=frameAt(d/LOOP_LEN);
      c.g.position.copy(p).addScaledVector(n,-2.7); c.g.position.y=0.02;
      const dir=t.clone().multiplyScalar(-1);
      c.g.rotation.y=Math.atan2(-dir.z,dir.x);
    }
    for(const pr of npcPeople){
      const d=pr.dist+pr.walk*time;
      const {p,t,n}=frameAt(((d/LOOP_LEN)%1+1)%1);
      pr.m.position.copy(p).addScaledVector(n,pr.side*pr.off);
      pr.m.position.y=pr.walk?Math.abs(Math.sin(time*5.2+pr.phase))*0.045:0;
      const dir=pr.faceRoad?n.clone().multiplyScalar(-pr.side)
        :t.clone().multiplyScalar(pr.walk<0?-1:1);
      pr.m.rotation.y=Math.atan2(dir.x,dir.z);
    }
    if(camPos){ // culling jarak: hemat render laptop
      for(const c of npcCars) c.g.visible=c.g.position.distanceTo(camPos)<300;
      for(const pr of npcPeople) pr.m.visible=pr.m.position.distanceTo(camPos)<240;
    }
  };
  window.__npcUpdate(0,null);

  return {loopLen:Math.round(LOOP_LEN),wheels:gtr.wheels.map(w=>w.o.name),scale,
    npcCars:npcCars.length,npcParked:parked,npcTraffic:traffic.length,npcPeople:npcPeople.length};
})();
window.ready.then(()=>{window.__ready=true;}).catch(e=>{window.__ready='error '+e.message;});
// ===== VEHICLE TEST: profil kinematik terukur (BUKAN simulasi fisika) =====
// Speed profile dari kelengkungan rute existing: v <= sqrt(mu*g*R), mu=1,15,
// akselerasi <=7 m/s2, pengereman <=8,5 m/s2 (forward/backward pass), lalu
// diskala waktu agar berkendara 3,5-47,5 dtk. Drift = slip angle kinematik
// saat lateral demand tinggi di zona hairpin/S-bend/industri; asap & skid
// hanya bila slip > 6 derajat. Rute/layout kota tidak diubah.
const DRIVE_T0=2.5, DRIVE_T1=48.5, END_REL=1197;
function radiusAt(d){
  const t1=frameAt(((d-12)/LOOP_LEN%1+1)%1).t, t2=frameAt(((d+12)/LOOP_LEN%1+1)%1).t;
  const cross=t1.x*t2.z-t1.z*t2.x, dot=t1.x*t2.x+t1.z*t2.z;
  const ang=Math.atan2(cross,dot); // bertanda: arah belok
  return {R:Math.min(4000,24/Math.max(Math.abs(ang),1e-5)), turn:Math.sign(ang)||1};
}
const PROF=(()=>{ 
  const ds=2, N=Math.floor(END_REL/ds)+1, rows=[];
  for(let i=0;i<N;i++){ const d=D.start+i*ds, {R,turn}=radiusAt(d);
    rows.push({d,R,turn,v:Math.min(32,Math.sqrt(1.15*9.81*Math.max(R,14)))}); }
  // haluskan target kecepatan (kelengkungan rute berisik -> tanpa ini
  // akselerasi/pengereman bergerigi tidak realistis, temuan QC pass 1)
  for(let pass=0;pass<6;pass++){ const src=rows.map(r=>r.v);
    for(let i=0;i<N;i++){ let sum=0,cnt=0;
      for(let k=-12;k<=12;k++){ const j=i+k; if(j<0||j>=N) continue;
        const w=1-Math.abs(k)/13; sum+=src[j]*w; cnt+=w; }
      rows[i].v=sum/cnt; } }
  // cap tikungan tetap ditegakkan setelah smoothing (QC pass 2: kecepatan
  // tikungan sempat 97-109 km/jam, terlalu tinggi untuk hairpin/S-bend)
  for(let i=0;i<N;i++){ let rSum=0,cnt=0;
    for(let k=-4;k<=4;k++){ const j=i+k; if(j<0||j>=N) continue; rSum+=rows[j].R; cnt++; }
    let cap=Math.min(32,Math.sqrt(1.15*9.81*Math.max(rSum/cnt,14))+2.5);
    const rel=rows[i].d-D.start; // cap zona drift teknis (QC pass 3)
    if(rel>300&&rel<430) cap=Math.min(cap,16);
    if(rel>590&&rel<720) cap=Math.min(cap,15);
    if(rel>1080&&rel<1197) cap=Math.min(cap,17.5);
    rows[i].v=Math.min(rows[i].v,cap); }
  rows[0].v=0; rows[N-1].v=0;
  for(let iter=0;iter<3;iter++){
    for(let i=N-2;i>=0;i--) rows[i].v=Math.min(rows[i].v,Math.sqrt(rows[i+1].v**2+2*6.0*ds));
    for(let i=1;i<N;i++) rows[i].v=Math.min(rows[i].v,Math.sqrt(rows[i-1].v**2+2*5.0*ds));
    const src=rows.map(r=>r.v); // haluskan lagi di antara pass limit
    for(let i=1;i<N-1;i++) rows[i].v=(src[i-1]+2*src[i]+src[i+1])/4;
    rows[0].v=0; rows[N-1].v=0;
  }
  let t=0; rows[0].t=0;
  for(let i=1;i<N;i++){ t+=2*ds/Math.max(rows[i].v+rows[i-1].v,0.1); rows[i].t=t; }
  const scale=(DRIVE_T1-DRIVE_T0)/t; // skala waktu -> kecepatan/akselerasi ikut diskala
  for(const r of rows){ r.t=DRIVE_T0+r.t*scale; r.v/=scale; }
  for(let i=0;i<N;i++){ const a=rows[Math.max(0,i-5)],b=rows[Math.min(N-1,i+5)];
    rows[i].acc=(b.v-a.v)/Math.max(b.t-a.t,0.01);
    rows[i].latAcc=rows[i].v*rows[i].v/Math.max(rows[i].R,14);
    // slip drift: hanya zona tikungan teknis + lateral demand > 6,5 m/s2
    const rel=rows[i].d-D.start;
    // slip bell per zona drift, tanda mengikuti arah belok setempat
    const bell=(a,b,peak)=>rel>a&&rel<b?Math.sin((rel-a)/(b-a)*Math.PI)*peak:0;
    const raw=Math.max(bell(305,425,27),bell(595,715,29),bell(1090,1197,23));
    rows[i].slipRaw=raw*rows[i].turn;
    rows[i].lane=THREE.MathUtils.clamp(2.35-rows[i].turn*Math.min(0.55,rows[i].latAcc*0.035),1.75,2.45);
  }
  // haluskan slip & lane (moving average) agar transisi drift tidak patah
  for(let pass=0;pass<3;pass++) for(let i=0;i<N;i++){
    const a=rows[Math.max(0,i-3)],b=rows[i],c=rows[Math.min(N-1,i+3)];
    b.slip=((a.slip??a.slipRaw)+2*b.slipRaw+(c.slip??c.slipRaw))/4;
    b.laneS=((a.laneS??a.lane)+2*b.lane+(c.laneS??c.lane))/4;
  }
  for(const r of rows){ r.slip=r.slip??r.slipRaw; r.lane=r.laneS??r.lane;
    r.steer=THREE.MathUtils.radToDeg(Math.atan(2.66/Math.max(r.R,14)))*r.turn
      + (Math.abs(r.slip)>6? -r.slip*0.55:0); // counter-steer saat drift
    r.steer=THREE.MathUtils.clamp(r.steer,-38,38);
    const gear=r.v<14?1:r.v<23?2:r.v<31?3:r.v<38?4:5;
    const lo=[0,0,14,23,31,38][gear], hi=[14,23,31,38,46,46][gear];
    r.gear=gear; r.rpm=Math.round(1800+ (r.v-lo)/Math.max(hi-lo,1)*4600
      + (r.acc>1?500:0) + Math.abs(r.slip)*18);
    r.throttle=THREE.MathUtils.clamp(0.18+r.acc/7,0,1);
    r.brake=r.acc<-1.2?THREE.MathUtils.clamp(-r.acc/8.5,0,1):0;
    r.smoke=Math.abs(r.slip)>6?THREE.MathUtils.clamp((Math.abs(r.slip)-6)/18,0,1):0;
  }
  return rows;
})();
function stateAt(time){
  if(time<=DRIVE_T0) return {...PROF[0],dist:D.start,v:0,acc:0,slip:0,smoke:0,
    rpm:time<1.2?0:time<2?1400:2600+Math.sin(time*7)*500,throttle:time<2?0:0.45,brake:0,gear:0,steer:0,lane:2.35,latAcc:0};
  if(time>=DRIVE_T1) return {...PROF[PROF.length-1],dist:D.start+END_REL,v:0,acc:0,slip:0,smoke:0,rpm:950,throttle:0,brake:0,gear:0,steer:0};
  let lo=0,hi=PROF.length-1;
  while(lo<hi){ const mid=(lo+hi)>>1; if(PROF[mid].t<time) lo=mid+1; else hi=mid; }
  const b=PROF[lo],a=PROF[Math.max(0,lo-1)],f=(time-a.t)/Math.max(b.t-a.t,1e-6);
  const L=(k)=>THREE.MathUtils.lerp(a[k],b[k],f);
  return {dist:L('d'),v:L('v'),acc:L('acc'),slip:L('slip'),smoke:L('smoke'),steer:L('steer'),
    lane:L('lane'),latAcc:L('latAcc'),rpm:Math.round(L('rpm')),throttle:L('throttle'),
    brake:L('brake'),gear:b.gear,R:L('R'),turn:b.turn};
}
window.__vehicle={profile:PROF,stateAt,
  summary:{drive:[DRIVE_T0,DRIVE_T1],endRel:END_REL,
    peakKmh:Math.round(Math.max(...PROF.map(r=>r.v))*3.6),
    maxSlipDeg:+Math.max(...PROF.map(r=>Math.abs(r.slip))).toFixed(1),
    maxBrake:+Math.min(...PROF.map(r=>r.acc)).toFixed(1),
    maxAccel:+Math.max(...PROF.map(r=>r.acc)).toFixed(1)}};
// skid marks: strip gelap di jalur roda belakang, muncul setelah mobil lewat
const skidGroups=[];
window.ready.then(()=>{
  const mat=()=>new THREE.MeshBasicMaterial({color:0x0a0a0c,transparent:true,opacity:0,depthWrite:false});
  for(let i=4;i<PROF.length-4;i+=3){ const r=PROF[i];
    if(Math.abs(r.slip)<=7) continue;
    const grp=new THREE.Group(), m=mat();
    for(const side of [-0.78,0.78]){
      const {p,t,n}=frameAt(((r.d/LOOP_LEN)%1+1)%1);
      const strip=new THREE.Mesh(new THREE.PlaneGeometry(6.5,0.26),m);
      strip.rotation.x=-Math.PI/2; strip.rotation.z=Math.atan2(t.z,t.x);
      strip.position.copy(p).addScaledVector(n,r.lane+side); strip.position.y=0.035;
      grp.add(strip);
    }
    grp.userData={t:r.t,mat:m}; scene.add(grp); skidGroups.push(grp);
  }
});
const _qx=new THREE.Quaternion(),_qy=new THREE.Quaternion(),
      _x=new THREE.Vector3(1,0,0),_y=new THREE.Vector3(0,1,0);
gtr.group.rotation.order='YXZ';
window.setCarState=(st)=>{
  const u=((st.dist/LOOP_LEN)%1+1)%1, {p,t,n}=frameAt(u);
  const pos=p.clone().addScaledVector(n,st.lane); pos.y=0.02;
  gtr.group.position.copy(pos);
  gtr.group.rotation.y=Math.atan2(-t.z,t.x)-THREE.MathUtils.degToRad(st.slip);
  gtr.group.rotation.x=THREE.MathUtils.clamp(-st.acc*0.0035,-0.03,0.045); // pitch
  gtr.group.rotation.z=THREE.MathUtils.clamp(st.latAcc*0.0045*(st.turn||1),-0.05,0.05); // roll
  _qx.setFromAxisAngle(_x,st.dist/0.33);
  for(const w of gtr.wheels){
    if(w.front){ _qy.setFromAxisAngle(_y,THREE.MathUtils.degToRad(-st.steer));
      w.o.quaternion.copy(_qy).multiply(_qx).multiply(w.q0); }
    else w.o.quaternion.copy(_qx).multiply(w.q0);
  }
  const back=t.clone().multiplyScalar(-1);
  gtr.smoke.forEach((s,i)=>{ const f=i/gtr.smoke.length, side=i%2?0.78:-0.78;
    s.position.copy(pos).addScaledVector(t,-1.7).addScaledVector(n,side)
      .addScaledVector(back,f*8).addScaledVector(n,Math.sin(i*2.7)*f*1.8);
    s.position.y=0.4+f*2.1;
    const sc=0.9+f*3.6; s.scale.set(sc,sc*0.7,1);
    s.material.opacity=st.smoke*(1-f)*0.48; }); // asap HANYA saat slip (smoke=0 bila grip)
  return {pos,t,n};
};
// ===== KAMERA: 6 mode, blend halus 1,4 dtk, anchor di koridor jalan (anti-clip) =====
// long = offset sepanjang rute dari mobil, lat = offset lateral (dibatasi koridor
// jalan/trotoar), h = tinggi, fov. Side/drift lat maks 8,2 (trotoar, sebelum fasad).
const CAMS={
  close:{long:5.2,lat:4.6,h:1.35,fov:42,look:0.4},
  chase:{long:-8,lat:1.8,h:2.6,fov:50,look:5},
  rear:{long:-10,lat:-1.0,h:1.7,fov:48,look:6},
  front:{long:9.5,lat:-2.0,h:1.6,fov:50,look:-1},
  side:{long:1.5,lat:8.2,h:2.4,fov:48,look:0},
  drift:{long:-6.5,lat:-5.2,h:2.2,fov:54,look:2.5},
};
const CAM_TL=[[0,'close'],[2.5,'chase'],[9,'front'],[12.8,'drift'],[18,'side'],
  [24.5,'drift'],[30,'rear'],[36,'chase'],[41.5,'side'],[43.8,'drift'],[48.5,'close']];
function camPose(name,st,time){
  const c={...CAMS[name]};
  if(name==='close'){ const a=0.7+time*0.16; // orbit pelan detail saat diam/ending
    c.long=Math.cos(a)*7.4; c.lat=Math.sin(a)*6.0; }
  if(name==='drift') c.lat=(st.slip>=0?-1:1)*5.2; // dari sisi luar drift
  const d=st.dist+c.long, {p,t,n}=frameAt(((d/LOOP_LEN)%1+1)%1);
  const pos=p.clone().addScaledVector(n,THREE.MathUtils.clamp(c.lat,-8.2,8.2));
  pos.y=c.h;
  const look=p.clone().addScaledVector(n,st.lane).addScaledVector(t,c.look-c.long);
  look.y=0.75;
  return {pos,look,fov:c.fov};
}
function cameraAt(time,st){
  let i=0; while(i<CAM_TL.length-1 && CAM_TL[i+1][0]<=time) i++;
  const cur=CAM_TL[i], nxt=CAM_TL[i+1];
  let pose=camPose(cur[1],st,time), mode=cur[1];
  if(nxt && time>nxt[0]-0.9){ const f=THREE.MathUtils.smoothstep(time,nxt[0]-0.9,nxt[0]);
    const b=camPose(nxt[1],st,time);
    pose={pos:pose.pos.lerp(b.pos,f),look:pose.look.lerp(b.look,f),
          fov:THREE.MathUtils.lerp(pose.fov,b.fov,f)};
    mode=cur[1]+'->'+nxt[1];
  }
  // shake sangat halus sebanding kecepatan (tidak berlebihan)
  const sh=Math.min(st.v/38,1)*0.035;
  pose.pos.y+=Math.sin(time*23)*sh; pose.pos.x+=Math.sin(time*17.3)*sh*0.6;
  return {...pose,mode};
}
window.gtrFrame=(time,w=1280,h=720)=>{
  const st=stateAt(time);
  window.setCarState(st);
  for(const g of skidGroups) g.userData.mat.opacity=time>=g.userData.t?0.3:0;
  const cam=cameraAt(time,st);
  renderer.setSize(w,h); camera.aspect=w/h; camera.fov=cam.fov;
  camera.position.copy(cam.pos); camera.lookAt(cam.look); camera.updateProjectionMatrix();
  if(window.__npcUpdate) window.__npcUpdate(time,cam.pos);
  renderer.render(scene,camera);
  return {time,cam:cam.mode,dist:Math.round(st.dist),kmh:Math.round(st.v*3.6),
    slip:+st.slip.toFixed(1),steer:+st.steer.toFixed(1),smoke:+st.smoke.toFixed(2),
    rpm:st.rpm,gear:st.gear,throttle:+st.throttle.toFixed(2),brake:+st.brake.toFixed(2),
    camDist:+cam.pos.distanceTo(gtr.group.position).toFixed(1)};
};
// still per mode kamera untuk QC (waktu representatif tiap mode)
window.__camShots=[['close',1.4],['chase',6],['front',10.8],['drift-hairpin',15.2],
  ['side',21],['drift-sbend',27.4],['rear',33],['chase-lurus',39],['drift-industri',46],['close-ending',49.2]];
