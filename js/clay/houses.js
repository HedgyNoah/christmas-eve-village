import * as THREE from 'three';
import {
  add, rbox, sphere, cyl, capsule, torus, extrude, archShape, clay, SNOW, GLOW, GOLD,
  blockTex, shingleTex, signTex, signPlane, roundRect, rng,
} from './kit.js';
import { buildGuitar } from './props.js';

// Shared pieces. Every house faces +Z, sits on y = 0 and is centered on x.

function gableBody(w, h, gable, d, mat) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(0, h + gable);
  s.lineTo(-w / 2, h);
  s.closePath();
  return new THREE.Mesh(extrude(s, d, 0.1), mat);
}

function snowLumps(parent, from, to, count, rMin, rMax, seed) {
  const r = rng(seed);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = new THREE.Vector3().lerpVectors(from, to, t);
    const rad = rMin + r() * (rMax - rMin);
    add(parent, sphere(rad, 16), SNOW(), [p.x, p.y - rad * 0.25, p.z], [0, 0, 0], [1.15, 0.8, 1.15]);
  }
}

function gableRoof(g, { w, h, gable, d, roofMat, over = 0.45, seed = 1 }) {
  const half = w / 2;
  const a = Math.atan2(gable, half);
  const L = Math.hypot(half, gable) + over;
  const t = 0.24;
  for (const side of [-1, 1]) {
    const nx = Math.sin(a) * side;
    const ny = Math.cos(a);
    const dx = Math.cos(a) * side;
    const dy = -Math.sin(a);
    const cx = (half / 2) * side + dx * (over / 2) + nx * (t / 2 + 0.06);
    const cy = h + gable / 2 + dy * (over / 2) + ny * (t / 2 + 0.06);
    add(g, rbox(L, t, d + 0.6, 0.08), roofMat, [cx, cy, 0], [0, 0, -a * side]);
    // thick snow slab
    add(g, rbox(L + 0.1, 0.34, d + 0.75, 0.16), SNOW(), [cx + nx * 0.26, cy + ny * 0.26, 0], [0, 0, -a * side]);
    // puffy snow lip along the front edge of the roof
    const front = d / 2 + 0.4;
    const lipFrom = new THREE.Vector3(side * 0.02, h + gable + 0.35, front);
    const lipTo = new THREE.Vector3(side * (half + over * Math.cos(a)), h - over * Math.sin(a) + 0.25, front);
    snowLumps(g, lipFrom, lipTo, 9, 0.2, 0.3, seed + (side > 0 ? 7 : 0));
    // drips along the eave
    const ex = side * (half + over * Math.cos(a) + 0.05);
    const ey = h - over * Math.sin(a) + 0.12;
    snowLumps(g, new THREE.Vector3(ex, ey, -d / 2 - 0.3), new THREE.Vector3(ex, ey, d / 2 + 0.3), 10, 0.16, 0.26, seed + 3);
  }
  add(g, capsule(0.26, d + 0.6), SNOW(), [0, h + gable + 0.32, 0], [Math.PI / 2, 0, 0]);
}

function chimney(g, x, y, z, brickMat, h = 1.5) {
  add(g, rbox(0.75, h, 0.75, 0.06), brickMat, [x, y + h / 2, z]);
  add(g, rbox(0.92, 0.2, 0.92, 0.06), clay(0x7a3b2e), [x, y + h, z]);
  add(g, sphere(0.36, 18), SNOW(), [x, y + h + 0.14, z], [0, 0, 0], [1.3, 0.55, 1.3]);
  const smoke = clay(0xdfe6f2, { opacity: 0.55, rough: 1 });
  [[0.0, 0.55, 0.28], [0.18, 1.0, 0.34], [-0.05, 1.5, 0.4]].forEach(([dx, dy, r]) => {
    const puff = add(g, sphere(r, 16), smoke, [x + dx, y + h + dy, z]);
    puff.castShadow = false;
    puff.name = 'smoke';
    puff.userData.live = true;
  });
}

function windowUnit(g, { x, y, z, w = 0.9, h = 1.1, trim, arched = false, mullions = true, sill = true, glow = GLOW() }) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  g.add(grp);
  if (arched) {
    add(grp, extrude(archShape(w + 0.24, h + 0.12), 0.12, 0.05), trim, [0, -0.06, 0]);
    add(grp, extrude(archShape(w, h), 0.06, 0.02), glow, [0, 0, 0.09]);
  } else {
    add(grp, rbox(w + 0.24, h + 0.24, 0.16, 0.06), trim, [0, h / 2, 0]);
    add(grp, rbox(w, h, 0.08, 0.03), glow, [0, h / 2, 0.06]);
  }
  if (mullions) {
    add(grp, rbox(0.07, h, 0.06, 0.02), trim, [0, h / 2, 0.12]);
    add(grp, rbox(w, 0.07, 0.06, 0.02), trim, [0, h * (arched ? 0.42 : 0.5), 0.12]);
  }
  if (sill) {
    add(grp, rbox(w + 0.4, 0.12, 0.3, 0.04), trim, [0, -0.06, 0.12]);
    add(grp, rbox(w + 0.36, 0.14, 0.28, 0.07), SNOW(), [0, 0.05, 0.16]);
  }
  return grp;
}

