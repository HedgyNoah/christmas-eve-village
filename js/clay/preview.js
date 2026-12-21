import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HOUSE_BUILDERS } from './houses.js';
import { PROP_BUILDERS } from './props.js';
import { CHARACTERS } from './characters.js';

const canvas = document.getElementById('c');
const size = Number(new URLSearchParams(location.search).get('size')) || Math.min(window.innerWidth, window.innerHeight);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(new URLSearchParams(location.search).has('size') ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(size, size);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 230, 40, 256, 256, 380);
  gr.addColorStop(0, '#34437f');
  gr.addColorStop(1, '#1b2450');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Soft studio environment for clay reflections.
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x3a4880, side: THREE.BackSide })));
const panel = (color, pos, s) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.position.set(...pos);
  m.lookAt(0, 0, 0);
  envScene.add(m);
};
panel(0xfff1dc, [-20, 25, 30], 30);
panel(0x9fb4ff, [30, 10, 10], 20);
panel(0xffd6a0, [0, -30, 10], 25);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
scene.environmentIntensity = 0.55;

scene.add(new THREE.HemisphereLight(0xcdd8ff, 0x3a2f4a, 0.8));
const key = new THREE.DirectionalLight(0xffe8cc, 2.4);
key.position.set(-14, 26, 34);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 120 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.target.position.set(0, 15, 0);
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xa9c2ff, 1.2);
rim.position.set(12, 30, -30);
scene.add(rim);

const camera = new THREE.PerspectiveCamera(18, 1, 1, 400);
camera.position.set(0, 18, 95);
camera.lookAt(0, 15, 0);

function place(obj, cx, baseY, slotW, slotH, rotY = 0) {
  obj.rotation.y = rotY;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const sz = box.getSize(new THREE.Vector3());
  const s = Math.min(slotW / sz.x, slotH / sz.y);
  obj.scale.multiplyScalar(s);
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  obj.position.x += cx - (b2.min.x + b2.max.x) / 2;
  obj.position.y += baseY - b2.min.y;
  scene.add(obj);
  // contact shadow
  const sh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({ color: 0x0b1030, transparent: true, opacity: 0.35, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(sz.x * s * 0.52, sz.z * s * 0.5, 1);
  sh.position.set(cx, baseY + 0.01, obj.position.z);
  scene.add(sh);
}

const houses = ['apt20', 'coffeehouse', 'apt19', 'museum', 'music'];
houses.forEach((k, i) => place(HOUSE_BUILDERS[k](), -12 + i * 6, 20.6, 5.4, 8.2, -0.12));

place(PROP_BUILDERS.tree(), -11, 11.2, 4.8, 7.4, 0);
place(PROP_BUILDERS.gift(), -4.2, 11.2, 5.0, 3.8, 0.35);
place(PROP_BUILDERS.lamp(), 1.4, 11.2, 2.4, 7.4, 0);
place(PROP_BUILDERS.couch(), 9.0, 11.2, 8.6, 3.9, -0.12);

['rachel', 'ross', 'monica', 'chandler', 'phoebe', 'joey'].forEach((k, i) => {
  place(CHARACTERS[k](), -12.5 + i * 5, 1.4, 4.2, 7.6, 0);
});

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(size, size), 0.35, 0.5, 0.88));
composer.addPass(new OutputPass());
composer.render();
window.__PREVIEW_READY__ = true;
renderer.setAnimationLoop(() => composer.render());
