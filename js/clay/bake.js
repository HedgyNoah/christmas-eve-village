import * as THREE from 'three';

// Merge every still mesh under `root` into one mesh per material.
// Meshes inside an object marked userData.live stay separate so they can animate.
export function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const merged = [];

  root.traverse((o) => {
    if (!o.isMesh || isLive(o, root)) return;
    const key = `${o.material.uuid}|${o.castShadow}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, castShadow: o.castShadow, parts: [] });
    buckets.get(key).parts.push({ geometry: o.geometry, matrix: new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld) });
    merged.push(o);
  });

  for (const o of merged) o.parent.remove(o);
  for (const { material, castShadow, parts } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeParts(parts), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}

function isLive(o, root) {
  for (let n = o; n && n !== root; n = n.parent) if (n.userData.live) return true;
  return false;
}

function mergeParts(parts) {
  const flat = parts.map(({ geometry, matrix }) => ({ g: geometry.index ? geometry.toNonIndexed() : geometry, matrix }));
  const total = flat.reduce((n, { g }) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const v = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let offset = 0;
  for (const { g, matrix } of flat) {
    normalMatrix.getNormalMatrix(matrix);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(pos, (offset + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(normalMatrix).normalize().toArray(nrm, (offset + i) * 3);
      if (t) {
        uv[(offset + i) * 2] = t.getX(i);
        uv[(offset + i) * 2 + 1] = t.getY(i);
      }
    }
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// Bake `root` once, then draw one copy per matrix with one InstancedMesh per material.
export function instanceBaked(root, matrices, { castShadow = true } = {}) {
  bakeStatic(root);
  const out = [];
  root.updateMatrixWorld(true);
  for (const child of root.children) {
    if (!child.isMesh) continue;
    const geo = child.geometry.clone().applyMatrix4(child.matrix);
    const inst = new THREE.InstancedMesh(geo, child.material, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = castShadow && child.castShadow;
    inst.receiveShadow = true;
    out.push(inst);
  }
  return out;
}
