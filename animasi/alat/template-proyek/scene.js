// Template proyek three.js kosong. Salin folder ini jadi animasi/<nama-proyek>/.
// Alat bersama: ../alat/vendor/ | Model bersama: ../model/<nama>.glb
// Kontrak render: window.__ready = true bila siap; window.renderFrame(detik)
// harus deterministik (murni fungsi waktu, tanpa Math.random tanpa seed).
import * as THREE from 'three';
// import { GLTFLoader } from '../alat/vendor/GLTFLoader.js';

const W = 1280, H = 720;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(W, H);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1026);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
camera.position.set(0, 2, 8);
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x332211, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(4, 6, 4); scene.add(sun);
const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6),
  new THREE.MeshStandardMaterial({ color: 0xff8c42 }));
scene.add(box);
// Contoh model bersama (aktifkan bila perlu):
// new GLTFLoader().load('../model/corvette.glb', g => { scene.add(g.scene); window.__ready = true; });

window.renderFrame = function (t) {
  box.rotation.y = t * 0.8;
  box.position.y = Math.sin(t * 2) * 0.25;
  renderer.render(scene, camera);
};
window.renderFrame(0);
window.__ready = true;
