import * as THREE from 'three';
import { add, rbox, sphere, cyl, capsule, torus, extrude, clay, SNOW, GLOW, GOLD, rng, canvasTex, seg } from './kit.js';
import { bow } from './houses.js';

function starShape(outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? inner : outer;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

export function buildTree() {
  const g = new THREE.Group();
  const pine = clay(0x1f6b3e, { rough: 0.85 });
  const r = rng(21);
  add(g, cyl(0.28, 0.36, 0.7, 16), clay(0x6b4329), [0, 0.35, 0]);
  const tiers = [
    { y: 0.55, R: 1.75, h: 1.5 },
    { y: 1.45, R: 1.45, h: 1.35 },
    { y: 2.25, R: 1.15, h: 1.2 },
    { y: 2.95, R: 0.85, h: 1.05 },
    { y: 3.55, R: 0.55, h: 0.95 },
  ];
  for (const { y, R, h } of tiers) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const rad = R * (1 - t) * (1 + 0.12 * Math.sin(t * Math.PI));
      pts.push(new THREE.Vector2(Math.max(rad, 0.001), t * h));
    }
    pts.unshift(new THREE.Vector2(0.001, 0.0));
    add(g, new THREE.LatheGeometry(pts, seg(40)), pine, [0, y, 0]);
    // scalloped rim
    const n = Math.round(R * 9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      add(g, sphere(R * 0.2, 14), pine, [Math.cos(a) * R * 0.92, y + 0.05, Math.sin(a) * R * 0.92], [0, 0, 0], [1, 0.75, 1]);
    }
    // snow band near the rim
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      const rr = R * 0.78;
      add(g, sphere(R * 0.17, 14), SNOW(), [Math.cos(a) * rr, y + h * 0.24, Math.sin(a) * rr], [0, -a, 0], [1.3, 0.55, 1]);
    }
    // snowballs
    for (let i = 0; i < 4; i++) {
      const a = r() * Math.PI * 2;
      const t = 0.35 + r() * 0.3;
      const rad = R * (1 - t) + 0.05;
      add(g, sphere(0.09 + r() * 0.05, 12), SNOW(), [Math.cos(a) * rad, y + t * h, Math.sin(a) * rad]);
    }
  }
  add(g, sphere(0.32, 16), SNOW(), [0, 4.45, 0], [0, 0, 0], [1, 0.6, 1]);
  const star = add(g, extrude(starShape(0.42, 0.18), 0.12, 0.06), clay(0xf2c230, { rough: 0.35, metal: 0.4, emissive: 0xffb020, ei: 0.35 }), [0, 4.95, 0]);
  star.name = 'star';
  star.userData.live = true;
  return g;
}

export function buildGift() {
  const g = new THREE.Group();
  const red = clay(0xa9242d, { rough: 0.7 });
  const ribbon = clay(0xdcc089, { rough: 0.5 });
  const S = 1.2;
  add(g, rbox(S, S * 0.9, S, 0.08), red, [0, S * 0.45, 0]);
  add(g, rbox(0.22, S * 0.92, S + 0.03, 0.03), ribbon, [0, S * 0.45, 0]);
  add(g, rbox(S + 0.03, S * 0.92, 0.22, 0.03), ribbon, [0, S * 0.45, 0]);
  bow(g, 0, S * 0.9 + 0.22, 0, 0.26, ribbon);
  // separate lid, leaning on the right
  const lid = new THREE.Group();
  lid.name = 'lid';
  lid.position.set(S * 0.95, S * 0.45, 0.2);
  lid.rotation.set(0.15, -0.3, -1.15);
  g.add(lid);
  add(lid, rbox(S + 0.1, 0.24, S + 0.1, 0.06), red);
  add(lid, rbox(0.22, 0.26, S + 0.13, 0.03), ribbon);
  add(lid, rbox(S + 0.13, 0.26, 0.22, 0.03), ribbon);
  bow(lid, 0, 0.3, 0, 0.18, ribbon);
  return g;
}

