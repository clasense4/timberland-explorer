import * as THREE from 'three';

/**
 * Lightweight, dependency-free BufferGeometry merger for static instanced tree trunks & foliage.
 */
function mergeGeometriesSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of parts) {
    const pos = g.getAttribute('position');
    totalVerts += pos.count;
    const idx = g.getIndex();
    totalIndices += idx ? idx.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of parts) {
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const idx = g.getIndex();

    for (let i = 0; i < pos.count; i++) {
      const dst3 = (vOffset + i) * 3;
      const dst2 = (vOffset + i) * 2;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);

      normals[dst3] = nrm.getX(i);
      normals[dst3 + 1] = nrm.getY(i);
      normals[dst3 + 2] = nrm.getZ(i);

      uvs[dst2] = uv.getX(i);
      uvs[dst2 + 1] = uv.getY(i);
    }

    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices[iOffset + i] = idx.getX(i) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += pos.count;
    }

    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Full-height tapered wooden pine trunk running from ground (y=0) straight up through
 * the entire canopy, plus subtle root flare and lower woody branch stubs so the log
 * is unmistakably solid and visible beneath and through the evergreen boughs!
 */
export function createPineTrunkGeometry(
  height: number,
  baseRadius = 0.48,
  topRadius = 0.08
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Main sturdy tapered log running all the way up inside the tree
  const main = new THREE.CylinderGeometry(topRadius, baseRadius, height, 8, 1);
  main.translate(0, height * 0.5, 0);
  parts.push(main);

  // Subtle flared root collar anchored into the ground
  const flare = new THREE.CylinderGeometry(baseRadius * 0.94, baseRadius * 1.32, 1.05, 8, 1);
  flare.translate(0, 0.48, 0);
  parts.push(flare);

  // A few natural deadwood/lower branch stubs peeking under the lowest bough skirt
  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * Math.PI * 2 + 0.42;
    const h = height * (0.21 + i * 0.04);
    const stubLen = 0.7 + (i % 2) * 0.25;
    const stub = new THREE.CylinderGeometry(0.035, 0.09, stubLen, 5);
    stub.translate(0, stubLen * 0.5, 0);
    stub.rotateZ(-1.12);
    stub.rotateY(yaw);
    stub.translate(0, h, 0);
    parts.push(stub);
  }

  return mergeGeometriesSimple(parts);
}

/**
 * Natural deciduous/birch/maple/blossom trunk geometry with a strong tapered log AND
 * real angled wooden branches splitting straight up into the crown lobes so the canopy
 * never floats!
 */
function getDeciduousBranchOffsets(crownRadius: number, crownCenterY: number, lobeCount: number) {
  const offsets: Array<{ x: number; y: number; z: number; r: number; angle: number }> = [];
  for (let i = 0; i < lobeCount; i++) {
    const angle = (i / lobeCount) * Math.PI * 2 + 0.35;
    const ring = crownRadius * (i === 0 ? 0.14 : 0.48 + (i % 2) * 0.12);
    const yOff = i === 0 ? crownRadius * 0.34 : -crownRadius * 0.05 + (i % 2) * crownRadius * 0.2;
    offsets.push({
      x: Math.cos(angle) * ring,
      y: crownCenterY + yOff,
      z: Math.sin(angle) * ring,
      r: crownRadius * (i === 0 ? 0.78 : 0.68),
      angle,
    });
  }
  return offsets;
}

export function createDeciduousTrunkGeometry(
  baseHeight: number,
  baseRadius: number,
  crownCenterY: number,
  crownRadius: number,
  lobeCount = 4
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Sturdy primary trunk extending smoothly up into the canopy base
  const forkY = Math.max(baseHeight * 0.68, crownCenterY - crownRadius * 0.65);
  const trunkTopY = crownCenterY + crownRadius * 0.08;
  const main = new THREE.CylinderGeometry(baseRadius * 0.44, baseRadius, trunkTopY, 8, 1);
  main.translate(0, trunkTopY * 0.5, 0);
  parts.push(main);

  // Subtle grounded root flare
  const flare = new THREE.CylinderGeometry(baseRadius * 0.92, baseRadius * 1.28, 0.85, 8, 1);
  flare.translate(0, 0.38, 0);
  parts.push(flare);

  // Angled primary wooden limbs reaching right into every crown lobe center
  const lobes = getDeciduousBranchOffsets(crownRadius, crownCenterY, lobeCount);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < lobes.length; i++) {
    const lobe = lobes[i];
    const start = new THREE.Vector3(0, forkY + (i % 2) * 0.35, 0);
    const end = new THREE.Vector3(lobe.x, lobe.y, lobe.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    if (len < 0.2) continue;

    const limb = new THREE.CylinderGeometry(baseRadius * 0.16, baseRadius * 0.34, len, 6);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    limb.applyMatrix4(new THREE.Matrix4().compose(start.clone().lerp(end, 0.5), q, new THREE.Vector3(1, 1, 1)));
    parts.push(limb);
  }

  return mergeGeometriesSimple(parts);
}

