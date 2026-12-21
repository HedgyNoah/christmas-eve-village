import * as THREE from 'three';
import {
  seg, add, rbox, sphere, cyl, capsule, torus, clay, SKIN, GOLD,
  knitTex, plaidTex, argyleTex, patchworkTex, denimTex, canvasTex,
} from './kit.js';
import { buildCoffeeCup, buildDinoPlush, buildPizzaSlice, buildGuitar } from './props.js';

const HEAD_R = 0.56;
const HEAD_Y = 1.86;

// Point on the front of the head, from face-space x,y (head center is 0,0).
function onFace(x, y, lift = 0) {
  const z = Math.sqrt(Math.max(HEAD_R * HEAD_R - x * x - y * y, 0)) * 0.95;
  return [x, HEAD_Y + y, z + lift];
}

function face(g, { brows = null, lashes = false }) {
  const ink = clay(0x1a1410, { rough: 0.15 });
  const shine = clay(0xffffff, { rough: 0.1 });
  for (const s of [-1, 1]) {
    const eye = add(g, sphere(0.07, 18), ink, onFace(s * 0.19, -0.02, -0.02), [0, 0, 0], [1, 1.12, 0.7]);
    add(g, sphere(0.022, 8), shine, onFace(s * 0.19 + 0.025, 0.02, 0.025));
    if (lashes) add(g, rbox(0.06, 0.018, 0.02, 0.008), ink, onFace(s * 0.26, 0.05, 0.0), [0, 0, s * 0.5]);
    if (brows) add(g, capsule(0.018, 0.08), clay(brows), onFace(s * 0.19, 0.13, 0.0), [0, 0, Math.PI / 2 + s * 0.15]);
    add(g, sphere(0.085, 14), clay(0xf29a8c, { rough: 0.9 }), onFace(s * 0.31, -0.13, -0.03), [0, 0, 0], [1.2, 0.8, 0.4]);
    add(g, sphere(0.09, 14), SKIN(), [s * HEAD_R * 0.97, HEAD_Y - 0.03, 0.02], [0, 0, 0], [0.6, 1, 0.8]);
  }
  add(g, sphere(0.035, 10), clay(0xe8b294), onFace(0, -0.08, -0.005));
  const smile = add(g, torus(0.06, 0.014, Math.PI), ink, onFace(0, -0.12, -0.01), [0.25, 0, Math.PI]);
  smile.castShadow = false;
}

function hairCap(g, mat, { front = 0.42, back = 0.62, r = 1.06, dy = 0 } = {}) {
  add(g, new THREE.SphereGeometry(HEAD_R * r, seg(36), seg(24), 0, Math.PI * 2, 0, Math.PI * front), mat, [0, HEAD_Y + dy, 0]);
  add(g, new THREE.SphereGeometry(HEAD_R * 1.04, seg(36), seg(24), Math.PI * 1.02, Math.PI * 0.96, 0, Math.PI * back), mat, [0, HEAD_Y, -0.04]);
}

