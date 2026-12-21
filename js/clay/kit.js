import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Segment multiplier for round shapes. Phones build with fewer polygons.
let detail = 1;
export function setDetail(value) {
  detail = value;
}
export const seg = (n, min = 6) => Math.max(min, Math.round(n * detail));

const matCache = new Map();

export function clay(color, { rough = 0.8, metal = 0, emissive = null, ei = 1, map = null, opacity = 1, sheen = 0 } = {}) {
  const key = map ? null : `${color}|${rough}|${metal}|${emissive}|${ei}|${opacity}|${sheen}`;
  if (key && matCache.has(key)) return matCache.get(key);
  const Ctor = sheen ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = new Ctor({ color, roughness: rough, metalness: metal, map });
  if (emissive !== null) {
    mat.emissive = new THREE.Color(emissive);
    mat.emissiveIntensity = ei;
  }
  if (opacity < 1) {
    mat.transparent = true;
    mat.opacity = opacity;
    mat.depthWrite = false;
  }
  if (sheen) {
    mat.sheen = sheen;
    mat.sheenRoughness = 0.5;
    mat.sheenColor = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35);
  }
  if (key) matCache.set(key, mat);
  return mat;
}

export const SNOW = () => clay(0xf4f7fc, { rough: 0.92 });
export const GLOW = () => clay(0xffc36b, { emissive: 0xffb352, ei: 1.6, rough: 0.6 });
export const GOLD = () => clay(0xe2b04a, { rough: 0.35, metal: 0.6 });
export const SKIN = () => clay(0xf3c9a8, { rough: 0.7 });

export function add(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function rbox(w, h, d, r) {
  const rr = Math.min(r ?? Math.min(w, h, d) * 0.22, Math.min(w, h, d) / 2 - 0.001);
  return new RoundedBoxGeometry(w, h, d, detail < 0.8 ? 2 : 3, rr);
}

export const sphere = (r, s = 24) => new THREE.SphereGeometry(r, seg(s), seg(s * 0.75, 4));
export const cyl = (rt, rb, h, s = 24) => new THREE.CylinderGeometry(rt, rb, h, seg(s));
export const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, seg(6, 3), seg(16));
export const torus = (R, r, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, seg(12, 5), seg(32, 8), arc);

export function extrude(shape, depth, bevel = 0.08) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function archShape(w, h) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return s;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  return t;
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Brick or stone blocks. `size` is how many world units one texture tile covers.
export function blockTex(base, mortar, { rows = 8, cols = 4, seed = 1, size = 2, jitter = 0.12 } = {}) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, W, H);
    const bh = H / rows;
    const bw = W / cols;
    for (let row = 0; row < rows; row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + off + 5;
        const y = row * bh + 5;
        const f = 1 + (r() - 0.5) * jitter * 2;
        g.fillStyle = shade(base, f);
        roundRect(g, x, y, bw - 10, bh - 10, 10);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.10)';
        roundRect(g, x + 4, y + 3, bw - 18, (bh - 10) * 0.35, 8);
        g.fill();
      }
    }
  }, [1 / size, 1 / size]);
}

export function shingleTex(base, { seed = 3, size = 1.6 } = {}) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = shade(base, 0.6);
    g.fillRect(0, 0, W, H);
    const rows = 8;
    const cols = 6;
    const bh = H / rows;
    const bw = W / cols;
    for (let row = rows; row >= -1; row--) {
      const off = row % 2 ? bw / 2 : 0;
      for (let col = -1; col <= cols; col++) {
        const x = col * bw + off;
        const y = row * bh;
        g.fillStyle = shade(base, 0.9 + r() * 0.25);
        g.beginPath();
        g.moveTo(x + 3, y);
        g.lineTo(x + bw - 3, y);
        g.lineTo(x + bw - 3, y + bh * 0.8);
        g.quadraticCurveTo(x + bw / 2, y + bh * 1.35, x + 3, y + bh * 0.8);
        g.closePath();
        g.fill();
      }
    }
  }, [1 / size, 1 / size]);
}

export function knitTex(base, { size = 0.5 } = {}) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    const cols = 4;
    const cw = W / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      g.fillStyle = shade(base, 0.72);
      g.fillRect(x, 0, 6, H);
      for (let y = 0; y < H; y += 32) {
        g.strokeStyle = shade(base, 1.18);
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x + 14, y);
        g.quadraticCurveTo(x + cw / 2, y + 22, x + cw - 8, y);
        g.stroke();
        g.strokeStyle = shade(base, 0.82);
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x + 14, y + 10);
        g.quadraticCurveTo(x + cw / 2, y + 30, x + cw - 8, y + 10);
        g.stroke();
      }
    }
  }, [1 / size, 1 / size]);
}

export function plaidTex(base, lines, { size = 0.4 } = {}) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.55;
    lines.forEach(([color, pos, width]) => {
      g.fillStyle = color;
      g.fillRect(pos * W, 0, width, H);
      g.fillRect(0, pos * H, W, width);
    });
    g.globalAlpha = 1;
  }, [1 / size, 1 / size]);
}

export function argyleTex(a, b, line) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = a;
    g.fillRect(0, 0, W, H);
    g.fillStyle = b;
    for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
      g.beginPath();
      g.moveTo(cx, cy - H / 2);
      g.lineTo(cx + W / 4, cy);
      g.lineTo(cx, cy + H / 2);
      g.lineTo(cx - W / 4, cy);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = line;
    g.lineWidth = 3;
    g.setLineDash([10, 8]);
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * W / 2, 0);
      g.lineTo(i * W / 2 + W, H * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(i * W / 2 + W, 0);
      g.lineTo(i * W / 2, H * 2);
      g.stroke();
    }
  }, [2.4, 2.4]);
}

export function patchworkTex() {
  const r = rng(11);
  const colors = ['#7a4e9c', '#5e3c80', '#9a6ab8', '#c98ab0', '#6f8f5a', '#d9a441', '#4f6fa8'];
  return canvasTex(256, 256, (g, W, H) => {
    const n = 4;
    const s = W / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = colors[Math.floor(r() * 3)];
        g.fillRect(i * s, j * s, s, s);
        if (r() > 0.45) {
          const fx = i * s + s / 2;
          const fy = j * s + s / 2;
          g.fillStyle = colors[3 + Math.floor(r() * 4)];
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            g.beginPath();
            g.arc(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 7, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = '#f2d36b';
          g.beginPath();
          g.arc(fx, fy, 5, 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = 'rgba(255,240,220,0.5)';
        g.setLineDash([5, 5]);
        g.lineWidth = 2;
        g.strokeRect(i * s + 3, j * s + 3, s - 6, s - 6);
      }
    }
  }, [1.6, 1.6]);
}

export function denimTex(base) {
  const r = rng(5);
  return canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      g.fillRect(r() * W, r() * H, 3, 1);
    }
  }, [2, 2]);
}

export function signTex(w, h, draw) {
  const t = canvasTex(w, h, draw);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1);
  return t;
}

export function signPlane(parent, tex, w, h, pos, { emissive = 0 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.7,
  });
  if (emissive) {
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveMap = tex;
    mat.emissiveIntensity = emissive;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(...pos);
  parent.add(m);
  return m;
}

export { roundRect };
