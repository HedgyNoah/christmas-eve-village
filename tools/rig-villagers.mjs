// Rebuild the rigged villagers from the original Tripo exports with node tools/rig-villagers.mjs.
// Each Tripo figure is one fused surface, so skinning an arm stretches the skin between arm and body.
// Instead this cuts every listed arm (sleeve, hand and held prop) into a rigid piece on its own bone
// and closes the cut on both sides with a flat cap that only shows once the arm moves.
// Coordinates are in the one-unit-tall export: x is the character's left, z faces the camera.
// Check the cut with tools/rig-preview.html?weights&ortho&grid. Reading the texture uses macOS sips.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const within = ([lo, hi], v) => v >= lo && v <= hi;
const inBox = ({ x, y, z }, p) => within(x, p[0]) && within(y, p[1]) && within(z, p[2]);

// boxes: what follows the arm. An arm without boxes keeps a bone but no vertices.
const RIGS = {
  chandler: {
    right: { pivot: [-0.13, 0.47], boxes: [{ x: [-0.28, -0.125], y: [0.31, 0.5], z: [-0.12, 0.3] }] },
    left: { pivot: [0.13, 0.47], boxes: [{ x: [0.125, 0.28], y: [0.31, 0.5], z: [-0.12, 0.3] }] },
  },
  joey: {
    right: { pivot: [-0.14, 0.47], boxes: [{ x: [-0.28, -0.125], y: [0.26, 0.5], z: [-0.12, 0.3] }] },
    left: { pivot: [0.14, 0.47], boxes: [{ x: [0.125, 0.28], y: [0.3, 0.5], z: [-0.12, 0.3] }, { x: [0.1, 0.27], y: [0.33, 0.56], z: [0.06, 0.35] }] },
  },
  monica: {
    right: { pivot: [-0.12, 0.48], boxes: [{ x: [-0.27, -0.125], y: [0.24, 0.5], z: [-0.08, 0.3] }] },
    left: { pivot: [0.12, 0.48], boxes: [{ x: [0.125, 0.27], y: [0.24, 0.5], z: [-0.08, 0.3] }] },
  },
  phoebe: {
    // Only the strumming hand moves, from the elbow. Her sleeve, hair and guitar overlap too much to cut.
    right: { pivot: [-0.19, 0.42], boxes: [{ x: [-0.17, -0.07], y: [0.36, 0.43], z: [0.17, 0.32] }] },
    left: { pivot: [0.14, 0.48], boxes: [] },
  },
  rachel: {
    right: {
      pivot: [-0.13, 0.48],
      boxes: [{ x: [-0.24, -0.125], y: [0.32, 0.465], z: [-0.05, 0.3] }, { x: [-0.2, -0.03], y: [0.32, 0.52], z: [0.1, 0.32] }],
    },
    left: { pivot: [0.13, 0.48], boxes: [{ x: [0.125, 0.24], y: [0.24, 0.465], z: [-0.05, 0.3] }] },
  },
  ross: {
    right: { pivot: [-0.13, 0.48], boxes: [{ x: [-0.27, -0.12], y: [0.24, 0.5], z: [-0.08, 0.3] }] },
    left: { pivot: [0.13, 0.48], boxes: [] },
  },
};

const BODY = 0, LEFT = 3, RIGHT = 4;

const COLOR_SIZE = 1024, DETAIL_SIZE = 512;

// Re-encode a PNG or JPEG texture as a JPEG no wider than size pixels.
function shrinkImage(bytes, size) {
  const folder = mkdtempSync(join(tmpdir(), 'rig-'));
  writeFileSync(join(folder, 'in'), bytes);
  execFileSync('sips', ['-Z', String(size), '-s', 'format', 'jpeg', '-s', 'formatOptions', '88', join(folder, 'in'), '--out', join(folder, 'out.jpg')], { stdio: 'ignore' });
  return readFileSync(join(folder, 'out.jpg'));
}

// Decode the base color texture into a top-down 24-bit bitmap and return a sampler for a UV.
function textureSampler(jpeg) {
  const folder = mkdtempSync(join(tmpdir(), 'rig-'));
  writeFileSync(join(folder, 'color.jpg'), jpeg);
  execFileSync('sips', ['-s', 'format', 'bmp', join(folder, 'color.jpg'), '--out', join(folder, 'color.bmp')], { stdio: 'ignore' });
  const bmp = readFileSync(join(folder, 'color.bmp'));
  const start = bmp.readUInt32LE(10), width = bmp.readInt32LE(18), height = bmp.readInt32LE(22);
  if (bmp.readUInt16LE(28) !== 24 || height > 0) throw Error('Unexpected bitmap');
  const stride = Math.ceil(width * 3 / 4) * 4;
  return (u, v) => {
    const x = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
    const y = Math.min(-height - 1, Math.max(0, Math.floor(v * -height)));
    const at = start + y * stride + x * 3;
    return [bmp[at + 2], bmp[at + 1], bmp[at]];
  };
}