function door(g, { x, y = 0, z, w = 0.95, h = 1.7, color, frame, arched = true, knob = true }) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  g.add(grp);
  const shape = arched ? archShape(w, h) : (() => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    return s;
  })();
  if (frame) {
    const fs = arched ? archShape(w + 0.3, h + 0.15) : null;
    if (fs) add(grp, extrude(fs, 0.1, 0.05), frame, [0, 0, -0.02]);
    else add(grp, rbox(w + 0.3, h + 0.15, 0.12, 0.05), frame, [0, (h + 0.15) / 2, -0.02]);
  }
  add(grp, extrude(shape, 0.12, 0.04), color, [0, 0, 0.06]);
  const panel = clay(new THREE.Color(color.color).multiplyScalar(0.8).getHex());
  add(grp, rbox(w * 0.32, h * 0.3, 0.05, 0.03), panel, [-w * 0.2, h * 0.25, 0.16]);
  add(grp, rbox(w * 0.32, h * 0.3, 0.05, 0.03), panel, [w * 0.2, h * 0.25, 0.16]);
  if (knob) add(grp, sphere(0.06, 12), GOLD(), [w * 0.34, h * 0.45, 0.2]);
  return grp;
}

function baseSnow(g, w, d, seed) {
  const r = rng(seed);
  add(g, rbox(w + 0.5, 0.18, d + 0.5, 0.09), SNOW(), [0, 0.07, 0]);
  for (const sx of [-1, 1]) {
    add(g, sphere(0.42 + r() * 0.15, 18), SNOW(), [sx * (w / 2 + 0.05), 0.12, d / 2 + 0.25], [0, 0, 0], [1.4, 0.65, 1]);
  }
}

function pottedShrub(g, x, z) {
  add(g, cyl(0.24, 0.18, 0.34, 18), clay(0xb4643a), [x, 0.33, z]);
  add(g, sphere(0.3, 18), clay(0x2f6b3c), [x, 0.66, z]);
  add(g, sphere(0.18, 14), SNOW(), [x, 0.86, z], [0, 0, 0], [1.3, 0.5, 1.3]);
}

function numberPlate(g, text, x, y, z, color = '#e2b04a', bg = null) {
  const tex = signTex(256, 160, (c, W, H) => {
    if (bg) {
      c.fillStyle = bg;
      roundRect(c, 10, 10, W - 20, H - 20, 18);
      c.fill();
    }
    c.fillStyle = color;
    c.font = 'bold 120px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, W / 2, H / 2 + 6);
  });
  signPlane(g, tex, 0.42, 0.26, [x, y, z]);
}

function wreath(g, x, y, z, r = 0.32) {
  add(g, torus(r, r * 0.32), clay(0x2d6b3a), [x, y, z]);
  const rr = rng(4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(g, sphere(0.045, 10), clay(i % 2 ? 0xd23a3a : 0xf2c14e, { rough: 0.4 }), [x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.1 + rr() * 0.02]);
  }
  bow(g, x, y - r * 0.85, z + 0.1, 0.13, clay(0xc42c34, { rough: 0.5 }));
}

export function bow(g, x, y, z, s, mat) {
  for (const side of [-1, 1]) {
    add(g, torus(s, s * 0.38), mat, [x + side * s * 0.95, y, z], [0, side * 0.35, side * 0.3], [1, 0.75, 0.6]);
    add(g, rbox(s * 0.45, s * 1.5, s * 0.2, s * 0.08), mat, [x + side * s * 0.45, y - s * 1.1, z], [0, 0, side * 0.35]);
  }
  add(g, sphere(s * 0.42, 14), mat, [x, y, z + s * 0.1]);
}

function glowWindowInterior(g, x, y, z, w, h) {
  add(g, rbox(w, h, 0.06, 0.02), GLOW(), [x, y, z]);
}

