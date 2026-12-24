import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WORLD_CONFIG, HOUSES_AND_VILLAGERS, GIFTS } from './config.js';
import { PHASES, nextGift } from './state.js';
import { createBackdrop } from './backdrop.js';
import { HOUSE_BUILDERS, bow } from './clay/houses.js';
import { buildTree, buildLamp, buildCouch, buildPine, buildArch } from './clay/props.js';
import { CHARACTERS } from './clay/characters.js';
import { bakeStatic, instanceBaked } from './clay/bake.js';
import { setDetail } from './clay/kit.js';
import { poseVillager, VILLAGER_STYLE } from './villager-pose.js';

const TREE_SCALE = 1.65;
const HOUSE_SCALE = 1.12;
const VILLAGER_SCALE = 0.9;
const VILLAGER_HEIGHT = 2.22;
const WAVE_SECONDS = 2.6;
const SIP_SECONDS = 2.6;
const ROSS_FALL_SECONDS = 3.6;
const HOUSE_MODEL = {
  'yellow-frame': 'apt20',
  'central-perk': 'coffeehouse',
  apt19: 'apt19',
  guitar: 'music',
  study: 'museum',
};

// Outer radius of the clay tree's tiers at local height y (matches buildTree).
const TREE_TIERS = [
  { y: 0.55, R: 1.75, h: 1.5 },
  { y: 1.45, R: 1.45, h: 1.35 },
  { y: 2.25, R: 1.15, h: 1.2 },
  { y: 2.95, R: 0.85, h: 1.05 },
  { y: 3.55, R: 0.55, h: 0.95 },
];
// Keep village square & cottage yards flat; gentle snow hills outside the perimeter.
function groundHeight(x, z) {
  const dist = Math.hypot(x, z);
  if (dist <= 22) return 0;
  const edge = Math.min((dist - 22) / 26, 1);
  return (Math.sin(x * 0.12) * Math.cos(z * 0.11) * 1.6 + Math.sin(dist * 0.14) * 1.1 + 1.4) * edge * edge;
}

function treeRadiusAt(y) {
  let r = 0;
  for (const { y: ty, R, h } of TREE_TIERS) {
    const t = (y - ty) / h;
    if (t >= 0 && t <= 1) r = Math.max(r, R * (1 - t) * (1 + 0.12 * Math.sin(t * Math.PI)));
  }
  return r;
}