export function buildLamp() {
  const g = new THREE.Group();
  const iron = clay(0x1e1e22, { rough: 0.45, metal: 0.3 });
  add(g, rbox(0.55, 0.22, 0.55, 0.05), iron, [0, 0.11, 0]);
  add(g, rbox(0.42, 0.55, 0.42, 0.05), iron, [0, 0.48, 0]);
  add(g, cyl(0.17, 0.22, 0.25, 16), iron, [0, 0.88, 0]);
  add(g, cyl(0.075, 0.1, 2.3, 16), iron, [0, 2.15, 0]);
  for (let i = 0; i < 6; i++) {
    add(g, sphere(0.09, 10), iron, [0, 1.15 + i * 0.02, 0], [0, 0, 0], [1.2, 0.3, 1.2]);
  }
  add(g, rbox(0.9, 0.06, 0.06, 0.02), iron, [0, 3.0, 0]);
  for (const side of [-1, 1]) {
    add(g, torus(0.14, 0.025, Math.PI * 1.5), iron, [side * 0.3, 2.85, 0], [0, 0, side > 0 ? -0.5 : Math.PI + 0.5]);
    add(g, sphere(0.04, 8), iron, [side * 0.47, 3.0, 0]);
  }
  add(g, cyl(0.2, 0.14, 0.2, 6), iron, [0, 3.15, 0]);
  add(g, cyl(0.32, 0.24, 0.8, 6), clay(0xffc36b, { emissive: 0xffa640, ei: 2.2, rough: 0.4 }), [0, 3.65, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    add(g, rbox(0.04, 0.82, 0.04, 0.01), iron, [Math.cos(a) * 0.29, 3.65, Math.sin(a) * 0.29], [0, 0, (Math.cos(a) > 0 ? 1 : -1) * 0.08]);
  }
  add(g, cyl(0.42, 0.42, 0.08, 6), iron, [0, 4.08, 0]);
  add(g, new THREE.ConeGeometry(0.4, 0.4, 6), iron, [0, 4.32, 0]);
  add(g, sphere(0.06, 10), iron, [0, 4.58, 0]);
  add(g, sphere(0.42, 18), SNOW(), [0, 4.24, 0], [0, 0, 0], [1.15, 0.45, 1.15]);
  const light = new THREE.PointLight(0xffb45c, 6, 6, 1.6);
  light.position.set(0, 3.6, 0.4);
  g.add(light);
  // soft light pool on the ground
  const pool = canvasTex(256, 256, (c, W, H) => {
    const gr = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,190,120,0.55)');
    gr.addColorStop(1, 'rgba(255,190,120,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, W, H);
  });
  const poolMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.y = 0.01;
  g.add(poolMesh);
  return g;
}

export function buildCouch() {
  const g = new THREE.Group();
  const velvet = clay(0xc9621e, { rough: 0.9, sheen: 1 });
  const velvetDark = clay(0xb3561a, { rough: 0.9, sheen: 1 });
  const wood = clay(0x4a2c1c, { rough: 0.6 });
  add(g, rbox(3.6, 0.55, 1.3, 0.2), velvetDark, [0, 0.55, 0]);
  for (let i = 0; i < 3; i++) {
    add(g, rbox(1.02, 0.3, 1.05, 0.14), velvet, [-1.05 + i * 1.05, 0.95, 0.12]);
    add(g, rbox(1.02, 0.95, 0.38, 0.17), velvet, [-1.05 + i * 1.05, 1.42, -0.45], [-0.12, 0, 0]);
    add(g, sphere(0.05, 10), velvetDark, [-1.05 + i * 1.05, 1.55, -0.24]);
  }
  for (const side of [-1, 1]) {
    add(g, rbox(0.42, 0.95, 1.35, 0.2), velvet, [side * 1.92, 0.95, 0.02]);
    add(g, cyl(0.21, 0.21, 1.35, 20), velvet, [side * 1.92, 1.42, 0.02], [Math.PI / 2, 0, 0]);
    for (const z of [-0.5, 0.5]) {
      add(g, cyl(0.07, 0.04, 0.3, 12), wood, [side * 1.65, 0.15, z]);
    }
  }
  return g;
}

export function buildGuitar(scale = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const wood = clay(0xd9a04a, { rough: 0.45 });
  const dark = clay(0x4a2a18, { rough: 0.5 });
  add(g, cyl(0.42, 0.42, 0.22, 28), wood, [0, 0.45, 0], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.32, 0.32, 0.22, 28), wood, [0, 0.98, 0], [Math.PI / 2, 0, 0]);
  add(g, cyl(0.12, 0.12, 0.05, 20), clay(0x2a1a10), [0, 0.8, 0.11], [Math.PI / 2, 0, 0]);
  add(g, rbox(0.4, 0.07, 0.06, 0.02), dark, [0, 0.4, 0.12]);
  add(g, rbox(0.13, 1.2, 0.08, 0.03), dark, [0, 1.75, 0.03]);
  add(g, rbox(0.22, 0.32, 0.08, 0.04), dark, [0, 2.45, 0.03]);
  for (let i = -1; i <= 1; i++) add(g, cyl(0.004, 0.004, 1.9, 4), clay(0xdedede, { metal: 0.8 }), [i * 0.03, 1.4, 0.13]);
  return g;
}