// 01 Apartment 20: lavender brick, purple door with the gold peephole frame.
export function buildApt20() {
  const g = new THREE.Group();
  const W = 3.4, H = 3.6, GA = 1.7, D = 3.0;
  const brick = clay(0xffffff, { map: blockTex('#9a7cc4', '#6f5a8f', { seed: 2, size: 1.4 }) });
  const trim = clay(0x2f8a8a);
  g.add(Object.assign(gableBody(W, H, GA, D, brick), { castShadow: true, receiveShadow: true }));
  gableRoof(g, { w: W, h: H, gable: GA, d: D, roofMat: clay(0x6a4c8c), seed: 10 });
  chimney(g, -0.9, H + 0.6, -0.5, clay(0xffffff, { map: blockTex('#b0523c', '#6e3328', { seed: 9, size: 0.9 }) }));
  baseSnow(g, W, D, 3);
  const fz = D / 2 + 0.1;
  door(g, { x: 0, z: fz, w: 1.0, h: 1.85, color: clay(0x7b4fa8), frame: clay(0x2f8a8a) });
  // ornate gold peephole frame
  const goldFrame = clay(0xf2c230, { rough: 0.35, metal: 0.3 });
  add(g, rbox(0.42, 0.5, 0.06, 0.03), clay(0x5c3a80), [0, 1.2, fz + 0.24]);
  add(g, torus(0.2, 0.045), goldFrame, [0, 1.2, fz + 0.27], [0, 0, 0], [1, 1.25, 1]);
  for (const [dx, dy] of [[-0.2, 0.26], [0.2, 0.26], [-0.2, -0.26], [0.2, -0.26], [0, 0.32], [0, -0.32]]) {
    add(g, sphere(0.05, 10), goldFrame, [dx, 1.2 + dy, fz + 0.27]);
  }
  numberPlate(g, '20', 0, 0.55, fz + 0.24, '#e8c45a');
  wreath(g, 0, 2.45, fz + 0.12);
  windowUnit(g, { x: -1.15, y: 1.0, z: fz, w: 0.62, h: 1.0, trim });
  windowUnit(g, { x: 1.15, y: 1.0, z: fz, w: 0.62, h: 1.0, trim });
  windowUnit(g, { x: 0, y: 3.15, z: fz - 0.05, w: 0.7, h: 0.9, trim });
  pottedShrub(g, -1.25, fz + 0.45);
  pottedShrub(g, 1.25, fz + 0.45);
  return g;
}