const HAIR = {
  longLayered(g, mat) {
    hairCap(g, mat, { front: 0.4, back: 0.75 });
    for (const s of [-1, 1]) {
      add(g, sphere(0.26, 20), mat, [s * 0.5, HEAD_Y - 0.25, -0.02], [0, 0, s * 0.2], [0.75, 1.5, 0.95]);
      add(g, sphere(0.24, 20), mat, [s * 0.52, HEAD_Y - 0.62, -0.05], [0, 0, -s * 0.3], [0.85, 0.9, 0.9]);
    }
    add(g, sphere(0.5, 24), mat, [0, HEAD_Y - 0.35, -0.3], [0, 0, 0], [1.15, 1.05, 0.6]);
    add(g, sphere(0.25, 20), mat, [-0.2, HEAD_Y + 0.32, 0.32], [0, 0, 0.5], [1.4, 0.55, 0.7]);
  },
  shortMessy(g, mat) {
    hairCap(g, mat, { front: 0.36, back: 0.55, r: 1.08 });
    const tufts = [[-0.25, 0.48, 0.18], [0.05, 0.55, 0.2], [0.3, 0.45, 0.15], [-0.1, 0.5, -0.15], [0.2, 0.5, -0.2]];
    tufts.forEach(([x, y, z]) => add(g, sphere(0.2, 16), mat, [x, HEAD_Y + y, z], [0, 0, 0], [1, 0.8, 1]));
    add(g, sphere(0.2, 16), mat, [0.0, HEAD_Y + 0.42, 0.33], [0.3, 0, 0.3], [1.6, 0.55, 0.7]);
  },
  bob(g, mat) {
    hairCap(g, mat, { front: 0.4, back: 0.72 });
    for (const s of [-1, 1]) {
      add(g, sphere(0.28, 20), mat, [s * 0.5, HEAD_Y - 0.28, -0.02], [0, 0, s * 0.12], [0.75, 1.45, 1]);
    }
    add(g, sphere(0.5, 24), mat, [0, HEAD_Y - 0.22, -0.28], [0, 0, 0], [1.15, 0.95, 0.6]);
    add(g, sphere(0.26, 20), mat, [-0.18, HEAD_Y + 0.33, 0.32], [0, 0, 0.45], [1.4, 0.55, 0.7]);
    add(g, sphere(0.22, 20), mat, [0.22, HEAD_Y + 0.33, 0.32], [0, 0, -0.45], [1.3, 0.5, 0.7]);
  },
  swoop(g, mat) {
    hairCap(g, mat, { front: 0.36, back: 0.55, r: 1.08 });
    add(g, sphere(0.28, 20), mat, [0.05, HEAD_Y + 0.42, 0.28], [0.4, 0, -0.2], [1.5, 0.6, 0.8]);
    add(g, sphere(0.24, 20), mat, [-0.25, HEAD_Y + 0.45, 0.05], [0, 0, 0.3], [1.1, 0.7, 1.1]);
  },
  braids(g, mat) {
    hairCap(g, mat, { front: 0.4, back: 0.78 });
    add(g, sphere(0.55, 24), mat, [0, HEAD_Y - 0.5, -0.3], [0, 0, 0], [1.15, 1.5, 0.55]);
    for (const s of [-1, 1]) {
      add(g, sphere(0.25, 20), mat, [s * 0.52, HEAD_Y - 0.4, -0.05], [0, 0, s * 0.1], [0.75, 1.9, 0.9]);
      for (let i = 0; i < 6; i++) {
        add(g, sphere(0.065, 12), mat, [s * 0.4, HEAD_Y - 0.25 - i * 0.12, 0.2]);
      }
      add(g, sphere(0.05, 10), clay(s > 0 ? 0x3aa6a0 : 0xd9673a, { rough: 0.3 }), [s * 0.4, HEAD_Y - 0.98, 0.2]);
      add(g, sphere(0.05, 10), clay(0xf2c14e, { rough: 0.3 }), [s * 0.4, HEAD_Y - 1.06, 0.2]);
    }
    add(g, sphere(0.24, 20), mat, [-0.2, HEAD_Y + 0.33, 0.32], [0, 0, 0.5], [1.4, 0.5, 0.7]);
    add(g, sphere(0.22, 20), mat, [0.22, HEAD_Y + 0.33, 0.32], [0, 0, -0.5], [1.3, 0.5, 0.7]);
  },
  spiky(g, mat) {
    hairCap(g, mat, { front: 0.38, back: 0.55, r: 1.06 });
    const cone = new THREE.ConeGeometry(0.11, 0.34, 10);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const tilt = 0.75;
      const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
      const m = add(g, cone, mat, [dir.x * 0.5, HEAD_Y + dir.y * 0.5 + 0.02, dir.z * 0.5]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize();
      const m = add(g, cone, mat, [dir.x * 0.52, HEAD_Y + dir.y * 0.52, dir.z * 0.52]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }
  },
};

const HOLD = {
  coffee: buildCoffeeCup,
  dino: buildDinoPlush,
  pizza: buildPizzaSlice,
};

function arm(g, side, { mat, pose = 'rest', hand = true }) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.38, 1.24, 0);
  g.add(pivot);
  add(pivot, capsule(0.115, 0.34), mat, [0, -0.22, 0]);
  if (hand) add(pivot, sphere(0.115, 14), SKIN(), [0, -0.47, 0]);
  if (pose === 'rest') pivot.rotation.set(0, 0, side * 0.18);
  if (pose === 'hold') pivot.rotation.set(-1.05, 0, -side * 0.45);
  if (pose === 'pocket') pivot.rotation.set(0.05, 0, side * 0.05);
  pivot.userData.live = true;
  pivot.userData.side = side;
  pivot.userData.restZ = pivot.rotation.z;
  return pivot;
}