/**
 * Builds a single gently curved, cupped, organic evergreen pine bough card.
 * UV v=0 (woody stem) attaches cleanly inside the wooden trunk; v=1 fans outward and droops naturally.
 */
function buildCurvedBoughCard(
  length: number,
  width: number,
  droop: number,
  cup: number,
  tiltPitch: number,
  roll: number,
  yaw: number,
  offsetY: number,
  startZ = 0.04
): THREE.BufferGeometry {
  const segX = 2;
  const segZ = 3;
  const vertCount = (segX + 1) * (segZ + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltPitch, yaw, roll, 'YXZ'));
  const vPos = new THREE.Vector3();
  const vNrm = new THREE.Vector3();

  let p = 0;
  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ; // 0 = stem inside trunk, 1 = outer needle tip
    const z = startZ + v * length;
    const archY = Math.sin(v * Math.PI * 0.72) * droop * 0.18 - v * v * droop;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const side = (u - 0.5) * 2;
      const x = side * width * 0.5;
      const y = archY - Math.abs(side) * cup * (0.3 + 0.7 * v);

      vPos.set(x, y, z).applyQuaternion(q);
      vPos.y += offsetY;

      positions[p * 3] = vPos.x;
      positions[p * 3 + 1] = vPos.y;
      positions[p * 3 + 2] = vPos.z;

      // Softly upward-biased + radially outward normals give lush evergreen shading
      vNrm.set(side * 0.42, 0.72, 0.55).normalize().applyQuaternion(q);
      normals[p * 3] = vNrm.x;
      normals[p * 3 + 1] = vNrm.y;
      normals[p * 3 + 2] = vNrm.z;

      uvs[p * 2] = u;
      uvs[p * 2 + 1] = v;
      p++;
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Creates a natural, dense, multi-whorl evergreen pine tier starting cleanly ABOVE the
 * lower wooden log (so the sturdy bark trunk is always proudly visible at the base!).
 * Uses steeper downward-angled overlapping whorls + slight random roll so trees look
 * lush and sculptural from ground, chase, hood, AND aerial views — never flat spider blades!
 */
export function createPineTierGeometry(
  radius: number,
  height: number,
  centerY: number,
  outerBoughs = 8,
  includeApex = false
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lowerY = centerY - height * 0.16;
  const midY = centerY + height * 0.12;
  const upperY = centerY + height * 0.34;

  // Lower dense wide drooping whorl
  for (let i = 0; i < outerBoughs; i++) {
    const yaw = (i / outerBoughs) * Math.PI * 2 + ((i * 1.17) % 0.28) - 0.14;
    const len = radius * (i % 2 === 0 ? 1.06 : 0.94);
    const wid = radius * 1.18;
    const pitch = 0.44 + (i % 3) * 0.06; // Steep natural spruce drape (not flat propeller!)
    const roll = (i % 2 === 0 ? 1 : -1) * 0.24;
    parts.push(
      buildCurvedBoughCard(len, wid, height * 0.18, radius * 0.16, pitch, roll, yaw, lowerY, 0.02)
    );
  }

  // Mid staggered whorl closes vertical gaps between tiers when viewed from ground level
  const midCount = Math.max(5, outerBoughs - 1);
  for (let i = 0; i < midCount; i++) {
    const yaw = ((i + 0.48) / midCount) * Math.PI * 2;
    const len = radius * (0.86 + (i % 2) * 0.08);
    const wid = radius * 1.04;
    const pitch = 0.34 + (i % 2) * 0.08;
    const roll = (i % 2 === 0 ? -1 : 1) * 0.28;
    parts.push(
      buildCurvedBoughCard(len, wid, height * 0.14, radius * 0.14, pitch, roll, yaw, midY, 0.0)
    );
  }

  // Upper tighter whorl gives smooth conical taper
  const upperCount = Math.max(4, outerBoughs - 3);
  for (let i = 0; i < upperCount; i++) {
    const yaw = ((i + 0.25) / upperCount) * Math.PI * 2;
    const len = radius * 0.68;
    const wid = radius * 0.86;
    const pitch = 0.18 + (i % 2) * 0.06;
    const roll = (i % 2 === 0 ? 1 : -1) * 0.18;
    parts.push(
      buildCurvedBoughCard(len, wid, height * 0.1, radius * 0.1, pitch, roll, yaw, upperY, -0.02)
    );
  }

  // Conical upright tip tuft wrapping smoothly around the top of the wooden trunk
  if (includeApex) {
    const tipBaseY = centerY + height * 0.16;
    const tipH = height * 0.86;
    const tipW = radius * 1.05;
    for (let i = 0; i < 4; i++) {
      const yaw = (i / 4) * Math.PI * 2 + 0.2;
      const g = new THREE.PlaneGeometry(tipW, tipH, 2, 2);
      const pos = g.getAttribute('position');
      const nrm = g.getAttribute('normal');
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const py = pos.getY(k) + tipH * 0.5;
        const fracY = py / Math.max(0.1, tipH);
        const pz = (1 - fracY) * 0.34 - (px / (tipW * 0.5)) * (px / (tipW * 0.5)) * 0.14;
        pos.setXYZ(k, px, py, pz);
        nrm.setXYZ(k, px * 0.35, 0.72, 0.58);
      }
      g.rotateY(yaw);
      g.translate(0, tipBaseY, 0);
      parts.push(g);
    }
  }

  const merged = mergeGeometriesSimple(parts);

  // Gently blend vertex normals outward & upward from lower trunk center so lighting wraps seamlessly
  const pos = merged.getAttribute('position');
  const nrm = merged.getAttribute('normal');
  const pivot = new THREE.Vector3(0, centerY - height * 0.55, 0);
  const tmp = new THREE.Vector3();
  const cur = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    tmp.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(pivot).normalize();
    cur.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    cur.lerp(tmp, 0.62);
    cur.y = Math.max(-0.1, cur.y * 0.85 + 0.26);
    cur.normalize();
    nrm.setXYZ(i, cur.x, cur.y, cur.z);
  }
  nrm.needsUpdate = true;

  return merged;
}