function centralPerkTexture() {
  return signTex(1024, 360, (c, W, H) => {
    c.fillStyle = '#1f5a3a';
    roundRect(c, 8, 8, W - 16, H - 16, 40);
    c.fill();
    c.lineWidth = 10;
    c.strokeStyle = '#e8d9a8';
    roundRect(c, 24, 24, W - 48, H - 48, 30);
    c.stroke();
    // white oval behind the words
    c.fillStyle = '#fbf6e8';
    c.beginPath();
    c.ellipse(W / 2, H / 2 + 6, 320, 146, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1f5a3a';
    c.beginPath();
    c.ellipse(W / 2, H / 2 + 6, 306, 132, 0, 0, Math.PI * 2);
    c.fill();
    // CENTRAL arched
    const word = 'CENTRAL';
    c.font = 'bold 84px Georgia, "Times New Roman", serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const arc = 0.55;
    for (let i = 0; i < word.length; i++) {
      const t = (i / (word.length - 1) - 0.5) * arc;
      const R = 520;
      const x = W / 2 + Math.sin(t) * R;
      const y = H / 2 + R - Math.cos(t) * R - 50;
      c.save();
      c.translate(x, y);
      c.rotate(t);
      c.lineWidth = 12;
      c.strokeStyle = '#fbf6e8';
      c.strokeText(word[i], 0, 0);
      c.fillStyle = '#c9252f';
      c.fillText(word[i], 0, 0);
      c.restore();
    }
    c.font = 'bold 108px Georgia, "Times New Roman", serif';
    c.lineWidth = 10;
    c.strokeStyle = '#123a25';
    c.strokeText('PERK', W / 2, H / 2 + 62);
    c.fillStyle = '#fbf6e8';
    c.fillText('PERK', W / 2, H / 2 + 62);
    // coffee cups
    for (const cx of [140, W - 140]) {
      c.fillStyle = '#fbf6e8';
      c.beginPath();
      c.ellipse(cx, H / 2 + 70, 70, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(cx - 52, H / 2 - 5);
      c.lineTo(cx + 52, H / 2 - 5);
      c.quadraticCurveTo(cx + 48, H / 2 + 62, cx, H / 2 + 62);
      c.quadraticCurveTo(cx - 48, H / 2 + 62, cx - 52, H / 2 - 5);
      c.fill();
      c.lineWidth = 12;
      c.strokeStyle = '#fbf6e8';
      c.beginPath();
      c.arc(cx + 56, H / 2 + 18, 18, -Math.PI / 2, Math.PI / 2);
      c.stroke();
      c.fillStyle = '#6b3d22';
      c.beginPath();
      c.ellipse(cx, H / 2 - 5, 50, 9, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(251,246,232,0.8)';
      c.lineWidth = 7;
      for (const dx of [-18, 8]) {
        c.beginPath();
        c.moveTo(cx + dx, H / 2 - 22);
        c.bezierCurveTo(cx + dx - 14, H / 2 - 42, cx + dx + 14, H / 2 - 56, cx + dx, H / 2 - 78);
        c.stroke();
      }
    }
  });
}

// 02 Coffeehouse with the Central Perk sign.
export function buildCoffeehouse() {
  const g = new THREE.Group();
  const W = 3.6, H = 3.5, GA = 1.6, D = 3.0;
  const brick = clay(0xffffff, { map: blockTex('#b4503a', '#6b2f24', { seed: 5, size: 1.3 }) });
  const green = clay(0x1f6b45);
  const dark = clay(0x183f2c);
  g.add(Object.assign(gableBody(W, H, GA, D, brick), { castShadow: true, receiveShadow: true }));
  gableRoof(g, { w: W, h: H, gable: GA, d: D, roofMat: clay(0x7a3b2e), seed: 20 });
  chimney(g, -1.0, H + 0.5, -0.4, brick);
  baseSnow(g, W, D, 5);
  const fz = D / 2 + 0.1;
  windowUnit(g, { x: 0, y: 3.55, z: fz - 0.05, w: 0.7, h: 0.85, trim: clay(0x4a2a1e), arched: true });
  // sign board + lamps
  add(g, rbox(3.3, 1.15, 0.16, 0.08), dark, [0, 2.7, fz + 0.05]);
  signPlane(g, centralPerkTexture(), 3.2, 1.12, [0, 2.7, fz + 0.15], { emissive: 0.12 });
  for (const lx of [-1.0, 0, 1.0]) {
    add(g, capsule(0.03, 0.25), clay(0x222222), [lx, 3.42, fz + 0.2], [0.6, 0, 0]);
    add(g, cyl(0.06, 0.17, 0.16, 16), clay(0x1d1d1d, { rough: 0.4 }), [lx, 3.36, fz + 0.38]);
    add(g, sphere(0.07, 10), GLOW(), [lx, 3.28, fz + 0.38]);
  }
  // scalloped awning
  add(g, rbox(3.5, 0.14, 0.95, 0.05), green, [0, 2.02, fz + 0.4], [0.32, 0, 0]);
  for (let i = 0; i < 9; i++) {
    add(g, cyl(0.2, 0.2, 0.12, 16, ), green, [-1.6 + i * 0.4, 1.84, fz + 0.84], [Math.PI / 2, 0, 0], [1, 1, 1]);
  }
  add(g, rbox(3.5, 0.14, 0.1, 0.04), clay(0xe9dfc4), [0, 1.9, fz + 0.86]);
  // shop window
  add(g, rbox(2.2, 1.45, 0.18, 0.06), dark, [0.55, 0.95, fz]);
  glowWindowInterior(g, 0.55, 0.98, fz + 0.115, 2.0, 1.25);
  const steel = clay(0xb8bcc4, { rough: 0.3, metal: 0.8 });
  add(g, rbox(0.55, 0.45, 0.25, 0.05), steel, [0.0, 0.95, fz + 0.2]);
  add(g, rbox(0.4, 0.1, 0.2, 0.03), clay(0x222222), [0.0, 1.22, fz + 0.2]);
  [0xd94c3d, 0xf2c14e, 0x3b8fd1, 0x2f8a5a].forEach((col, i) => {
    add(g, cyl(0.07, 0.06, 0.14, 14), clay(col), [0.45 + i * 0.2, 0.42, fz + 0.2]);
  });
  add(g, cyl(0.04, 0.04, 0.3, 10), clay(0xe0d6c4), [1.15, 0.55, fz + 0.2]);
  add(g, cyl(0.22, 0.22, 0.04, 20), clay(0xe0d6c4), [1.15, 0.72, fz + 0.2]);
  add(g, sphere(0.2, 18), clay(0xd99a3e), [1.15, 0.78, fz + 0.2], [0, 0, 0], [1, 0.5, 1]);
  add(g, new THREE.SphereGeometry(0.24, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), clay(0xffffff, { opacity: 0.35, rough: 0.1 }), [1.15, 0.74, fz + 0.2]);
  add(g, rbox(0.06, 1.3, 0.06, 0.02), dark, [0.55, 0.98, fz + 0.3]);
  // door
  door(g, { x: -1.15, z: fz, w: 0.78, h: 1.7, color: green, frame: dark, arched: false });
  add(g, rbox(0.5, 0.55, 0.05, 0.03), GLOW(), [-1.15, 1.3, fz + 0.22]);
  return g;
}

// 03 Apartment 19: tan stone, foosball table in the window, chick and duck.
export function buildApt19() {
  const g = new THREE.Group();
  const W = 3.4, H = 3.6, GA = 1.6, D = 3.0;
  const stone = clay(0xffffff, { map: blockTex('#cbb08a', '#8d7658', { seed: 7, size: 1.7, rows: 6, cols: 3 }) });
  g.add(Object.assign(gableBody(W, H, GA, D, stone), { castShadow: true, receiveShadow: true }));
  gableRoof(g, { w: W, h: H, gable: GA, d: D, roofMat: clay(0x6b4a33), seed: 30 });
  chimney(g, 0.9, H + 0.6, -0.5, clay(0xffffff, { map: blockTex('#a5503a', '#6e3328', { seed: 8, size: 0.9 }) }));
  baseSnow(g, W, D, 7);
  const fz = D / 2 + 0.1;
  const wood = clay(0x4a2e1f);
  windowUnit(g, { x: 0, y: 3.15, z: fz - 0.05, w: 0.7, h: 0.85, trim: wood });
  door(g, { x: -0.85, z: fz, w: 1.0, h: 1.95, color: clay(0x5a3522), frame: clay(0x3b2418), arched: false });
  numberPlate(g, '19', -0.85, 1.55, fz + 0.24, '#e8c45a');
  signPlane(g, signTex(128, 128, (c) => {
    c.fillStyle = '#fbfaf3';
    c.fillRect(6, 6, 116, 116);
    c.strokeStyle = '#9a9a9a';
    c.lineWidth = 5;
    for (let y = 34; y < 110; y += 20) { c.beginPath(); c.moveTo(20, y); c.lineTo(108 - (y % 3) * 8, y); c.stroke(); }
    c.fillStyle = '#d23a3a';
    c.beginPath(); c.arc(64, 18, 8, 0, Math.PI * 2); c.fill();
  }), 0.34, 0.34, [-0.85, 1.05, fz + 0.24]);
  // big window with foosball table
  add(g, rbox(1.45, 1.45, 0.18, 0.06), wood, [0.85, 1.25, fz]);
  glowWindowInterior(g, 0.85, 1.25, fz + 0.115, 1.25, 1.25);
  add(g, rbox(0.9, 0.12, 0.45, 0.04), clay(0x2f8a4a), [0.85, 0.95, fz + 0.2]);
  add(g, rbox(0.95, 0.18, 0.5, 0.04), clay(0x8a5a32), [0.85, 0.85, fz + 0.18]);
  for (let i = 0; i < 4; i++) {
    add(g, cyl(0.015, 0.015, 1.1, 8), clay(0xc0c0c0, { metal: 0.8, rough: 0.3 }), [0.85, 1.03, fz + 0.06 + i * 0.09], [0, 0, Math.PI / 2]);
  }
  add(g, rbox(0.05, 1.25, 0.06, 0.02), wood, [0.85, 1.25, fz + 0.32]);
  add(g, rbox(1.25, 0.05, 0.06, 0.02), wood, [0.85, 1.55, fz + 0.32]);
  add(g, rbox(1.7, 0.12, 0.3, 0.04), wood, [0.85, 0.5, fz + 0.14]);
  add(g, rbox(1.66, 0.14, 0.28, 0.07), SNOW(), [0.85, 0.6, fz + 0.18]);
  // chick and duck
  const chick = new THREE.Group();
  chick.position.set(-0.2, 0.15, fz + 0.55);
  g.add(chick);
  add(chick, sphere(0.16, 16), clay(0xf6d23a), [0, 0.14, 0], [0, 0, 0], [1, 0.9, 1.1]);
  add(chick, sphere(0.11, 16), clay(0xf6d23a), [0, 0.33, 0.06]);
  add(chick, new THREE.ConeGeometry(0.04, 0.09, 10), clay(0xf08a2a), [0, 0.32, 0.18], [Math.PI / 2, 0, 0]);
  for (const ex of [-0.05, 0.05]) add(chick, sphere(0.018, 8), clay(0x111111, { rough: 0.2 }), [ex, 0.36, 0.15]);
  const duck = new THREE.Group();
  duck.position.set(0.45, 0.15, fz + 0.6);
  g.add(duck);
  add(duck, sphere(0.22, 18), clay(0xf7f7f2), [0, 0.2, 0], [0, 0, 0], [1, 0.85, 1.3]);
  add(duck, capsule(0.08, 0.2), clay(0xf7f7f2), [0, 0.42, 0.12], [0.3, 0, 0]);
  add(duck, sphere(0.13, 16), clay(0xf7f7f2), [0, 0.6, 0.18]);
  add(duck, rbox(0.12, 0.05, 0.14, 0.02), clay(0xf08a2a), [0, 0.58, 0.33]);
  for (const ex of [-0.06, 0.06]) add(duck, sphere(0.02, 8), clay(0x111111, { rough: 0.2 }), [ex, 0.64, 0.29]);
  return g;
}

function museumNameTexture() {
  return signTex(768, 300, (c, W, H) => {
    c.fillStyle = '#efe3c8';
    roundRect(c, 6, 6, W - 12, H - 12, 16);
    c.fill();
    c.strokeStyle = '#8a7a5c';
    c.lineWidth = 8;
    roundRect(c, 20, 20, W - 40, H - 40, 10);
    c.stroke();
    c.fillStyle = '#4a3c2a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 62px Georgia, serif';
    c.fillText('NEW YORK', W / 2, 80);
    c.font = 'bold 54px Georgia, serif';
    c.fillText('· NATURAL HISTORY ·', W / 2, 152);
    c.fillText('MUSEUM', W / 2, 222);
  });
}

function dinoReliefTexture() {
  return signTex(640, 260, (c, W, H) => {
    c.strokeStyle = '#efe6d2';
    c.fillStyle = '#efe6d2';
    c.lineCap = 'round';
    c.lineWidth = 12;
    // spine
    c.beginPath();
    c.moveTo(70, 170);
    c.quadraticCurveTo(200, 70, 330, 110);
    c.quadraticCurveTo(470, 150, 600, 120);
    c.stroke();
    // ribs
    c.lineWidth = 8;
    for (let i = 0; i < 8; i++) {
      const x = 220 + i * 22;
      c.beginPath();
      c.moveTo(x, 100 + i * 2);
      c.quadraticCurveTo(x + 12, 150, x - 4, 180);
      c.stroke();
    }
    // skull
    c.beginPath();
    c.ellipse(80, 150, 52, 30, -0.4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b9a988';
    c.beginPath();
    c.arc(78, 138, 9, 0, Math.PI * 2);
    c.fill();
    // legs
    c.lineWidth = 12;
    for (const lx of [260, 380]) {
      c.beginPath();
      c.moveTo(lx, 130);
      c.lineTo(lx - 20, 200);
      c.lineTo(lx + 5, 245);
      c.stroke();
    }
  });
}

function buildRex(scale = 1, mat = clay(0xd9cfb8)) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  add(g, sphere(0.35, 20), mat, [0, 0.75, 0], [0, 0, 0.3], [1.3, 1, 0.9]);
  add(g, capsule(0.14, 0.35), mat, [0.3, 1.05, 0], [0, 0, -0.7]);
  add(g, rbox(0.5, 0.3, 0.32, 0.12), mat, [0.55, 1.3, 0]);
  add(g, new THREE.ConeGeometry(0.2, 0.9, 14), mat, [-0.6, 0.6, 0], [0, 0, 1.25]);
  for (const z of [-0.15, 0.15]) {
    add(g, capsule(0.1, 0.3), mat, [-0.05, 0.35, z], [0, 0, -0.2]);
    add(g, rbox(0.25, 0.08, 0.14, 0.03), mat, [0.02, 0.06, z]);
    add(g, capsule(0.04, 0.12), mat, [0.3, 0.85, z], [0, 0, -1.2]);
  }
  add(g, sphere(0.035, 8), clay(0x222222), [0.7, 1.38, 0.13]);
  return g;
}

// 04 Museum: columns, carved name, dinosaur relief and T-rex statue.
export function buildMuseum() {
  const g = new THREE.Group();
  const W = 3.8, H = 3.0, D = 3.0;
  const stoneTex = blockTex('#e7dcc6', '#b9ab90', { seed: 12, size: 2.2, rows: 6, cols: 3, jitter: 0.05 });
  const stone = clay(0xffffff, { map: stoneTex });
  const plain = clay(0xece2cc);
  add(g, rbox(W, H, D, 0.1), stone, [0, H / 2 + 0.3, -0.1]);
  // pediment
  const ped = new THREE.Shape();
  ped.moveTo(-W / 2 - 0.25, 0);
  ped.lineTo(W / 2 + 0.25, 0);
  ped.lineTo(0, 1.25);
  ped.closePath();
  add(g, rbox(W + 0.6, 0.25, D + 0.3, 0.08), plain, [0, H + 0.42, 0.05]);
  add(g, extrude(ped, D + 0.2, 0.08), plain, [0, H + 0.55, 0.05]);
  signPlane(g, dinoReliefTexture(), 1.9, 0.75, [0, H + 0.93, D / 2 + 0.24]);
  add(g, rbox(2.1, 0.8, 0.04, 0.03), clay(0x8f7d5e), [0, H + 0.9, D / 2 + 0.2]);
  // snow on pediment edges
  for (const side of [-1, 1]) {
    snowLumps(g, new THREE.Vector3(0, H + 1.95, D / 2 + 0.2), new THREE.Vector3(side * (W / 2 + 0.4), H + 0.72, D / 2 + 0.2), 8, 0.18, 0.26, 40 + side);
    add(g, rbox(2.3, 0.22, D + 0.4, 0.1), SNOW(), [side * 1.05, H + 1.3, 0.05], [0, 0, -side * 0.6]);
  }
  chimney(g, 1.1, H + 0.6, -0.8, clay(0xffffff, { map: blockTex('#a5503a', '#6e3328', { seed: 8, size: 0.9 }) }), 1.6);
  const fz = D / 2 + 0.1;
  // name panel
  signPlane(g, museumNameTexture(), 1.9, 0.74, [0, 2.62, fz + 0.44]);
  add(g, rbox(2.0, 0.82, 0.12, 0.04), plain, [0, 2.62, fz + 0.36]);
  // columns
  for (const cx of [-1.55, -0.95, 0.95, 1.55]) {
    add(g, rbox(0.5, 0.16, 0.5, 0.05), plain, [cx, 0.7, fz + 0.4]);
    add(g, cyl(0.17, 0.19, 2.05, 20), plain, [cx, 1.75, fz + 0.4]);
    add(g, rbox(0.5, 0.18, 0.5, 0.05), plain, [cx, 2.84, fz + 0.4]);
  }
  add(g, rbox(W + 0.2, 0.16, 0.6, 0.05), plain, [0, 3.0, fz + 0.4]);
  add(g, rbox(W + 0.1, 0.12, 0.55, 0.06), SNOW(), [0, 3.12, fz + 0.42]);
  // arched door
  add(g, extrude(archShape(1.15, 1.85), 0.12, 0.05), clay(0x5a3522), [0, 0.62, fz + 0.06]);
  add(g, extrude(archShape(0.95, 1.7), 0.06, 0.02), GLOW(), [0, 0.65, fz + 0.15]);
  add(g, rbox(0.05, 1.6, 0.05, 0.02), clay(0x5a3522), [0, 1.45, fz + 0.24]);
  add(g, rbox(0.95, 0.05, 0.05, 0.02), clay(0x5a3522), [0, 1.65, fz + 0.24]);
  // steps
  for (let i = 0; i < 3; i++) {
    add(g, rbox(W + 0.4 - i * 0.4, 0.2, 0.55, 0.05), plain, [0, 0.1 + i * 0.2, fz + 1.05 - i * 0.3]);
    add(g, rbox(W + 0.3 - i * 0.4, 0.07, 0.15, 0.035), SNOW(), [-0.2, 0.22 + i * 0.2, fz + 1.25 - i * 0.3]);
  }
  // T-rex statue on pedestal
  add(g, rbox(0.75, 0.45, 0.6, 0.06), plain, [1.25, 0.82, fz + 1.0]);
  const rex = buildRex(0.6);
  rex.position.set(1.15, 1.05, fz + 1.0);
  rex.rotation.y = -0.4;
  g.add(rex);
  add(g, rbox(3.8, 0.12, 1.6, 0.06), SNOW(), [0, 0.04, fz + 0.9]);
  return g;
}

// 05 Music house: brick townhouse, blue mansard roof, fire escape, guitar and cat.
export function buildMusicHouse() {
  const g = new THREE.Group();
  const W = 3.2, H = 4.2, D = 3.0;
  const brick = clay(0xffffff, { map: blockTex('#b25a45', '#6b3328', { seed: 15, size: 1.3 }) });
  const trimStone = clay(0xe2d3b5);
  add(g, rbox(W, H, D, 0.1), brick, [0, H / 2, 0]);
  baseSnow(g, W, D, 15);
  // mansard roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-W / 2 - 0.2, 0);
  roofShape.lineTo(W / 2 + 0.2, 0);
  roofShape.lineTo(W / 2 - 0.25, 1.2);
  roofShape.lineTo(-W / 2 + 0.25, 1.2);
  roofShape.closePath();
  const slate = clay(0xffffff, { map: shingleTex('#3b5aa0', { size: 0.9 }) });
  add(g, extrude(roofShape, D + 0.2, 0.08), slate, [0, H + 0.05, 0]);
  add(g, rbox(W + 0.6, 0.18, D + 0.6, 0.08), trimStone, [0, H + 0.02, 0]);
  add(g, rbox(W - 0.2, 0.32, D + 0.1, 0.16), SNOW(), [0, H + 1.38, 0]);
  snowLumps(g, new THREE.Vector3(-W / 2 - 0.3, H + 0.2, D / 2 + 0.3), new THREE.Vector3(W / 2 + 0.3, H + 0.2, D / 2 + 0.3), 12, 0.16, 0.24, 51);
  // dormer
  const dz = D / 2 - 0.05;
  add(g, rbox(1.0, 0.9, 0.7, 0.06), slate, [0, H + 0.75, dz]);
  const dRoof = new THREE.Shape();
  dRoof.moveTo(-0.65, 0); dRoof.lineTo(0.65, 0); dRoof.lineTo(0, 0.5); dRoof.closePath();
  add(g, extrude(dRoof, 0.8, 0.05), clay(0x2e4782), [0, H + 1.2, dz]);
  add(g, rbox(1.3, 0.2, 0.9, 0.1), SNOW(), [0, H + 1.6, dz], [0, 0, 0]);
  windowUnit(g, { x: 0, y: H + 0.4, z: dz + 0.36, w: 0.55, h: 0.65, trim: trimStone, arched: true, sill: false });
  chimney(g, 0.95, H + 0.9, -0.5, brick, 1.4);
  const fz = D / 2 + 0.05;
  // windows with flower boxes
  const flowerBox = (x, y) => {
    add(g, rbox(0.95, 0.24, 0.3, 0.05), clay(0x7a4a2a), [x, y, fz + 0.22]);
    const r = rng(Math.round(x * 100 + y * 10));
    for (let i = 0; i < 7; i++) {
      add(g, sphere(0.07 + r() * 0.04, 10), clay([0xe36aa0, 0xa56ad9, 0xf2a0c4, 0x6aa84f][i % 4]), [x - 0.4 + i * 0.13, y + 0.18, fz + 0.24 + r() * 0.08]);
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        add(g, sphere(0.07, 10), clay(0x4f8a3c), [x + side * 0.46, y - 0.12 - k * 0.14, fz + 0.32], [0, 0, 0], [1, 1.2, 0.7]);
      }
    }
  };
  windowUnit(g, { x: -0.9, y: 2.5, z: fz, w: 0.6, h: 0.95, trim: trimStone, sill: false });
  windowUnit(g, { x: 0.3, y: 2.5, z: fz, w: 0.6, h: 0.95, trim: trimStone, sill: false });
  windowUnit(g, { x: 0.95, y: 0.9, z: fz, w: 0.6, h: 0.95, trim: trimStone, sill: false });
  flowerBox(-0.9, 2.4);
  flowerBox(0.95, 0.8);
  // teal arched door with stone surround
  add(g, extrude(archShape(1.15, 2.0), 0.1, 0.05), trimStone, [-0.65, 0, fz + 0.04]);
  door(g, { x: -0.65, z: fz + 0.06, w: 0.85, h: 1.8, color: clay(0x2f7f86), frame: null });
  add(g, extrude(archShape(0.5, 0.35), 0.04, 0.01), GLOW(), [-0.65, 1.42, fz + 0.27]);
  // fire escape
  const iron = clay(0x1c1c1e, { rough: 0.5 });
  const fx = 0.65;
  add(g, rbox(1.4, 0.06, 0.6, 0.02), iron, [fx, 2.25, fz + 0.32]);
  for (let i = 0; i <= 7; i++) add(g, cyl(0.015, 0.015, 0.45, 6), iron, [fx - 0.7 + i * 0.2, 2.48, fz + 0.6]);
  add(g, rbox(1.4, 0.04, 0.04, 0.01), iron, [fx, 2.7, fz + 0.6]);
  const stair = (x0, y0, x1, y1, z) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    add(g, rbox(len, 0.05, 0.04, 0.01), iron, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, ang]);
    add(g, rbox(len, 0.05, 0.04, 0.01), iron, [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.3], [0, 0, ang]);
    for (let s = 1; s < 6; s++) {
      const t = s / 6;
      add(g, rbox(0.04, 0.03, 0.3, 0.01), iron, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z + 0.15]);
    }
  };
  stair(fx + 0.6, 2.25, fx - 0.1, 3.9, fz + 0.25);
  stair(fx - 0.3, 2.25, fx + 0.65, 1.0, fz + 0.25);
  add(g, rbox(1.3, 0.06, 0.5, 0.02), iron, [fx + 0.05, 3.9, fz + 0.32]);
  add(g, rbox(1.25, 0.06, 0.45, 0.03), SNOW(), [fx + 0.05, 3.96, fz + 0.34]);
  add(g, rbox(1.35, 0.06, 0.55, 0.03), SNOW(), [fx, 2.31, fz + 0.34]);
  // guitar and cat
  const guitar = buildGuitar(0.55);
  guitar.position.set(0.1, 0.12, fz + 0.45);
  guitar.rotation.z = 0.15;
  g.add(guitar);
  const cat = new THREE.Group();
  cat.position.set(1.0, 0.12, fz + 0.6);
  g.add(cat);
  const fur = clay(0x8f949c);
  add(cat, sphere(0.22, 18), fur, [0, 0.22, 0], [0, 0, 0], [1, 1.1, 1.1]);
  add(cat, sphere(0.17, 18), fur, [0, 0.52, 0.05]);
  for (const ex of [-0.09, 0.09]) {
    add(cat, new THREE.ConeGeometry(0.06, 0.12, 8), fur, [ex, 0.68, 0.03], [0, 0, ex > 0 ? -0.3 : 0.3]);
    add(cat, sphere(0.025, 8), clay(0x111111, { rough: 0.2 }), [ex * 0.75, 0.55, 0.2]);
  }
  add(cat, capsule(0.04, 0.3), fur, [0.2, 0.1, 0.1], [Math.PI / 2, 0, 0.8]);
  return g;
}

export const HOUSE_BUILDERS = {
  apt20: buildApt20,
  coffeehouse: buildCoffeehouse,
  apt19: buildApt19,
  museum: buildMuseum,
  music: buildMusicHouse,
};