export function buildCharacter(spec) {
  const g = new THREE.Group();
  const top = spec.topMat;
  const sleeve = spec.sleeveMat ?? top;
  // legs and shoes
  for (const s of [-1, 1]) {
    add(g, cyl(0.13, 0.12, 0.42, 16), spec.legMat, [s * 0.15, 0.42, 0]);
    if (spec.boots) {
      add(g, cyl(0.14, 0.14, 0.38, 16), spec.shoeMat, [s * 0.15, 0.25, 0]);
      add(g, rbox(0.27, 0.14, 0.38, 0.06), spec.shoeMat, [s * 0.15, 0.07, 0.05]);
    } else {
      add(g, rbox(0.27, 0.16, 0.38, 0.07), spec.shoeMat, [s * 0.15, 0.08, 0.05]);
    }
  }
  // hips and torso
  if (spec.skirtMat) {
    add(g, cyl(0.3, 0.44, 0.38, 24), spec.skirtMat, [0, 0.72, 0]);
  } else {
    add(g, rbox(0.58, 0.32, 0.44, 0.14), spec.legMat, [0, 0.72, 0]);
  }
  if (spec.coatMat) {
    add(g, cyl(0.34, 0.5, 0.75, 24), spec.coatMat, [0, 0.72, 0]);
  }
  add(g, rbox(0.72, 0.62, 0.5, 0.2), top, [0, 1.1, 0]);
  // neck pieces
  if (spec.collar === 'turtle') add(g, torus(0.17, 0.09), top, [0, 1.42, 0], [Math.PI / 2, 0, 0]);
  if (spec.collar === 'crew') add(g, torus(0.17, 0.05), top, [0, 1.41, 0], [Math.PI / 2, 0, 0]);
  if (spec.collar === 'shirt') {
    for (const s of [-1, 1]) add(g, rbox(0.16, 0.05, 0.14, 0.02), spec.shirtMat, [s * 0.1, 1.42, 0.2], [0.4, 0, -s * 0.5]);
    add(g, rbox(0.18, 0.2, 0.04, 0.02), spec.shirtMat, [0, 1.33, 0.25], [0, 0, Math.PI / 4]);
  }
  if (spec.extras) spec.extras(g);
  // arms
  const left = arm(g, -1, { mat: sleeve, pose: spec.leftPose ?? 'rest', hand: spec.leftPose !== 'pocket' });
  const right = arm(g, 1, { mat: sleeve, pose: spec.hold ? 'hold' : spec.rightPose ?? 'rest', hand: spec.rightPose !== 'pocket' });
  if (spec.hold) {
    const item = (HOLD[spec.hold] ?? spec.hold)();
    const hand = new THREE.Vector3(0, -0.47, 0);
    item.position.copy(hand).add(new THREE.Vector3(0, 0.02, 0.12));
    item.rotation.set(1.05, 0, 0);
    if (spec.holdTweak) spec.holdTweak(item);
    right.add(item);
  }
  // head
  add(g, sphere(HEAD_R, 40), SKIN(), [0, HEAD_Y, 0], [0, 0, 0], [1, 0.97, 0.95]);
  face(g, { brows: spec.brows, lashes: spec.lashes });
  HAIR[spec.hair](g, clay(spec.hairColor, { rough: 0.55 }));
  if (spec.hat) spec.hat(g);
  if (spec.hoops) {
    for (const s of [-1, 1]) add(g, torus(0.06, 0.014), GOLD(), [s * 0.55, HEAD_Y - 0.18, 0.05], [0, Math.PI / 2, 0]);
  }
  // The game waves the free arm when the player walks up.
  g.userData.waveArm = spec.hold ? left : right;
  return g;
}

function chefHat(g) {
  const white = clay(0xfbfaf6, { rough: 0.85 });
  const hat = new THREE.Group();
  hat.position.set(0, HEAD_Y + 0.42, -0.04);
  hat.rotation.x = -0.12;
  g.add(hat);
  add(hat, cyl(0.5, 0.48, 0.3, 32), white, [0, 0, 0]);
  add(hat, torus(0.5, 0.04), clay(0xe9e4d8, { rough: 0.85 }), [0, -0.13, 0], [Math.PI / 2, 0, 0]);
  add(hat, sphere(0.42, 28), white, [0, 0.36, 0], [0, 0, 0], [1.3, 0.75, 1.3]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(hat, sphere(0.24, 18), white, [Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4]);
  }
  add(hat, sphere(0.26, 18), white, [0, 0.55, 0]);
}

function stripedTowel() {
  return canvasTex(64, 64, (c, W, H) => {
    c.fillStyle = '#f4efe4';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#c42c34';
    for (const y of [10, 26, 42]) c.fillRect(0, y, W, 6);
  });
}