export function buildCoffeeCup() {
  const g = new THREE.Group();
  add(g, cyl(0.12, 0.09, 0.32, 20), clay(0xf5f1e8), [0, 0.16, 0]);
  add(g, cyl(0.125, 0.11, 0.13, 20), clay(0x8a5a36), [0, 0.15, 0]);
  add(g, cyl(0.13, 0.13, 0.05, 20), clay(0xf5f1e8), [0, 0.34, 0]);
  return g;
}

export function buildDinoPlush() {
  const g = new THREE.Group();
  const green = clay(0x5fae4e, { rough: 0.95 });
  add(g, sphere(0.2, 18), green, [0, 0, 0], [0, 0, 0], [1.3, 1, 1]);
  add(g, capsule(0.08, 0.22), green, [0.2, 0.2, 0], [0, 0, -0.5]);
  add(g, sphere(0.12, 16), green, [0.32, 0.36, 0], [0, 0, 0], [1.3, 1, 1]);
  add(g, new THREE.ConeGeometry(0.1, 0.35, 12), green, [-0.33, -0.05, 0], [0, 0, 1.5]);
  for (const z of [-0.1, 0.1]) {
    add(g, capsule(0.05, 0.06), green, [0.02, -0.19, z]);
    add(g, sphere(0.02, 8), clay(0x111111, { rough: 0.2 }), [0.4, 0.4, z * 0.6]);
  }
  for (let i = 0; i < 4; i++) {
    add(g, new THREE.ConeGeometry(0.04, 0.08, 8), clay(0x3f8a3a), [-0.15 + i * 0.12, 0.2 - Math.abs(i - 1.5) * 0.02, 0]);
  }
  return g;
}

export function buildPizzaSlice() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-0.2, 0.4);
  s.quadraticCurveTo(0, 0.46, 0.2, 0.4);
  s.closePath();
  add(g, extrude(s, 0.04, 0.015), clay(0xf2c14e), [0, 0, 0]);
  add(g, capsule(0.04, 0.36), clay(0xc98a3e), [0, 0.42, 0], [0, 0, Math.PI / 2]);
  for (const [x, y] of [[-0.06, 0.28], [0.07, 0.3], [0, 0.16]]) {
    add(g, cyl(0.045, 0.045, 0.02, 14), clay(0xc0392b), [x, y, 0.035], [Math.PI / 2, 0, 0]);
  }
  return g;
}

