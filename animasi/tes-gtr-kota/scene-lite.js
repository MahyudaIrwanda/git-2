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
  root.traverse(o=>{ if(/^3DWheel[ _]/.test(o.name)) gtr.wheels.push({o,q0:o.quaternion.clone()}); });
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
    g.position.copy(p).addScaledVector(n,side*4.65); g.position.y=0.02;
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
    makePerson(d,side,7.6+rnd()*1.3,rnd()>0.45,rnd()>0.55?(rnd()>0.5?1:-1)*(0.7+rnd()*0.7):0);
  }
  for(const c of [D.start,D.hairpin,D.sbend,D.industri,D.lurus]){
    for(let i=0;i<12;i++){
      const side=i%2?1:-1;
      makePerson(c+(rnd()-0.5)*46,side,7.8+rnd()*2.4,true,0);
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
const _qx=new THREE.Quaternion(),_x=new THREE.Vector3(1,0,0);
window.setCar=(dist,driftDeg=0,smokeAmt=0,lane=2.6)=>{
  const u=((dist/LOOP_LEN)%1+1)%1, {p,t,n}=frameAt(u);
  const pos=p.clone().addScaledVector(n,lane); pos.y=0.02;
  gtr.group.position.copy(pos);
  gtr.group.rotation.set(0,Math.atan2(-t.z,t.x)+THREE.MathUtils.degToRad(driftDeg),0);
  _qx.setFromAxisAngle(_x,dist/0.33); // roda: sudut = jarak / radius
  for(const w of gtr.wheels) w.o.quaternion.copy(_qx).multiply(w.q0);
  const back=t.clone().multiplyScalar(-1);
  gtr.smoke.forEach((s,i)=>{ const f=i/gtr.smoke.length, side=i%2?0.75:-0.75;
    s.position.copy(pos).addScaledVector(t,-1.55).addScaledVector(n,side)
      .addScaledVector(back,f*7.5).addScaledVector(n,Math.sin(i*2.7)*f*1.6);
    s.position.y=0.45+f*1.9;
    const sc=1.0+f*3.2; s.scale.set(sc,sc*0.72,1);
    s.material.opacity=smokeAmt*(1-f)*0.55; });
  return {pos:pos.toArray(),tangent:t.toArray(),normal:n.toArray()};
};
// timeline 50 dtk = 5 potongan suara Mahyuda
const TL=[[0,8,()=>D.start,()=>D.start,0,0,0],[8,18,()=>D.start,()=>D.melaju-60,0,3,0.7],
 [18,25,()=>D.melaju-60,()=>D.hairpin-35,3,0,0.15],
 [25,40,()=>D.hairpin-35,()=>D.industri-40,0,-30,0.9],
 [40,50,()=>D.industri-40,()=>D.start+LOOP_LEN,0,0,0.1]];
window.gtrFrame=(time,w=1280,h=720)=>{
  const seg=TL.find(s=>time>=s[0]&&time<s[1])||TL[TL.length-1];
  const f=THREE.MathUtils.clamp((time-seg[0])/(seg[1]-seg[0]),0,1);
  const ease=f*f*(3-2*f);
  const dist=THREE.MathUtils.lerp(seg[2](),seg[3](),ease);
  const drift=seg[0]===25?THREE.MathUtils.lerp(seg[4],seg[5],Math.sin(f*Math.PI))
                         :THREE.MathUtils.lerp(seg[4],seg[5],f);
  const st=window.setCar(dist,drift,seg[6]*(seg[0]===25?Math.sin(f*Math.PI):1));
  const t=new THREE.Vector3(...st.tangent),n=new THREE.Vector3(...st.normal),
        car=new THREE.Vector3(...st.pos);
  const cp=car.clone().addScaledVector(t,seg[0]===0?13:-11)
              .addScaledVector(n,(seg[0]%2?1:-1)*11); cp.y=3.4;
  renderer.setSize(w,h); camera.aspect=w/h; camera.fov=50;
  camera.position.copy(cp); camera.lookAt(car.x,0.8,car.z); camera.updateProjectionMatrix();
  if(window.__npcUpdate) window.__npcUpdate(time,cp);
  renderer.render(scene,camera);
  return {time,dist:Math.round(dist),drift:+drift.toFixed(1)};
};