export function createVillageWorld({ canvas, store, audio }) {
  const isCompactDevice =
    window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

  // High-resolution WebGL renderer with soft shadows
  // Phones: fewer pixels, fewer polygons, smaller shadow map, fewer point lights.
  const maxDpr = isCompactDevice ? 1.5 : 2;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
  setDetail(isCompactDevice ? 0.55 : 1);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Scene & Atmosphere
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x091224);
  scene.fog = new THREE.FogExp2(0x101c34, 0.0095);

  // Camera (added to scene so first-person props like the bat render cleanly)
  const camera = new THREE.PerspectiveCamera(
    isCompactDevice ? 66 : 58,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  );
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Post-processing at full HiDPI pixelRatio for crisp edges & warm glow
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio),
    0.32,
    0.58,
    0.78
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0x9bc0f0, 0x3b2f3b, 0.78);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0xd9e9ff, 0.92);
  moonLight.position.set(-16, 30, -38);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.setScalar(isCompactDevice ? 1024 : 2048);
  moonLight.shadow.camera.near = 6;
  moonLight.shadow.camera.far = 96;
  moonLight.shadow.camera.left = -30;
  moonLight.shadow.camera.right = 30;
  moonLight.shadow.camera.top = 30;
  moonLight.shadow.camera.bottom = -30;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);

  const treeWarmLight = new THREE.PointLight(0xffc978, 3.2, 32, 1.4);
  treeWarmLight.position.set(0, 4.4, 0);
  scene.add(treeWarmLight);

  const plazaFillLight = new THREE.PointLight(0xffb45c, 1.4, 24, 1.55);
  plazaFillLight.position.set(0, 1.9, 6.5);
  scene.add(plazaFillLight);

  // Procedural high-res textures (moon surface, halo glow, cobblestone, snow grain)
  function createMoonTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(220, 200, 30, 256, 256, 260);
    grad.addColorStop(0, '#fffdf4');
    grad.addColorStop(0.55, '#f2ebd7');
    grad.addColorStop(1, '#cfc6b0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    // Lunar maria (soft dark seas)
    const maria = [
      { x: 180, y: 170, r: 78, a: 0.16 },
      { x: 295, y: 215, r: 92, a: 0.14 },
      { x: 225, y: 310, r: 68, a: 0.12 },
      { x: 350, y: 150, r: 52, a: 0.13 },
      { x: 145, y: 275, r: 55, a: 0.11 },
    ];
    for (const m of maria) {
      const mg = g.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r);
      mg.addColorStop(0, `rgba(110, 118, 138, ${m.a})`);
      mg.addColorStop(1, 'rgba(110, 118, 138, 0)');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      g.fill();
    }

    // Fine craters with rim highlights
    for (let i = 0; i < 65; i++) {
      const cx = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 480 + 16;
      const cy = (Math.cos(i * 78.233) * 0.5 + 0.5) * 480 + 16;
      const cr = 4 + (i % 7) * 2.8;
      g.fillStyle = 'rgba(128, 126, 132, 0.14)';
      g.beginPath();
      g.arc(cx, cy, cr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255, 253, 245, 0.24)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(cx - 1, cy - 1, cr, Math.PI * 0.9, Math.PI * 1.9);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGlowTexture(innerHex, midHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.35, midHex);
    grad.addColorStop(1, 'rgba(180, 210, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCobblestoneTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#bcc4d4';
    g.fillRect(0, 0, 512, 512);
    const rows = 12;
    const cols = 8;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const shade = 104 + ((r * 17 + col * 31) % 28);
        g.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 8})`;
        const x = col * cw + offset + 3;
        const y = r * rh + 3;
        g.beginPath();
        g.roundRect(x, y, cw - 6, rh - 6, 8);
        g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createSnowTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#ebf2fb';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(205,220,242,0.45)';
      g.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 18);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cobbleTex = createCobblestoneTexture();
  const snowTex = createSnowTexture();

  // Shared materials
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    map: snowTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c28,
    roughness: 0.85,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x222832,
    roughness: 0.55,
    metalness: 0.65,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffc15e,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffb347,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });

  // Collections for animation & interaction
  const interactiveMeshes = [];
  const giftEntries = new Map();
  const villagerLoader = new GLTFLoader();
  const villagerEntries = new Map();
  const colliders = [
    { x: 0, z: 0, r: WORLD_CONFIG.treeCollisionRadius },
  ];
  const twinkleLights = [];
  let twinkleMesh = null;
  const twinkleColor = new THREE.Color();
  const chimneySmokes = [];
  const sparkleBursts = [];

  // ---------------------------------------------------------------------------
  // Sky Dome, Stars, and Moon
  // ---------------------------------------------------------------------------
  function buildSky() {
    const skyGeo = new THREE.SphereGeometry(120, 32, 20);
    const pos = skyGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const topCol = new THREE.Color(0x060d1f);
    const midCol = new THREE.Color(0x102040);
    const horizonCol = new THREE.Color(0x1e3154);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = THREE.MathUtils.clamp((pos.getY(i) + 20) / 140, 0, 1);
      if (y < 0.35) {
        tmp.lerpColors(horizonCol, midCol, y / 0.35);
      } else {
        tmp.lerpColors(midCol, topCol, (y - 0.35) / 0.65);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Stars
    const starCount = isCompactDevice ? 320 : 560;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 98 + Math.random() * 14;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf4f7ff,
      size: 0.72,
      transparent: true,
      opacity: 0.88,
      fog: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Luminous full winter moon with craters & layered atmospheric corona halo
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-16, 28, -64);

    const moonTex = createMoonTexture();
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(6.4, 48, 48),
      new THREE.MeshBasicMaterial({
        map: moonTex,
        color: 0xfff8e6,
        fog: false,
      })
    );
    moonMesh.rotation.y = 0.55;
    moonGroup.add(moonMesh);

    const innerHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255, 246, 214, 0.72)', 'rgba(210, 228, 255, 0.24)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    );
    innerHalo.scale.set(24, 24, 1);
    moonGroup.add(innerHalo);

    const outerHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(190, 218, 255, 0.28)', 'rgba(130, 175, 245, 0.1)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    );
    outerHalo.scale.set(46, 46, 1);
    moonGroup.add(outerHalo);

    scene.add(moonGroup);
  }

  // ---------------------------------------------------------------------------
  // Ground, Cobblestone Plaza, Footpaths, Lamp Posts, Entrance Archway
  // ---------------------------------------------------------------------------
  let walkableGroundMesh = null;

  function buildTerrainAndPaths() {
    const groundGeo = new THREE.PlaneGeometry(160, 160, 64, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeight(x, z));
    }
    groundGeo.computeVertexNormals();
    walkableGroundMesh = new THREE.Mesh(groundGeo, snowMat);
    walkableGroundMesh.receiveShadow = true;
    walkableGroundMesh.userData = { interactType: 'ground' };
    scene.add(walkableGroundMesh);

    // Circular village square plaza with cobblestone texture
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(WORLD_CONFIG.plazaRadius, WORLD_CONFIG.plazaRadius + 0.35, 0.08, 64),
      new THREE.MeshStandardMaterial({
        map: cobbleTex,
        color: 0xd0d4de,
        roughness: 0.85,
      })
    );
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Inner stone trim ring
    const plazaRing = new THREE.Mesh(
      new THREE.TorusGeometry(WORLD_CONFIG.plazaRadius, 0.16, 10, 56),
      new THREE.MeshStandardMaterial({ color: 0x9aa4b5, roughness: 0.9 })
    );
    plazaRing.rotation.x = Math.PI / 2;
    plazaRing.position.y = 0.05;
    scene.add(plazaRing);

    // Radial cobblestone footpaths to each house + entrance path
    const pathMat = new THREE.MeshStandardMaterial({
      color: 0x7b7480,
      roughness: 0.9,
    });

    const pathTargets = [
      ...HOUSES_AND_VILLAGERS.map((h) => ({ x: h.position.x * 0.78, z: h.position.z * 0.78 })),
      { x: 0, z: 18.8 },
    ];

    for (const target of pathTargets) {
      const length = Math.hypot(target.x, target.z) - WORLD_CONFIG.plazaRadius + 1.2;
      if (length <= 0) continue;
      const angle = Math.atan2(target.x, target.z);
      const midDist = WORLD_CONFIG.plazaRadius - 0.5 + length / 2;

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.06, length),
        pathMat
      );
      strip.position.set(Math.sin(angle) * midDist, 0.015, Math.cos(angle) * midDist);
      strip.rotation.y = angle;
      scene.add(strip);
    }

    // Lamp posts around the plaza
    const lampCount = 6;
    for (let i = 0; i < lampCount; i++) {
      const angle = (i / lampCount) * Math.PI * 2 + 0.52;
      const r = WORLD_CONFIG.plazaRadius + 0.35;
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      addLampPost(x, z, i % 2 === 0);
    }

    // Entrance wooden archway with snow & fairy lights framing the Christmas tree
    buildEntranceArchway(0, 12.6);
  }

  function addLampPost(x, z, withPointLight = false) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const lamp = buildLamp();
    lamp.scale.setScalar(0.92);
    lamp.traverse((o) => { if (o.isLight) o.visible = false; });
    bakeStatic(lamp);
    group.add(lamp);

    if (withPointLight && !isCompactDevice) {
      const light = new THREE.PointLight(0xffbf66, 1.25, 11.5, 1.7);
      light.position.y = 3.55;
      group.add(light);
    }

    colliders.push({ x, z, r: 0.45 });
    scene.add(group);
  }

  function buildEntranceArchway(x, z) {
    const arch = bakeStatic(buildArch());
    arch.position.set(x, 0, z);
    for (const px of [-2.9, 2.9]) colliders.push({ x: x + px, z, r: 0.45 });
    scene.add(arch);
  }

  // ---------------------------------------------------------------------------
  // Central Giant Christmas Tree
  // ---------------------------------------------------------------------------
  let starTopperMesh = null;

  function buildChristmasTree() {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(0, 0, 0);

    // Crimson & gold circular tree skirt
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.75, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0x8f1d28, roughness: 0.82 })
    );
    skirt.position.y = 0.08;
    treeGroup.add(skirt);

    const skirtTrim = new THREE.Mesh(
      new THREE.TorusGeometry(2.68, 0.09, 10, 40),
      new THREE.MeshStandardMaterial({ color: 0xe8bc52, roughness: 0.45, metalness: 0.45 })
    );
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.y = 0.12;
    treeGroup.add(skirtTrim);

    const clayTree = buildTree();
    clayTree.scale.setScalar(TREE_SCALE);
    bakeStatic(clayTree);
    treeGroup.add(clayTree);

    // Spiraling warm fairy lights (one instanced mesh; colors pulse per bulb)
    const bulbPalette = [0xffd875, 0xffbe55, 0xfff0b8, 0xff8a65].map((c) => new THREE.Color(c));
    const bulbCount = 92;
    const bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      bulbCount
    );
    const m = new THREE.Matrix4();
    for (let i = 0; i < bulbCount; i++) {
      const t = i / (bulbCount - 1);
      const localY = 0.6 + t * 3.95;
      const radius = (treeRadiusAt(localY) + 0.07) * TREE_SCALE;
      const angle = t * Math.PI * 12.5;
      bulbs.setMatrixAt(i, m.makeTranslation(Math.cos(angle) * radius, localY * TREE_SCALE, Math.sin(angle) * radius));
      bulbs.setColorAt(i, bulbPalette[i % bulbPalette.length]);
      twinkleLights.push({
        index: i,
        base: bulbPalette[i % bulbPalette.length],
        phase: Math.random() * Math.PI * 2,
        speed: 1.6 + Math.random() * 2.2,
      });
    }
    twinkleMesh = bulbs;
    treeGroup.add(bulbs);

    // Glossy colorful ornaments (one instanced mesh)
    const ornamentColors = [0xd12c38, 0xf2c14e, 0x2c6eb5, 0xeef3fa].map((c) => new THREE.Color(c));
    const ornamentCount = 38;
    const ornaments = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.16, isCompactDevice ? 8 : 12, isCompactDevice ? 6 : 10),
      new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.55 }),
      ornamentCount
    );
    for (let i = 0; i < ornamentCount; i++) {
      const t = (i + 0.5) / ornamentCount;
      const localY = 0.7 + t * 3.6;
      const r = (treeRadiusAt(localY) + 0.09) * TREE_SCALE;
      const angle = i * 2.39996; // Golden angle distribution
      ornaments.setMatrixAt(i, m.makeTranslation(Math.cos(angle) * r, localY * TREE_SCALE, Math.sin(angle) * r));
      ornaments.setColorAt(i, ornamentColors[i % ornamentColors.length]);
    }
    treeGroup.add(ornaments);

    // Glowing star topper from the clay tree (spins in the update loop)
    starTopperMesh = clayTree.getObjectByName('star');
    starTopperMesh.material = starTopperMesh.material.clone();
    starTopperMesh.material.emissiveIntensity = 1.8;

    const starLight = new THREE.PointLight(0xffd26b, 2.2, 16, 1.5);
    starLight.position.y = 5.0 * TREE_SCALE;
    treeGroup.add(starLight);

    scene.add(treeGroup);
  }

  // ---------------------------------------------------------------------------
  // 5 Interactive Gift Boxes Under the Tree
  // ---------------------------------------------------------------------------
  function buildGifts() {
    for (const gift of GIFTS) {
      const x = Math.sin(gift.angle) * gift.radius;
      const z = Math.cos(gift.angle) * gift.radius;
      const { w, h, d } = gift.size;

      const root = new THREE.Group();
      root.position.set(x, 0.06, z);
      root.rotation.y = gift.angle;

      const boxMat = new THREE.MeshStandardMaterial({
        color: gift.boxColor,
        roughness: 0.45,
        metalness: 0.08,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: gift.ribbonColor,
        roughness: 0.32,
        metalness: 0.35,
      });

      // Lower box body
      const bodyH = h * 0.78;
      const bodyMesh = new THREE.Mesh(
        new RoundedBoxGeometry(w, bodyH, d, 3, 0.06),
        boxMat
      );
      bodyMesh.position.y = bodyH / 2;
      root.add(bodyMesh);

      // Vertical ribbons on body
      const ribA = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.025, bodyH + 0.01, 0.14),
        ribbonMat
      );
      ribA.position.y = bodyH / 2;
      root.add(ribA);

      const ribB = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, bodyH + 0.01, d + 0.025),
        ribbonMat
      );
      ribB.position.y = bodyH / 2;
      root.add(ribB);

      // Warm inner glow pad (revealed when lid tilts open)
      const innerGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c9,
        emissive: 0xffc857,
        emissiveIntensity: 0.0,
        roughness: 0.2,
      });
      const innerPad = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.82, d * 0.82),
        innerGlowMat
      );
      innerPad.rotation.x = -Math.PI / 2;
      innerPad.position.y = bodyH + 0.005;
      root.add(innerPad);

      // Hinged lid pivot at the back top edge
      const lidH = h * 0.24;
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, bodyH, -d / 2);
      root.add(lidPivot);

      const lidMesh = new THREE.Mesh(
        new RoundedBoxGeometry(w + 0.07, lidH, d + 0.07, 3, 0.05),
        boxMat
      );
      lidMesh.position.set(0, lidH / 2, d / 2);
      lidPivot.add(lidMesh);

      const lidRibA = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.09, lidH + 0.02, 0.15),
        ribbonMat
      );
      lidRibA.position.set(0, lidH / 2, d / 2);
      lidPivot.add(lidRibA);

      const lidRibB = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, lidH + 0.02, d + 0.09),
        ribbonMat
      );
      lidRibB.position.set(0, lidH / 2, d / 2);
      lidPivot.add(lidRibB);

      // Clay ribbon bow on top of lid
      bow(lidPivot, 0, lidH + Math.min(w, d) * 0.2, d / 2, Math.min(w, d) * 0.2, ribbonMat);

      // Subtle glowing halo ring on snow underneath gift
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd97d,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      });
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(w, d) * 0.65, Math.max(w, d) * 0.82, 24),
        ringMat
      );
      haloRing.rotation.x = -Math.PI / 2;
      haloRing.position.y = 0.02;
      root.add(haloRing);

      // Generous invisible hitbox for effortless tapping on mobile & desktop
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.55, h + 0.65, d + 0.55),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = (h + 0.4) / 2;
      hitMesh.userData = { interactType: 'gift', id: gift.id, label: gift.label };
      root.add(hitMesh);
      interactiveMeshes.push(hitMesh);

      scene.add(root);
      giftEntries.set(gift.id, {
        config: gift,
        root,
        lidPivot,
        innerGlowMat,
        ringMat,
        position: new THREE.Vector3(x, 0.45, z),
        openProgress: 0,
        isOpened: store.getState().openedGiftIds.has(gift.id),
      });
    }
  }

  function spawnSparkleBurst(origin) {
    const count = 26;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 1] = origin.y + 0.35;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.5;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.4;
      velocities.push(
        new THREE.Vector3(Math.cos(angle) * spd, 1.8 + Math.random() * 1.9, Math.sin(angle) * spd)
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe082,
      size: 0.22,
      transparent: true,
      opacity: 1.0,
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);
    sparkleBursts.push({ points, velocities, age: 0, maxAge: 1.45 });
  }

  // ---------------------------------------------------------------------------
  // 5 Friends-Themed Cottages & 6 Stylized Characters (Monica & Chandler share Apt 20)
  // ---------------------------------------------------------------------------
  function buildHousesAndVillagers() {
    for (const house of HOUSES_AND_VILLAGERS) {
      buildHouse(house);
      const residents = house.villagers || [];
      residents.forEach((villager, idx) => {
        buildVillager(house, villager, idx, residents.length);
      });
    }
  }

  function buildHouse(house) {
    const group = new THREE.Group();
    group.position.set(house.position.x, 0, house.position.z);
    group.rotation.y = house.rotationY;

    const model = HOUSE_BUILDERS[HOUSE_MODEL[house.themeFeature]]();
    model.scale.setScalar(HOUSE_SCALE);
    const smokePuffs = [];
    model.traverse((o) => {
      if (o.name !== 'smoke') return;
      o.material = new THREE.MeshBasicMaterial({ color: 0xdce6f5, transparent: true, opacity: 0, depthWrite: false });
      smokePuffs.push({ mesh: o, baseX: o.position.x, baseY: o.position.y, offset: smokePuffs.length / 3 });
    });
    chimneySmokes.push(smokePuffs);
    bakeStatic(model);
    group.add(model);

    if (!isCompactDevice) {
      const porchLight = new THREE.PointLight(0xffbe63, 1.15, 9.5, 1.7);
      porchLight.position.set(0, 2.6, 3.6);
      group.add(porchLight);
    }

    scene.add(group);
    colliders.push({
      x: house.position.x,
      z: house.position.z,
      r: WORLD_CONFIG.houseCollisionRadius,
    });
  }

  function buildVillager(house, v, indexInHouse = 0, totalInHouse = 1) {
    const forwardX = Math.sin(house.rotationY);
    const forwardZ = Math.cos(house.rotationY);
    const rightX = Math.cos(house.rotationY);
    const rightZ = -Math.sin(house.rotationY);
    const lateralOffset =
      totalInHouse > 1 ? (indexInHouse - (totalInHouse - 1) / 2) * 1.75 : 0;

    const vx = house.position.x + forwardX * 4.6 + rightX * lateralOffset;
    const vz = house.position.z + forwardZ * 4.6 + rightZ * lateralOffset;

    const root = new THREE.Group();
    root.position.set(vx, 0, vz);
    // Yaw first, then tip over around the villager's own x axis when Ross falls.
    root.rotation.order = 'YXZ';
    root.rotation.y = house.rotationY;

    const character = v.id.replace('villager-', '');
    const body = CHARACTERS[character]();
    body.scale.setScalar(VILLAGER_SCALE);
    const waveArm = body.userData.waveArm;
    bakeStatic(body);
    root.add(body);
    const topY = VILLAGER_HEIGHT;

    // Cartoon dizzy stars ring for Ross when bonked with the bat
    let dizzyStars = null;
    if (v.id === 'villager-ross') {
      dizzyStars = new THREE.Group();
      dizzyStars.visible = false;
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xffe45e,
        emissive: 0xffb800,
        emissiveIntensity: 1.9,
        roughness: 0.2,
      });
      for (let s = 0; s < 4; s++) {
        const angle = (s / 4) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
        st.position.set(Math.cos(angle) * 0.44, 0, Math.sin(angle) * 0.44);
        dizzyStars.add(st);
      }
      scene.add(dizzyStars);
    }

    // Subtle floating golden conversation diamond above villager
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffe49c,
        emissive: 0xffc65c,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    beacon.position.y = topY + 0.4;
    root.add(beacon);

    // Invisible generous hitbox for clicking/tapping
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, topY + 0.3, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = (topY + 0.3) / 2;
    hitMesh.userData = { interactType: 'villager', id: v.id, label: v.name };
    root.add(hitMesh);
    interactiveMeshes.push(hitMesh);

    scene.add(root);
    colliders.push({ x: vx, z: vz, r: 0.72 });
    villagerEntries.set(v.id, {
      config: v,
      houseName: house.houseName,
      root,
      baseYaw: house.rotationY,
      waveArm,
      beaconY: topY + 0.4,
      beacon,
      dizzyStars,
      hitTimer: 0,
      fallYaw: house.rotationY,
      position: new THREE.Vector3(vx, 0, vz),
      phaseOffset: Math.random() * Math.PI * 2,
    });

    const url = new URL(`../assets/models/${character}.glb`, import.meta.url);
    villagerLoader.loadAsync(url.href).then(({ scene: model }) => {
      const bounds = new THREE.Box3().setFromObject(model);
      const scale = topY / (bounds.max.y - bounds.min.y);
      model.scale.setScalar(scale);
      model.position.y = -bounds.min.y * scale;
      model.traverse(child => {
        if (!child.isMesh) return;
        child.geometry.computeTangents();
        child.castShadow = child.receiveShadow = true;
        child.material.emissiveMap = child.material.map;
        child.material.emissive.setScalar(0.22);
      });
      const skin = model.getObjectByProperty('isSkinnedMesh', true);
      const entry = villagerEntries.get(v.id);
      if (skin) {
        const bone = name => skin.skeleton.getBoneByName(name);
        entry.rig = {
          head: bone('Head'), spine: bone('Spine'),
          left: bone('LeftArm'), right: bone('RightArm'),
          character, near: false, wave: 0, sip: 0, nextSip: 4 + Math.random() * 5, turn: 0,
        };
      }
      root.remove(body);
      root.add(model);
      entry.waveArm = null;
    }).catch(error => console.warn(`Keeping the original ${v.name}`, error));
  }

  // ---------------------------------------------------------------------------
  // Perimeter Pine Forest Framing the Village
  // ---------------------------------------------------------------------------
  function buildPerimeterForest() {
    // Two pine shapes, each drawn as instances. Trees sit on the snow hills outside the village.
    const count = isCompactDevice ? 44 : 64;
    const shapes = [[], []];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
      // Leave a gentle open sightline behind the entrance
      if (Math.abs(Math.sin(angle)) < 0.16 && Math.cos(angle) > 0.85) continue;
      const dist = 25.5 + (i % 3) * 3.2 + Math.random() * 2.4;
      const x = Math.sin(angle) * dist;
      const z = Math.cos(angle) * dist;
      const scale = 1.1 + Math.random() * 0.75;
      q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, groundHeight(x, z) - 0.1, z), q, new THREE.Vector3(scale, scale * (0.9 + Math.random() * 0.25), scale));
      shapes[i % 3 === 1 ? 1 : 0].push(m.clone());
    }
    shapes.forEach((matrices, shape) => {
      for (const mesh of instanceBaked(buildPine(shape), matrices)) scene.add(mesh);
    });
  }

  // ---------------------------------------------------------------------------
  // Falling 3D Snowflakes
  // ---------------------------------------------------------------------------
  const snowCount = isCompactDevice ? 460 : 900;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowDrifts = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 64;
    snowPositions[i * 3 + 1] = Math.random() * 26;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    snowSpeeds[i] = 0.85 + Math.random() * 1.15;
    snowDrifts[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPointsMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: isCompactDevice ? 0.18 : 0.15,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowPointsMat);
  scene.add(snowPoints);

  // Tap-to-walk destination indicator ring on the snow
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.46, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    })
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.y = 0.08;
  targetRing.visible = false;
  scene.add(targetRing);

  // Arrow that bounces over the next gift to open. It draws over the tree so it shows from any side.
  const guideArrow = new THREE.Group();
  const guideArrowMat = new THREE.MeshBasicMaterial({
    color: 0xffd35c,
    depthTest: false,
    transparent: true,
  });
  const guideArrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 20), guideArrowMat);
  guideArrowHead.rotation.x = Math.PI;
  guideArrowHead.position.y = 0.25;
  const guideArrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 16), guideArrowMat);
  guideArrowShaft.position.y = 0.72;
  guideArrow.add(guideArrowHead, guideArrowShaft);
  guideArrow.traverse((part) => { part.renderOrder = 10; });
  guideArrow.visible = false;
  scene.add(guideArrow);

  // ---------------------------------------------------------------------------
  // Iconic Central Perk Orange Couch & Coffee Table in the Square
  // ---------------------------------------------------------------------------
  function buildFriendsPlazaCouch() {
    const couchGroup = new THREE.Group();
    couchGroup.position.set(5.4, 0, 5.0);
    couchGroup.rotation.y = Math.atan2(-5.4, -5.0);

    const woodLegMat = new THREE.MeshStandardMaterial({
      color: 0x4a2f20,
      roughness: 0.85,
    });

    const couch = buildCouch();
    couch.scale.setScalar(0.75);
    couch.position.z = -0.1;
    bakeStatic(couch);
    couchGroup.add(couch);

    // Wooden coffee table + two oversized Central Perk mugs
    const tableTop = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.1, 0.78, 2, 0.03), woodLegMat);
    tableTop.position.set(0, 0.44, 1.15);
    couchGroup.add(tableTop);

    for (const tx of [-0.62, 0.62]) {
      for (const tz of [0.86, 1.44]) {
        const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 6), woodLegMat);
        tLeg.position.set(tx, 0.21, tz);
        couchGroup.add(tLeg);
      }
    }

    const mugColors = [0xf5f0e6, 0x267353];
    mugColors.forEach((col, i) => {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.08, 0.16, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
      );
      mug.position.set(i === 0 ? -0.26 : 0.28, 0.57, 1.15);
      couchGroup.add(mug);
    });

    scene.add(couchGroup);
    colliders.push({ x: 5.4, z: 5.0, r: 1.85 });
  }

  // Build static world
  buildSky();
  const backdrop = createBackdrop(scene, {
    isCompactDevice,
    moonPosition: new THREE.Vector3(-16, 28, -64),
  });
  buildTerrainAndPaths();
  buildChristmasTree();
  buildGifts();
  buildHousesAndVillagers();
  buildFriendsPlazaCouch();
  buildPerimeterForest();

  // ---------------------------------------------------------------------------
  // Player Navigation, Camera Look, Tap-to-Walk & Raycast Interaction
  // ---------------------------------------------------------------------------
  const player = {
    x: WORLD_CONFIG.spawn.x,
    y: WORLD_CONFIG.spawn.y,
    z: WORLD_CONFIG.spawn.z,
    yaw: WORLD_CONFIG.spawn.yaw,
    pitch: WORLD_CONFIG.spawn.pitch,
    targetYaw: WORLD_CONFIG.spawn.yaw,
    targetPitch: WORLD_CONFIG.spawn.pitch,
    bobTime: 0,
  };

  const preview = villagerEntries.get(window.location.hash.slice(1));
  if (preview) {
    const distance = 3.65;
    player.x = preview.position.x + Math.sin(preview.baseYaw) * distance;
    player.z = preview.position.z + Math.cos(preview.baseYaw) * distance;
    player.yaw = player.targetYaw = preview.baseYaw;
    player.pitch = player.targetPitch = -0.16;
  }

  const keys = new Set();
  const joystickInput = { x: 0, y: 0 };
  let autoWalkGoal = null; // { x, z, pendingAction?: { type, id } }
  let lookLerpActive = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  // Pointer drag-to-look & tap-to-interact
  let activePointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerLastX = 0;
  let pointerLastY = 0;
  let pointerMoved = 0;

  function onPointerDown(e) {
    if (store.getState().phase !== PHASES.EXPLORING) return;
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    pointerLastX = e.clientX;
    pointerLastY = e.clientY;
    pointerMoved = 0;
    lookLerpActive = false;
  }

  function onPointerMove(e) {
    if (e.pointerId !== activePointerId) return;
    if (store.getState().phase !== PHASES.EXPLORING) return;

    const dx = e.clientX - pointerLastX;
    const dy = e.clientY - pointerLastY;
    pointerLastX = e.clientX;
    pointerLastY = e.clientY;
    pointerMoved += Math.hypot(dx, dy);

    const sensitivity = e.pointerType === 'touch' ? 0.0046 : 0.0032;
    player.targetYaw -= dx * sensitivity;
    player.targetPitch = THREE.MathUtils.clamp(
      player.targetPitch - dy * sensitivity * 0.85,
      -0.62,
      0.58
    );
  }

  function onPointerUp(e) {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;

    if (store.getState().phase !== PHASES.EXPLORING) return;
    if (pointerMoved < 10) {
      handleCanvasTap(e.clientX, e.clientY);
    }
  }

  function handleCanvasTap(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNdc, camera);

    // 1. Check gifts and villagers first
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length > 0) {
      const { interactType, id } = hits[0].object.userData;
      if (interactType === 'gift') {
        triggerGiftInteraction(id);
        return;
      }
      if (interactType === 'villager') {
        triggerVillagerInteraction(id);
        return;
      }
    }

    // 2. Otherwise check walkable ground for tap-to-walk
    if (walkableGroundMesh) {
      const groundHits = raycaster.intersectObject(walkableGroundMesh, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        const dist = Math.hypot(pt.x, pt.z);
        if (dist <= WORLD_CONFIG.villageRadius - 0.5) {
          autoWalkGoal = { x: pt.x, z: pt.z, pendingAction: null };
          targetRing.position.set(pt.x, 0.08, pt.z);
          targetRing.visible = true;
        }
      }
    }
  }

  function triggerGiftInteraction(giftId) {
    const entry = giftEntries.get(giftId);
    if (!entry) return;
    const dist = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
    if (dist <= WORLD_CONFIG.remoteClickInteractRange) {
      autoWalkGoal = null;
      targetRing.visible = false;
      store.dispatch({ type: 'OPEN_GIFT', giftId });
    } else {
      // Smoothly walk up to the gift, then open it
      const dirX = player.x - entry.position.x;
      const dirZ = player.z - entry.position.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      autoWalkGoal = {
        x: entry.position.x + (dirX / len) * 2.5,
        z: entry.position.z + (dirZ / len) * 2.5,
        pendingAction: { type: 'gift', id: giftId },
      };
      targetRing.position.set(autoWalkGoal.x, 0.08, autoWalkGoal.z);
      targetRing.visible = true;
    }
  }

  function triggerVillagerInteraction(villagerId) {
    const entry = villagerEntries.get(villagerId);
    if (!entry) return;
    const dist = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
    if (dist <= WORLD_CONFIG.remoteClickInteractRange) {
      autoWalkGoal = null;
      targetRing.visible = false;
      store.dispatch({ type: 'TALK_VILLAGER', villagerId });
    } else {
      const dirX = player.x - entry.position.x;
      const dirZ = player.z - entry.position.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      autoWalkGoal = {
        x: entry.position.x + (dirX / len) * 2.7,
        z: entry.position.z + (dirZ / len) * 2.7,
        pendingAction: { type: 'villager', id: villagerId },
      };
      targetRing.position.set(autoWalkGoal.x, 0.08, autoWalkGoal.z);
      targetRing.visible = true;
    }
  }

  function onKeyDown(e) {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      keys.add(e.code);
      if (store.getState().phase === PHASES.EXPLORING) {
        autoWalkGoal = null;
        targetRing.visible = false;
      }
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // React to store events (e.g., gift opened -> open 3D lid & sparkle burst)
  const unsubscribeStore = store.subscribe((state, event) => {
    if (event?.type === 'OPEN_GIFT' && event.giftId) {
      const entry = giftEntries.get(event.giftId);
      if (entry) {
        entry.isOpened = true;
        if (event.isFirstOpen) {
          spawnSparkleBurst(entry.position);
        }
      }
    }
    if (state.phase !== PHASES.EXPLORING) {
      keys.clear();
      joystickInput.x = 0;
      joystickInput.y = 0;
    }
  });

  function resolveCollisions(nextX, nextZ) {
    let x = nextX;
    let z = nextZ;

    // Keep inside village perimeter
    const r = Math.hypot(x, z);
    const maxR = WORLD_CONFIG.villageRadius - 0.6;
    if (r > maxR) {
      const scale = maxR / r;
      x *= scale;
      z *= scale;
    }

    // Slide cleanly around tree, houses, lamps, and villagers
    const playerRadius = 0.55;
    for (const c of colliders) {
      const dx = x - c.x;
      const dz = z - c.z;
      const minDist = c.r + playerRadius;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.0001) {
        const push = (minDist - dist) / dist;
        x += dx * push;
        z += dz * push;
      }
    }
    return { x, z };
  }

  function updateProximityTarget() {
    if (store.getState().phase !== PHASES.EXPLORING) {
      store.dispatch({ type: 'SET_NEARBY_TARGET', target: null });
      return;
    }

    let best = null;
    let bestDist = Infinity;

    for (const [id, entry] of giftEntries.entries()) {
      const d = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
      if (d < WORLD_CONFIG.giftInteractRange && d < bestDist) {
        bestDist = d;
        best = {
          type: 'gift',
          id,
          label: entry.isOpened ? `Read ${entry.config.label}` : `Open ${entry.config.label}`,
        };
      }
    }

    for (const [id, entry] of villagerEntries.entries()) {
      const d = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
      if (d < WORLD_CONFIG.villagerInteractRange && d < bestDist) {
        bestDist = d;
        best = {
          type: 'villager',
          id,
          label: `Talk to ${entry.config.name}`,
        };
      }
    }

    store.dispatch({ type: 'SET_NEARBY_TARGET', target: best });
  }

  // ---------------------------------------------------------------------------
  // First-Person 3D Wooden Baseball Bat (for bonking Ross)
  // ---------------------------------------------------------------------------
  const batPivot = new THREE.Group();
  batPivot.position.set(0.46, -0.36, -0.68);
  batPivot.visible = false;

  const batWoodMat = new THREE.MeshStandardMaterial({
    color: 0xc9965b,
    roughness: 0.42,
    metalness: 0.06,
  });
  const batGripMat = new THREE.MeshStandardMaterial({
    color: 0x222228,
    roughness: 0.88,
  });

  const batModel = new THREE.Group();
  const batKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), batGripMat);
  batKnob.position.y = 0;
  batModel.add(batKnob);

  const batGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 14), batGripMat);
  batGrip.position.y = 0.13;
  batModel.add(batGrip);

  const batShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.022, 0.36, 16), batWoodMat);
  batShaft.position.y = 0.43;
  batModel.add(batShaft);

  const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.34, 18), batWoodMat);
  batBarrel.position.y = 0.77;
  batModel.add(batBarrel);

  const batTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), batWoodMat);
  batTip.position.y = 0.94;
  batModel.add(batTip);

  batPivot.add(batModel);
  camera.add(batPivot);

  const ROSS_HIT_QUIPS = [
    'Ross: "WE WERE ON A BREAK!"',
    'Ross: "PIVOT! PIVOT!"',
    'Ross: "Hey! Watch the hair gel!"',
    'Ross: "Unagi did not prepare me for that!"',
    'Ross: "MY SANDWICH!!"',
  ];
  let rossQuipIndex = 0;
  let batSwingTimer = 0;
  const BAT_SWING_DURATION = 0.56;

  function hitRoss() {
    if (store.getState().phase !== PHASES.EXPLORING) return null;
    const ross = villagerEntries.get('villager-ross');
    if (!ross) return null;
    const dist = Math.hypot(ross.position.x - player.x, ross.position.z - player.z);
    if (dist > WORLD_CONFIG.villagerInteractRange + 1.2) return null;
    if (batSwingTimer > 0.12 || ross.hitTimer > 0) return null;

    batSwingTimer = BAT_SWING_DURATION;
    batPivot.visible = true;
    ross.hitTimer = ROSS_FALL_SECONDS;
    // Face the bat, so the player sees him topple over.
    ross.fallYaw = Math.atan2(player.x - ross.position.x, player.z - ross.position.z);

    // Face Ross slightly and burst golden comic stars at his head
    const dx = ross.position.x - player.x;
    const dz = ross.position.z - player.z;
    const desiredYaw = Math.atan2(-dx, -dz);
    let delta = desiredYaw - player.targetYaw;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    player.targetYaw += delta;
    lookLerpActive = true;

    spawnSparkleBurst(new THREE.Vector3(ross.position.x, 1.55, ross.position.z));

    const quip = ROSS_HIT_QUIPS[rossQuipIndex % ROSS_HIT_QUIPS.length];
    rossQuipIndex += 1;
    return quip;
  }

  function focusTree() {
    const dx = -player.x;
    const dz = -player.z;
    const desiredYaw = Math.atan2(-dx, -dz);
    // Shortest angular delta
    let delta = desiredYaw - player.targetYaw;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    player.targetYaw += delta;
    player.targetPitch = 0.05;
    lookLerpActive = true;
  }

  // Where to walk to reach the next gift, as a clockwise turn from straight ahead, in radians.
  function getGuideAngle() {
    const gift = nextGift(store.getState());
    if (!gift) return 0;
    let { x, z } = giftEntries.get(gift.id).position;

    // When the tree blocks the straight line, aim at a point partway around it instead.
    const dx = x - player.x;
    const dz = z - player.z;
    const along = THREE.MathUtils.clamp(-(player.x * dx + player.z * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const clearance = Math.hypot(player.x + dx * along, player.z + dz * along);
    if (clearance < WORLD_CONFIG.treeCollisionRadius) {
      const from = Math.atan2(player.x, player.z);
      const around = Math.atan2(Math.sin(gift.angle - from), Math.cos(gift.angle - from));
      const waypoint = from + Math.sign(around) * Math.min(Math.abs(around), 0.9);
      x = Math.sin(waypoint) * 6;
      z = Math.cos(waypoint) * 6;
    }
    return player.yaw - Math.atan2(player.x - x, player.z - z);
  }

  // ---------------------------------------------------------------------------
  // Main Render & Animation Loop
  // ---------------------------------------------------------------------------
  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  // Wave once when the player walks up in front, sip now and then, and flail while falling.
  function animateRig(entry, dist, t, dt, phase) {
    const { rig } = entry;
    const style = VILLAGER_STYLE[rig.character];
    const talking = store.getState().activeVillagerId === entry.config.id;
    const angle = Math.atan2(player.x - entry.position.x, player.z - entry.position.z) - entry.baseYaw;
    const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
    const standing = entry.hitTimer === 0;
    const attention = standing && Math.abs(yaw) < 1.55 ? 1 - THREE.MathUtils.smoothstep(dist, 4, 8.5) : 0;
    const near = (phase === PHASES.EXPLORING || talking) && attention > (rig.near ? 0.3 : 0.65);
    if (near && !rig.near && rig.wave === 0) rig.wave = Number.EPSILON;
    rig.near = near;
    if (rig.wave > 0) rig.wave = rig.wave + dt / WAVE_SECONDS >= 1 ? 0 : rig.wave + dt / WAVE_SECONDS;

    if (style.sip) {
      rig.nextSip -= dt;
      if (rig.nextSip <= 0 && rig.sip === 0 && rig.wave === 0) {
        rig.sip = Number.EPSILON;
        rig.nextSip = SIP_SECONDS + 5 + Math.random() * 6;
      }
      if (rig.sip > 0) rig.sip = rig.sip + dt / SIP_SECONDS >= 1 ? 0 : rig.sip + dt / SIP_SECONDS;
    }

    const turn = THREE.MathUtils.clamp(yaw, -0.48, 0.48) * attention;
    rig.turn = THREE.MathUtils.damp(rig.turn, turn, 5, dt);
    const fall = standing ? 0 : 1 - entry.hitTimer / ROSS_FALL_SECONDS;
    poseVillager(rig, { t, wave: rig.wave, sip: rig.sip, fall, turn: rig.turn, talking });
  }

  const ease01 = x => x * x * (3 - 2 * x);

  // Ross's bat reaction: stagger, topple over sideways, bounce, lie dizzy, get back up.
  // Returns how far he has tipped, from 0 (standing) to 1 (lying on his side).
  function rossTip(progress) {
    if (progress < 0.08) return 0.12 * ease01(progress / 0.08);
    if (progress < 0.28) {
      const k = (progress - 0.08) / 0.2;
      return 0.12 + 0.88 * k * k;
    }
    if (progress < 0.4) return 1 - 0.09 * Math.sin(Math.PI * (progress - 0.28) / 0.12);
    if (progress < 0.74) return 1;
    return 1 - ease01((progress - 0.74) / 0.26);
  }

  function animate(now) {
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const { phase } = store.getState();

    // 1. Update player movement in EXPLORING phase
    let isMoving = false;
    if (phase === PHASES.EXPLORING) {
      let forward = 0;
      let strafe = 0;

      if (keys.has('KeyW') || keys.has('ArrowUp')) forward += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;

      if (Math.abs(joystickInput.x) > 0.04 || Math.abs(joystickInput.y) > 0.04) {
        strafe += joystickInput.x;
        forward += -joystickInput.y;
        autoWalkGoal = null;
        targetRing.visible = false;
      }

      const inputLen = Math.hypot(forward, strafe);
      if (inputLen > 0.01) {
        const clampedLen = Math.min(inputLen, 1);
        const normF = (forward / inputLen) * clampedLen;
        const normS = (strafe / inputLen) * clampedLen;

        const sinY = Math.sin(player.yaw);
        const cosY = Math.cos(player.yaw);
        const moveX = (-sinY * normF + cosY * normS) * WORLD_CONFIG.walkSpeed * dt;
        const moveZ = (-cosY * normF - sinY * normS) * WORLD_CONFIG.walkSpeed * dt;

        const resolved = resolveCollisions(player.x + moveX, player.z + moveZ);
        player.x = resolved.x;
        player.z = resolved.z;
        isMoving = true;
      } else if (autoWalkGoal) {
        const dx = autoWalkGoal.x - player.x;
        const dz = autoWalkGoal.z - player.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
          const action = autoWalkGoal.pendingAction;
          autoWalkGoal = null;
          targetRing.visible = false;
          if (action?.type === 'gift') {
            store.dispatch({ type: 'OPEN_GIFT', giftId: action.id });
          } else if (action?.type === 'villager') {
            store.dispatch({ type: 'TALK_VILLAGER', villagerId: action.id });
          }
        } else {
          const step = Math.min(WORLD_CONFIG.autoWalkSpeed * dt, dist);
          const resolved = resolveCollisions(
            player.x + (dx / dist) * step,
            player.z + (dz / dist) * step
          );
          player.x = resolved.x;
          player.z = resolved.z;
          isMoving = true;
        }
      }
    }

    if (isMoving) {
      player.bobTime += dt * 7.8;
      audio.playFootstep();
    } else {
      player.bobTime = 0;
    }

    // Smooth camera damping
    const damp = 1 - Math.exp(-(lookLerpActive ? 6.5 : 14) * dt);
    player.yaw += (player.targetYaw - player.yaw) * damp;
    player.pitch += (player.targetPitch - player.pitch) * damp;
    if (lookLerpActive && Math.abs(player.targetYaw - player.yaw) < 0.005) {
      lookLerpActive = false;
    }

    const bobOffset = isMoving ? Math.sin(player.bobTime) * 0.048 : 0;
    camera.position.set(player.x, player.y + bobOffset, player.z);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    // 2. Animate falling snowflakes
    const posArr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3;
      posArr[idx + 1] -= snowSpeeds[i] * dt;
      posArr[idx] += Math.sin(elapsed * 0.7 + snowDrifts[i]) * 0.28 * dt;
      if (posArr[idx + 1] < 0) {
        posArr[idx + 1] = 24 + Math.random() * 3;
        posArr[idx] = player.x + (Math.random() - 0.5) * 56;
        posArr[idx + 2] = player.z + (Math.random() - 0.5) * 56;
      }
    }
    snowGeo.attributes.position.needsUpdate = true;

    // 3. Animate tree star & twinkling fairy lights
    if (starTopperMesh) {
      starTopperMesh.rotation.y = elapsed * 0.65;
    }
    for (const light of twinkleLights) {
      const k = 1.45 + Math.sin(elapsed * light.speed + light.phase) * 0.7;
      twinkleMesh.setColorAt(light.index, twinkleColor.copy(light.base).multiplyScalar(k));
    }
    if (twinkleMesh) twinkleMesh.instanceColor.needsUpdate = true;

    // 4. Animate gifts (lid tilt, inner glow, gentle nearby ring pulse)
    for (const entry of giftEntries.values()) {
      const targetOpen = entry.isOpened ? 1 : 0;
      entry.openProgress += (targetOpen - entry.openProgress) * Math.min(dt * 6, 1);
      entry.lidPivot.rotation.x = -entry.openProgress * 1.82;
      entry.innerGlowMat.emissiveIntensity = entry.openProgress * 2.1;

      const dist = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
      const highlight = dist < WORLD_CONFIG.giftInteractRange ? 0.55 : 0.2;
      entry.ringMat.opacity = highlight + Math.sin(elapsed * 3.2) * 0.1;
    }

    // 5. Animate villagers (gentle idle sway, wave when player is nearby, Ross hit reaction)
    for (const entry of villagerEntries.values()) {
      const t = elapsed + entry.phaseOffset;
      entry.beacon.position.y = entry.beaconY + Math.sin(t * 2.6) * 0.09;
      entry.beacon.rotation.y = t * 1.4;

      if (entry.hitTimer > 0) {
        entry.hitTimer = Math.max(0, entry.hitTimer - dt);
        const progress = 1 - entry.hitTimer / ROSS_FALL_SECONDS;
        const tip = rossTip(progress);
        // Turn to face the bat on impact and back to the house while getting up.
        const facing = progress < 0.08 ? ease01(progress / 0.08) : progress > 0.74 ? 1 - ease01((progress - 0.74) / 0.26) : 1;
        const toward = Math.atan2(Math.sin(entry.fallYaw - entry.baseYaw), Math.cos(entry.fallYaw - entry.baseYaw));
        entry.root.rotation.y = entry.baseYaw + toward * facing;
        // The bat swings right to left, so he topples over onto his right side, the player's left.
        entry.root.rotation.z = tip * Math.PI / 2;
        entry.root.rotation.x = progress > 0.4 && progress < 0.74 ? Math.sin(elapsed * 9) * 0.05 : 0;
        // Raise him as he tips so the side of his big head stays above the snow.
        entry.root.position.y = Math.sin(tip * Math.PI / 2) * 0.55;
        entry.beacon.visible = false;
        if (entry.dizzyStars) {
          entry.root.updateMatrixWorld();
          const head = entry.root.localToWorld(new THREE.Vector3(0, VILLAGER_HEIGHT * 0.78, 0));
          entry.dizzyStars.position.set(head.x, head.y + 0.35, head.z);
          entry.dizzyStars.rotation.y = elapsed * 5.2;
          entry.dizzyStars.visible = progress > 0.06;
        }
        if (entry.hitTimer === 0) {
          entry.root.rotation.set(0, entry.baseYaw, 0);
          entry.root.position.y = 0;
          entry.beacon.visible = true;
          if (entry.dizzyStars) entry.dizzyStars.visible = false;
        }
      } else {
        entry.root.position.y = entry.rig ? 0 : Math.sin(t * 2.2) * 0.025;
        entry.root.rotation.x = 0;
        entry.root.rotation.z = 0;
        entry.root.rotation.y = entry.baseYaw;
      }

      const dist = Math.hypot(entry.position.x - player.x, entry.position.z - player.z);
      const isNear = dist < 8.5;
      if (entry.rig) {
        animateRig(entry, dist, t, dt, phase);
        continue;
      }
      const arm = entry.waveArm;
      if (!arm) continue;
      const targetWave = isNear
        ? arm.userData.side * (2.4 + Math.sin(elapsed * 6.5) * 0.3)
        : arm.userData.restZ;
      arm.rotation.z += (targetWave - arm.rotation.z) * Math.min(dt * 7, 1);
    }

    // 5b. Animate first-person baseball bat swing
    if (batSwingTimer > 0) {
      batSwingTimer = Math.max(0, batSwingTimer - dt);
      const p = 1 - batSwingTimer / BAT_SWING_DURATION;
      if (p < 0.25) {
        // Quick wind-up back and right
        const k = p / 0.25;
        batPivot.position.set(0.46 + k * 0.18, -0.34 + k * 0.12, -0.68);
        batPivot.rotation.set(-0.2 - k * 0.45, -0.35 - k * 0.4, -0.45 - k * 0.35);
      } else if (p < 0.58) {
        // Snappy forward swing across screen
        const k = (p - 0.25) / 0.33;
        const ease = 1 - Math.pow(1 - k, 3);
        batPivot.position.set(0.64 - ease * 0.96, -0.22 - ease * 0.08, -0.68 - Math.sin(ease * Math.PI) * 0.24);
        batPivot.rotation.set(-0.65 + ease * 1.45, -0.75 + ease * 1.95, -0.8 + ease * 2.15);
      } else {
        // Smooth follow-through drop out of view
        const k = (p - 0.58) / 0.42;
        batPivot.position.set(-0.32 + k * 0.4, -0.3 - k * 0.36, -0.68);
        batPivot.rotation.set(0.8 - k * 0.6, 1.2 - k * 0.8, 1.35 - k * 0.9);
      }
      if (batSwingTimer === 0) {
        batPivot.visible = false;
      }
    }

    // 6. Animate chimney smoke puffs
    for (const puffs of chimneySmokes) {
      for (const puff of puffs) {
        const cycle = (elapsed * 0.28 + puff.offset) % 1;
        puff.mesh.position.y = puff.baseY - 0.4 + cycle * 2.4;
        puff.mesh.position.x = puff.baseX + Math.sin(cycle * Math.PI * 2 + elapsed) * 0.2;
        puff.mesh.scale.setScalar(0.6 + cycle * 1.0);
        puff.mesh.material.opacity = Math.sin(cycle * Math.PI) * 0.32;
      }
    }

    // 7. Animate gift sparkle bursts
    for (let i = sparkleBursts.length - 1; i >= 0; i--) {
      const burst = sparkleBursts[i];
      burst.age += dt;
      if (burst.age >= burst.maxAge) {
        scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        sparkleBursts.splice(i, 1);
        continue;
      }
      const arr = burst.points.geometry.attributes.position.array;
      for (let p = 0; p < burst.velocities.length; p++) {
        const v = burst.velocities[p];
        v.y -= 2.2 * dt;
        arr[p * 3] += v.x * dt;
        arr[p * 3 + 1] += v.y * dt;
        arr[p * 3 + 2] += v.z * dt;
      }
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.points.material.opacity = 1 - burst.age / burst.maxAge;
    }

    // 8. Animate tap-to-walk target ring
    if (targetRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 6) * 0.12;
      targetRing.scale.setScalar(pulse);
    }

    // 8b. Bounce the guide arrow over the next gift
    const guideGift = nextGift(store.getState());
    guideArrow.visible = Boolean(guideGift);
    if (guideGift) {
      const { x, z } = giftEntries.get(guideGift.id).position;
      guideArrow.position.set(x, 1.55 + Math.abs(Math.sin(elapsed * 2.8)) * 0.35, z);
    }

    // 9. Animate Milky Way, shooting stars, Santa sleigh flyby & living valley backdrop
    backdrop.update(dt, elapsed);

    updateProximityTarget();
    composer.render();
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(w, h);
    composer.setPixelRatio(nextDpr);
    composer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // Read-only debug inspection helper
  window.__VILLAGE_DEBUG__ = Object.freeze({
    getState: () => {
      const s = store.getState();
      return {
        phase: s.phase,
        doorTaps: s.doorTaps,
        maxDoorTaps: s.maxDoorTaps,
        activeVillagerId: s.activeVillagerId,
        activeGiftId: s.activeGiftId,
        openedGiftIds: Array.from(s.openedGiftIds),
        soundEnabled: s.soundEnabled,
        nearbyTarget: s.nearbyTarget,
      };
    },
    getPlayer: () => ({
      x: Number(player.x.toFixed(2)),
      y: Number(player.y.toFixed(2)),
      z: Number(player.z.toFixed(2)),
      yaw: Number(player.yaw.toFixed(3)),
      pitch: Number(player.pitch.toFixed(3)),
    }),
    teleport: (x, z, yaw = player.yaw) => {
      Object.assign(player, { x, z, yaw, targetYaw: yaw });
    },
    getVillagers: () =>
      Array.from(villagerEntries.values()).map((v) => ({
        id: v.config.id,
        name: v.config.name,
        x: Number(v.position.x.toFixed(2)),
        z: Number(v.position.z.toFixed(2)),
        rigged: Boolean(v.rig),
        wave: v.rig ? Number(v.rig.wave.toFixed(2)) : null,
        sip: v.rig ? Number(v.rig.sip.toFixed(2)) : null,
        fallen: v.hitTimer > 0,
      })),
    getGifts: () =>
      Array.from(giftEntries.values()).map((g) => ({
        id: g.config.id,
        label: g.config.label,
        isOpened: g.isOpened,
        x: Number(g.position.x.toFixed(2)),
        z: Number(g.position.z.toFixed(2)),
      })),
    backdropStatus: () => backdrop.getDebugState(),
  });

  rafId = window.requestAnimationFrame(animate);

  return {
    setMoveInput(x, y) {
      joystickInput.x = x;
      joystickInput.y = y;
    },
    focusTree,
    getGuideAngle,
    hitRoss,
    interactWith(target) {
      if (!target) return;
      if (target.type === 'gift') triggerGiftInteraction(target.id);
      if (target.type === 'villager') triggerVillagerInteraction(target.id);
    },
    dispose() {
      if (rafId) window.cancelAnimationFrame(rafId);
      unsubscribeStore();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      backdrop.dispose();
      renderer.dispose();
    },
  };
}