// Forest pine in the same style as the big tree, without decorations.
// Two shapes: 0 is tall and narrow, 1 is short and round.
export function buildPine(shape = 0) {
  const g = new THREE.Group();
  const pine = clay(shape ? 0x1d5a38 : 0x1a4f33, { rough: 0.9 });
  const r = rng(7 + shape);
  add(g, cyl(0.22, 0.3, 0.8, 10), clay(0x5a3826), [0, 0.4, 0]);
  const tiers = shape
    ? [{ y: 0.5, R: 1.8, h: 1.7 }, { y: 1.5, R: 1.35, h: 1.5 }, { y: 2.4, R: 0.85, h: 1.3 }]
    : [{ y: 0.55, R: 1.35, h: 1.8 }, { y: 1.65, R: 1.1, h: 1.7 }, { y: 2.7, R: 0.8, h: 1.5 }, { y: 3.6, R: 0.5, h: 1.25 }];
  for (const { y, R, h } of tiers) {
    const pts = [new THREE.Vector2(0.001, 0)];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(new THREE.Vector2(Math.max(R * (1 - t) * (1 + 0.14 * Math.sin(t * Math.PI)), 0.001), t * h));
    }
    add(g, new THREE.LatheGeometry(pts, seg(20)), pine, [0, y, 0]);
    const n = Math.max(5, Math.round(R * 5));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.3;
      add(g, sphere(R * 0.24, 10), pine, [Math.cos(a) * R * 0.88, y + 0.06, Math.sin(a) * R * 0.88], [0, 0, 0], [1, 0.7, 1]);
      add(g, sphere(R * 0.2, 10), SNOW(), [Math.cos(a + 0.3) * R * 0.66, y + h * 0.3, Math.sin(a + 0.3) * R * 0.66], [0, -a, 0], [1.3, 0.5, 1]);
    }
  }
  const top = tiers[tiers.length - 1];
  add(g, sphere(top.R * 0.55, 12), SNOW(), [0, top.y + top.h * 0.72, 0], [0, 0, 0], [1, 0.8, 1]);
  return g;
}

// Entrance arch over the path into the village. Posts sit at x = -2.9 and 2.9.
export function buildArch() {
  const g = new THREE.Group();
  const wood = clay(0x7a4a2c, { rough: 0.75 });
  const darkWood = clay(0x5a3420, { rough: 0.8 });
  const pine = clay(0x1d5a38, { rough: 0.9 });
  for (const x of [-2.9, 2.9]) {
    add(g, rbox(0.62, 0.4, 0.62, 0.12), darkWood, [x, 0.2, 0]);
    add(g, rbox(0.42, 4.0, 0.42, 0.12), wood, [x, 2.2, 0]);
    add(g, sphere(0.32, 14), SNOW(), [x, 4.62, 0], [0, 0, 0], [1.2, 0.55, 1.2]);
    // hanging lantern
    const lx = x - Math.sign(x) * 0.55;
    add(g, rbox(0.06, 0.35, 0.06, 0.02), darkWood, [lx, 3.55, 0.12]);
    add(g, rbox(0.34, 0.44, 0.34, 0.08), clay(0x1e1e22, { rough: 0.45, metal: 0.3 }), [lx, 3.15, 0.12]);
    add(g, rbox(0.24, 0.3, 0.36, 0.05), GLOW(), [lx, 3.15, 0.12]);
    add(g, rbox(0.36, 0.3, 0.24, 0.05), GLOW(), [lx, 3.15, 0.12]);
  }
  add(g, rbox(6.7, 0.42, 0.5, 0.14), wood, [0, 4.2, 0]);
  add(g, rbox(6.3, 0.2, 0.36, 0.08), darkWood, [0, 3.85, 0]);
  // snow along the beam
  for (let i = 0; i < 11; i++) {
    const x = -3.1 + i * 0.62;
    add(g, sphere(0.34, 14), SNOW(), [x, 4.48, 0], [0, 0, 0], [1.1, 0.5, 1.05]);
  }
  // sagging garland with bulbs
  const bulbs = [0xffcf70, 0xd94c3d, 0xf2c14e, 0x3b8fd1];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = -2.7 + t * 5.4;
    const y = 3.8 - Math.sin(t * Math.PI) * 0.45;
    add(g, sphere(0.2, 12), pine, [x, y, 0.22], [0, 0, 0], [1.2, 0.9, 0.9]);
    if (i % 2 === 0) {
      const col = bulbs[(i / 2) % bulbs.length];
      add(g, sphere(0.07, 8), clay(col, { emissive: col, ei: 1.8, rough: 0.3 }), [x, y - 0.17, 0.34]);
    }
  }
  // wreath with a bow in the middle
  const wreathY = 4.2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(g, sphere(0.15, 10), pine, [Math.cos(a) * 0.42, wreathY + Math.sin(a) * 0.42, 0.34]);
  }
  bow(g, 0, wreathY - 0.38, 0.46, 0.14, clay(0xc42c34, { rough: 0.5 }));
  return g;
}

export const PROP_BUILDERS = {
  tree: buildTree,
  gift: buildGift,
  lamp: buildLamp,
  couch: buildCouch,
};

export { GLOW, GOLD };