/**
 * Builds a single gently cupped botanical leaf-cluster quad card.
 */
function buildLeafClusterCard(
  size: number,
  cupDepth: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  tx: number,
  ty: number,
  tz: number
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(size, size, 2, 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r2 = (x * x + y * y) / Math.max(0.001, (size * 0.5) * (size * 0.5));
    pos.setZ(i, (1 - r2) * cupDepth);
  }
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(tx, ty, tz),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ')),
    new THREE.Vector3(1, 1, 1)
  );
  g.applyMatrix4(m);
  return g;
}

/**
 * Creates a natural, multi-lobed deciduous/birch/maple/cherry-blossom crown matching the
 * exact wooden branch tips of `createDeciduousTrunkGeometry`! Each lobe uses 4 cupped
 * intersecting cards of our dense composite leaf cluster texture with spherized normals.
 */
export function createDeciduousCanopyGeometry(
  radius: number,
  centerY: number,
  lobeCount = 4
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobes = getDeciduousBranchOffsets(radius, centerY, lobeCount);

  for (let l = 0; l < lobes.length; l++) {
    const lobe = lobes[l];
    const cardS = lobe.r * 1.92;
    const cup = lobe.r * 0.28;
    const baseRot = l * 0.9;

    // Crossed & tilted 3D rosette around each branch tip gives organic fullness from every angle
    parts.push(
      buildLeafClusterCard(cardS, cup, 0.22, baseRot + 0.0, 0.35, lobe.x, lobe.y, lobe.z),
      buildLeafClusterCard(cardS * 0.96, cup, -0.28, baseRot + Math.PI * 0.5, 1.45, lobe.x, lobe.y, lobe.z),
      buildLeafClusterCard(cardS * 0.94, cup, Math.PI * 0.42, baseRot + Math.PI * 0.25, 2.25, lobe.x, lobe.y + lobe.r * 0.14, lobe.z),
      buildLeafClusterCard(cardS * 0.9, -cup * 0.8, 0.12, baseRot + Math.PI * 0.78, 3.85, lobe.x * 1.05, lobe.y - lobe.r * 0.08, lobe.z * 1.05)
    );
  }

  const merged = mergeGeometriesSimple(parts);

  // Spherize vertex normals smoothly outward from slightly below crown center so sunlight
  // wraps softly across the entire leafy silhouette without flat card seams!
  const pos = merged.getAttribute('position');
  const nrm = merged.getAttribute('normal');
  const pivot = new THREE.Vector3(0, centerY - radius * 0.38, 0);
  const tmp = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    tmp.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(pivot).normalize();
    tmp.y = tmp.y * 0.84 + 0.32;
    tmp.normalize();
    nrm.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  nrm.needsUpdate = true;

  return merged;
}

/**
 * Gracefully arched feathery palm frond card for oasis date palms.
 */
export function createPalmFrondGeometry(length = 4.4, width = 2.1): THREE.BufferGeometry {
  return buildCurvedBoughCard(length, width, 1.85, 0.26, -0.34, 0, 0, 0.0, 0.0);
}