export const CHARACTERS = {
  rachel: () => buildCharacter({
    topMat: clay(0xffffff, { map: knitTex('#efe4cf', { size: 0.35 }) }),
    collar: 'turtle',
    skirtMat: clay(0xffffff, { map: plaidTex('#8a4a2a', [['#3a2418', 0.2, 18], ['#c9a24a', 0.55, 8], ['#6b1f1f', 0.8, 14]]) }),
    legMat: clay(0x3a2a26),
    shoeMat: clay(0x7a4a2a, { rough: 0.6 }),
    boots: true,
    hair: 'longLayered',
    hairColor: 0xb57f45,
    hoops: true,
    lashes: true,
    hold: 'coffee',
  }),
  ross: () => buildCharacter({
    topMat: clay(0xffffff, { map: knitTex('#8a2430', { size: 0.35 }) }),
    collar: 'crew',
    legMat: clay(0x3a3a40),
    shoeMat: clay(0x1c1c1c, { rough: 0.5 }),
    hair: 'shortMessy',
    hairColor: 0x2a1a14,
    brows: 0x2a1a14,
    hold: 'dino',
    holdTweak: (item) => { item.rotation.set(1.05, 0, 0.2); item.position.z += 0.05; },
  }),
  monica: () => buildCharacter({
    topMat: clay(0xffffff, { map: knitTex('#a8282f', { size: 0.35 }) }),
    collar: 'crew',
    legMat: clay(0xffffff, { map: denimTex('#4a6fa0') }),
    shoeMat: clay(0x1c1c1c, { rough: 0.5 }),
    hair: 'bob',
    hairColor: 0x1a1414,
    hoops: true,
    lashes: true,
    hat: chefHat,
    extras: (g) => {
      const apron = clay(0xf2ead8);
      add(g, rbox(0.56, 0.72, 0.05, 0.03), apron, [0, 0.82, 0.27]);
      add(g, rbox(0.4, 0.3, 0.05, 0.03), apron, [0, 1.2, 0.27]);
      add(g, rbox(0.74, 0.06, 0.52, 0.03), apron, [0, 1.0, 0]);
      add(g, rbox(0.14, 0.26, 0.03, 0.01), clay(0xffffff, { map: stripedTowel() }), [0.14, 0.75, 0.31]);
    },
  }),
  chandler: () => buildCharacter({
    topMat: clay(0xffffff, { map: argyleTex('#2d3f6a', '#c9b07a', '#e8e0cc') }),
    sleeveMat: clay(0x9cc0e6),
    shirtMat: clay(0x9cc0e6),
    collar: 'shirt',
    legMat: clay(0xcdb48a),
    shoeMat: clay(0x6b4128, { rough: 0.5 }),
    hair: 'swoop',
    hairColor: 0x6b4128,
    brows: 0x4a2c1c,
    leftPose: 'pocket',
  }),
  phoebe: () => buildCharacter({
    topMat: clay(0xffffff, { map: patchworkTex() }),
    coatMat: clay(0xffffff, { map: patchworkTex() }),
    collar: 'crew',
    legMat: clay(0x4a3a30),
    shoeMat: clay(0x7a4a2a, { rough: 0.6 }),
    boots: true,
    hair: 'braids',
    hairColor: 0xe9cf86,
    lashes: true,
    extras: (g) => {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.15 + (i / 8) * Math.PI * 0.7;
        add(g, sphere(0.035, 8), clay([0x3aa6a0, 0xd9673a, 0xf2c14e][i % 3], { rough: 0.3 }), [Math.cos(a) * 0.2, 1.38 - Math.sin(a) * 0.12, 0.26]);
      }
      const guitar = buildGuitar(0.36);
      guitar.position.set(-0.32, 0.62, 0.38);
      guitar.rotation.set(0.15, 0.2, -0.95);
      g.add(guitar);
    },
  }),
  joey: () => buildCharacter({
    topMat: clay(0x1c1c1f, { rough: 0.35 }),
    collar: null,
    legMat: clay(0xffffff, { map: denimTex('#7f9fc8') }),
    shoeMat: clay(0x161616, { rough: 0.45 }),
    hair: 'spiky',
    hairColor: 0x161214,
    brows: 0x161214,
    leftPose: 'pocket',
    extras: (g) => {
      add(g, rbox(0.3, 0.55, 0.04, 0.03), clay(0xf4f2ec), [0, 1.13, 0.25]);
      const leather = clay(0x222226, { rough: 0.3 });
      for (const s of [-1, 1]) {
        add(g, rbox(0.12, 0.42, 0.04, 0.02), leather, [s * 0.2, 1.25, 0.27], [0, 0, s * 0.35]);
        add(g, rbox(0.012, 0.5, 0.02, 0.005), clay(0xc0c0c0, { metal: 0.9, rough: 0.3 }), [s * 0.17, 1.05, 0.27]);
      }
    },
    hold: 'pizza',
    holdTweak: (item) => { item.rotation.set(0.6, 0, -0.4); item.position.z += 0.05; },
  }),
};