function readAccessor(doc, binary, index) {
  const accessor = doc.accessors[index];
  const view = doc.bufferViews[accessor.bufferView];
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type];
  const Type = { 5125: Uint32Array, 5123: Uint16Array, 5126: Float32Array }[accessor.componentType];
  if (view.byteStride) throw Error('Interleaved data is not supported');
  const start = binary.byteOffset + view.byteOffset + (accessor.byteOffset ?? 0);
  return Array.from(new Type(binary.buffer.slice(start, start + accessor.count * size * Type.BYTES_PER_ELEMENT)));
}

function rig(name, config) {
  const file = name === 'ross' ? 'Ross' : name;
  const input = readFileSync(new URL('../../Model/' + file + '.glb', import.meta.url));
  const end = 20 + input.readUInt32LE(12);
  const doc = JSON.parse(input.toString('utf8', 20, end));
  const binary = input.subarray(end + 8);
  const primitive = doc.meshes[0].primitives[0];
  const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;
  if (doc.nodes.length !== 1 || doc.skins || doc.meshes.length !== 1 || doc.meshes[0].primitives.length !== 1 ||
      doc.accessors[POSITION].max[1] !== 1 || doc.accessors[POSITION].min[1] !== 0) throw Error('Unexpected mesh: ' + name);

  const position = readAccessor(doc, binary, POSITION);
  const normal = readAccessor(doc, binary, NORMAL);
  const uv = readAccessor(doc, binary, TEXCOORD_0);
  const index = readAccessor(doc, binary, primitive.indices);
  const count = position.length / 3;
  const colorImage = doc.images[doc.textures[doc.materials[primitive.material].pbrMetallicRoughness.baseColorTexture.index].source];
  const colorView = doc.bufferViews[colorImage.bufferView];
  const sample = textureSampler(binary.subarray(colorView.byteOffset, colorView.byteOffset + colorView.byteLength));
  const point = v => position.slice(v * 3, v * 3 + 3);

  // Vertices split at UV seams share a position. Weld them so the cut and its rim follow the surface.
  const weld = new Int32Array(count);
  const byKey = new Map();
  for (let v = 0; v < count; v++) {
    const key = point(v).map(c => c.toFixed(5)).join();
    if (!byKey.has(key)) byKey.set(key, v);
    weld[v] = byKey.get(key);
  }

  const side = new Uint8Array(count).fill(BODY);
  for (let v = 0; v < count; v++) {
    const p = point(v);
    if (config.left.boxes.some(box => inBox(box, p))) side[v] = LEFT;
    else if (config.right.boxes.some(box => inBox(box, p))) side[v] = RIGHT;
  }
  // A triangle goes to an arm when at least two of its corners are in that arm.
  const triangles = index.length / 3;
  const label = new Uint8Array(triangles);
  for (let t = 0; t < triangles; t++) {
    const corners = [0, 1, 2].map(k => side[weld[index[t * 3 + k]]]);
    label[t] = [LEFT, RIGHT].find(s => corners.filter(c => c === s).length >= 2) ?? BODY;
  }

  const out = { position: [], normal: [], uv: [], joints: [], weights: [], index: [] };
  function addVertex(p, n, t, bone) {
    out.position.push(...p);
    out.normal.push(...n);
    out.uv.push(...t);
    if (bone === BODY) {
      const torso = smooth(0.15, 0.33, p[1]);
      const head = smooth(0.5, 0.63, p[1]);
      out.joints.push(0, 1, 2, 0);
      out.weights.push((1 - head) * (1 - torso), (1 - head) * torso, head, 0);
    } else {
      out.joints.push(bone, 0, 0, 0);
      out.weights.push(1, 0, 0, 0);
    }
    return out.position.length / 3 - 1;
  }
  const copies = new Map();
  const copyOf = (v, bone) => {
    const key = v * 8 + bone;
    if (!copies.has(key)) copies.set(key, addVertex(point(v), normal.slice(v * 3, v * 3 + 3), uv.slice(v * 2, v * 2 + 2), bone));
    return copies.get(key);
  };
  for (let t = 0; t < triangles; t++) {
    for (let k = 0; k < 3; k++) out.index.push(copyOf(index[t * 3 + k], label[t]));
  }

  // The rim of each arm is the set of its edges that no other triangle of that arm shares.
  for (const bone of [LEFT, RIGHT]) {
    const edges = new Map();
    for (let t = 0; t < triangles; t++) {
      if (label[t] !== bone) continue;
      for (let k = 0; k < 3; k++) {
        const a = index[t * 3 + k], b = index[t * 3 + (k + 1) % 3];
        const reverse = weld[b] + ',' + weld[a];
        if (edges.has(reverse)) edges.delete(reverse);
        else edges.set(weld[a] + ',' + weld[b], [a, b]);
      }
    }
    // Walk the rim edge by edge. A corner can start two rim edges where two openings touch.
    const outgoing = new Map();
    for (const edge of edges.values()) {
      const from = weld[edge[0]];
      if (!outgoing.has(from)) outgoing.set(from, []);
      outgoing.get(from).push(edge);
    }
    for (const first of edges.values()) {
      if (first.used) continue;
      const start = weld[first[0]];
      const loop = [];
      let edge = first;
      while (edge && !edge.used) {
        edge.used = true;
        loop.push(edge[0]);
        if (weld[edge[1]] === start) break;
        edge = outgoing.get(weld[edge[1]])?.find(candidate => !candidate.used);
      }
      if (loop.length >= 3) cap(loop, bone);
    }
  }

  // Close a rim with a fan on both sides: the arm's cap faces the body and the body's cap faces out.
  function cap(loop, bone) {
    const center = [0, 1, 2].map(c => loop.reduce((sum, v) => sum + position[v * 3 + c], 0) / loop.length);
    const facing = [0, 0, 0];
    for (let i = 0; i < loop.length; i++) {
      const a = point(loop[i]).map((c, k) => c - center[k]);
      const b = point(loop[(i + 1) % loop.length]).map((c, k) => c - center[k]);
      facing[0] += a[1] * b[2] - a[2] * b[1];
      facing[1] += a[2] * b[0] - a[0] * b[2];
      facing[2] += a[0] * b[1] - a[1] * b[0];
    }
    const length = Math.hypot(...facing) || 1;
    const armNormal = facing.map(c => -c / length);
    const bodyNormal = facing.map(c => c / length);
    // Sink each cap's center into its own piece so a curved rim cannot push the cap outside.
    const radius = loop.reduce((sum, v) => sum + Math.hypot(...point(v).map((c, k) => c - center[k])), 0) / loop.length;
    const inset = (n, sign) => center.map((c, k) => c + sign * n[k] * radius * 0.35);
    // One texture spot for the whole cap, since the rim crosses several texture islands: the rim
    // vertex whose color is closest to the rim's median color.
    const colors = loop.map(v => sample(uv[v * 2], uv[v * 2 + 1]));
    const median = [0, 1, 2].map(c => colors.map(color => color[c]).sort((a, b) => a - b)[colors.length >> 1]);
    const distance = color => color.reduce((sum, c, k) => sum + (c - median[k]) ** 2, 0);
    const best = loop[colors.indexOf(colors.reduce((a, b) => (distance(b) < distance(a) ? b : a)))];
    const capUv = uv.slice(best * 2, best * 2 + 2);
    // Spread the cap over a few texels by projecting it flat. A cap with one UV for every corner
    // has no tangent direction, and the normal map then shades it black.
    const across = Math.abs(bodyNormal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const tangent = [
      across[1] * bodyNormal[2] - across[2] * bodyNormal[1],
      across[2] * bodyNormal[0] - across[0] * bodyNormal[2],
      across[0] * bodyNormal[1] - across[1] * bodyNormal[0],
    ];
    const bitangent = [
      bodyNormal[1] * tangent[2] - bodyNormal[2] * tangent[1],
      bodyNormal[2] * tangent[0] - bodyNormal[0] * tangent[2],
      bodyNormal[0] * tangent[1] - bodyNormal[1] * tangent[0],
    ];
    const capUvAt = p => {
      const d = p.map((c, k) => c - center[k]);
      const dot = axis => d.reduce((sum, c, k) => sum + c * axis[k], 0);
      return [capUv[0] + 0.02 * dot(tangent), capUv[1] + 0.02 * dot(bitangent)];
    };
    for (const [target, n, flip] of [[bone, armNormal, true], [BODY, bodyNormal, false]]) {
      const middle = addVertex(inset(n, -1), n, capUvAt(center), target);
      const rim = loop.map(v => addVertex(point(v), n, capUvAt(point(v)), target));
      for (let i = 0; i < rim.length; i++) {
        const a = rim[i], b = rim[(i + 1) % rim.length];
        out.index.push(...(flip ? [b, a, middle] : [a, b, middle]));
      }
    }
  }

  // Keep the texture images, which sit before the geometry, and replace everything else. Each image
  // is shrunk to a JPEG first: eighteen 2048-pixel maps unpack to about 380 MB on the GPU, which makes
  // Safari on an iPhone kill the tab. The color map keeps 1024 pixels and the detail maps 512.
  const material = doc.materials[primitive.material];
  const colorSource = doc.textures[material.pbrMetallicRoughness.baseColorTexture.index].source;
  const imageViews = new Set(doc.images.map(image => image.bufferView));
  const keptViews = doc.bufferViews.filter((_, i) => imageViews.has(i));
  const shrunk = new Map(doc.images.map((image, i) => {
    const view = doc.bufferViews[image.bufferView];
    const size = i === colorSource ? COLOR_SIZE : DETAIL_SIZE;
    image.mimeType = 'image/jpeg';
    return [view, shrinkImage(binary.subarray(view.byteOffset, view.byteOffset + view.byteLength), size)];
  }));
  const chunks = [];
  let length = 0;
  const views = keptViews.map(view => {
    const bytes = shrunk.get(view);
    const placed = { buffer: 0, byteOffset: length, byteLength: bytes.length };
    chunks.push(bytes, Buffer.alloc((4 - bytes.length % 4) % 4));
    length += Math.ceil(bytes.length / 4) * 4;
    return placed;
  });
  doc.images.forEach(image => { image.bufferView = keptViews.indexOf(doc.bufferViews[image.bufferView]); });
  doc.bufferViews = views;
  doc.accessors = [];
  function append(data, type, componentType, target, extra = {}) {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target && { target }) }) - 1;
    chunks.push(bytes);
    length += bytes.length;
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    return doc.accessors.push({ bufferView, componentType, count: data.length / size, type, ...extra }) - 1;
  }
  const positions = new Float32Array(out.position);
  const min = [0, 1, 2].map(c => Math.min(...positions.filter((_, i) => i % 3 === c)));
  const max = [0, 1, 2].map(c => Math.max(...positions.filter((_, i) => i % 3 === c)));
  primitive.attributes = {
    POSITION: append(positions, 'VEC3', 5126, 34962, { min, max }),
    NORMAL: append(new Float32Array(out.normal), 'VEC3', 5126, 34962),
    TEXCOORD_0: append(new Float32Array(out.uv), 'VEC2', 5126, 34962),
    JOINTS_0: append(new Uint8Array(out.joints), 'VEC4', 5121, 34962),
    WEIGHTS_0: append(new Float32Array(out.weights), 'VEC4', 5126, 34962),
  };
  primitive.indices = append(new Uint32Array(out.index), 'SCALAR', 5125, 34963);

  const bones = [
    ['Root', null, 0, 0],
    ['Spine', 0, 0, 0.25],
    ['Head', 1, 0, 0.55],
    ['LeftArm', 1, ...config.left.pivot],
    ['RightArm', 1, ...config.right.pivot],
  ];
  const inverse = new Float32Array(16 * bones.length);
  const joints = bones.map(([boneName, parent, x, y], i) => {
    const node = { name: boneName };
    if (parent !== null) {
      node.translation = [x - bones[parent][2], y - bones[parent][3], 0];
      (doc.nodes[parent + 1].children ??= []).push(i + 1);
    }
    inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, 0, 1], i * 16);
    return doc.nodes.push(node) - 1;
  });
  doc.skins = [{ joints, skeleton: 1, inverseBindMatrices: append(inverse, 'MAT4', 5126) }];
  doc.nodes[0].skin = 0;
  doc.scenes[0].nodes.push(1);
  doc.buffers = [{ byteLength: length }];

  const json = Buffer.from(JSON.stringify(doc));
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
  json.copy(padded);
  const header = Buffer.alloc(12);
  header.write('glTF', 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + padded.length + 8 + length, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(padded.length, 0);
  jsonHeader.write('JSON', 4);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(length, 0);
  binHeader.write('BIN\0', 4);
  writeFileSync(new URL('../assets/models/' + name + '.glb', import.meta.url),
    Buffer.concat([header, jsonHeader, padded, binHeader, ...chunks]));
  const armTriangles = [LEFT, RIGHT].map(bone => label.filter(l => l === bone).length);
  console.log(name, 'vertices', positions.length / 3, 'arm triangles L/R', armTriangles.join('/'));
}

for (const [name, config] of Object.entries(RIGS)) rig(name, config);
