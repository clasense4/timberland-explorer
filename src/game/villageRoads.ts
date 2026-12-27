import * as THREE from 'three';
import { buildPBRMapsFromCanvas } from './textures';
import type { BoostPadSpec, BridgeSpec, RampSpec, ZoneLabel } from './types';

/**
 * Single source of truth for Maplebrook Village road geometry, creek curves,
 * bridges, ramps, boost pads, and lane-accurate AI road loops.
 */
export const VILLAGE_X_ROADS = [-320, -160, 0, 160, 320] as const;
export const VILLAGE_Z_ROADS = [-320, -160, 0, 280] as const;

export const VILLAGE_MIN_X = VILLAGE_X_ROADS[0];
export const VILLAGE_MAX_X = VILLAGE_X_ROADS[VILLAGE_X_ROADS.length - 1];
export const VILLAGE_MIN_Z = VILLAGE_Z_ROADS[0];
export const VILLAGE_MAX_Z = VILLAGE_Z_ROADS[VILLAGE_Z_ROADS.length - 1];

export const VILLAGE_GROUND_Y = 0.35;
export const VILLAGE_ROAD_WIDTH = 14.0;
export const VILLAGE_SIDEWALK_WIDTH = 2.8;
export const VILLAGE_TOTAL_HALF_WIDTH = VILLAGE_ROAD_WIDTH * 0.5 + VILLAGE_SIDEWALK_WIDTH; // 9.8m
export const VILLAGE_LANE_OFFSET = 3.25; // Right-hand lane center inside 14m two-lane asphalt
export const VILLAGE_BRIDGE_WIDTH = 13.4;
export const VILLAGE_BRIDGE_LENGTH = 36.0;

export function villageRiverZ(x: number): number {
  return 152 + Math.sin(x * 0.0082) * 16;
}

export function villageRiverSlope(x: number): number {
  return 0.0082 * 16 * Math.cos(x * 0.0082);
}

/**
 * Exact distance from (x, z) to the nearest centerline of Maplebrook Village's
 * paved road network (clipped cleanly to the village road extents).
 */
export function villageRoadDistance(x: number, z: number): number {
  let minD = 9999;
  const halfR = VILLAGE_ROAD_WIDTH * 0.5;

  // N–S avenues
  for (let i = 0; i < VILLAGE_X_ROADS.length; i++) {
    const rx = VILLAGE_X_ROADS[i];
    const dz = z < VILLAGE_MIN_Z - halfR ? VILLAGE_MIN_Z - halfR - z : z > VILLAGE_MAX_Z + halfR ? z - (VILLAGE_MAX_Z + halfR) : 0;
    const d = Math.hypot(x - rx, dz);
    if (d < minD) minD = d;
  }

  // E–W streets
  for (let i = 0; i < VILLAGE_Z_ROADS.length; i++) {
    const rz = VILLAGE_Z_ROADS[i];
    const dx = x < VILLAGE_MIN_X - halfR ? VILLAGE_MIN_X - halfR - x : x > VILLAGE_MAX_X + halfR ? x - (VILLAGE_MAX_X + halfR) : 0;
    const d = Math.hypot(dx, z - rz);
    if (d < minD) minD = d;
  }

  return minD;
}

/**
 * Returns true if (x, z) lies inside the Town Square cobblestone plaza block
 * (east and west of Main Street between z=-148 and z=-16).
 */
export function isInVillagePlaza(x: number, z: number): boolean {
  return Math.abs(x) <= 58 && z >= -146 && z <= -16;
}

export const VILLAGE_BRIDGES: BridgeSpec[] = VILLAGE_X_ROADS.map((rx) => ({
  x: rx,
  z: villageRiverZ(rx),
  yaw: Math.atan2(-villageRiverSlope(rx), 1),
  width: VILLAGE_BRIDGE_WIDTH,
  length: VILLAGE_BRIDGE_LENGTH,
  deckHeight: 0.55,
}));

export const VILLAGE_RAMPS: RampSpec[] = [
  // Stunt meadow right off the main village east park (clear of all roads & houses)
  { x: 96, z: -76, yaw: Math.PI, width: 10.5, length: 18, height: 4.5 },
  { x: -96, z: -76, yaw: 0, width: 10.0, length: 17, height: 4.1 },
  // Riverside meadow jump east of Main Street
  { x: 78, z: 74, yaw: Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  { x: -82, z: 74, yaw: -Math.PI / 2, width: 10.0, length: 17, height: 4.1 },
  // Outer countryside mega-ramps around Maplebrook Village
  { x: 0, z: -410, yaw: Math.PI / 2, width: 12.0, length: 21, height: 5.4 },
  { x: 425, z: -80, yaw: Math.PI, width: 11.2, length: 19, height: 4.9 },
  { x: -425, z: -80, yaw: 0, width: 11.2, length: 19, height: 4.9 },
  { x: 80, z: 375, yaw: -Math.PI / 2, width: 11.0, length: 19, height: 4.8 },
  { x: -240, z: 375, yaw: Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  { x: 245, z: -395, yaw: -0.65, width: 10.8, length: 18, height: 4.6 },
];

function padBeforeRamp(ramp: RampSpec, gap = 12): BoostPadSpec {
  const dist = ramp.length * 0.5 + gap;
  return {
    x: ramp.x - Math.sin(ramp.yaw) * dist,
    z: ramp.z - Math.cos(ramp.yaw) * dist,
    yaw: ramp.yaw,
    width: Math.min(8.8, ramp.width * 0.8),
    length: 13,
  };
}

export const VILLAGE_BOOST_PADS: BoostPadSpec[] = [
  padBeforeRamp(VILLAGE_RAMPS[0], 12),
  padBeforeRamp(VILLAGE_RAMPS[2], 12),
  padBeforeRamp(VILLAGE_RAMPS[4], 14),
  padBeforeRamp(VILLAGE_RAMPS[5], 13),
  padBeforeRamp(VILLAGE_RAMPS[7], 13),
];

export const VILLAGE_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Main Street', x: 0, z: 12 },
  { name: 'Town Square', x: 0, z: -86 },
  { name: 'Clock Tower', x: -38, z: -112 },
  { name: 'Bakery Lane', x: 80, z: 0 },
  { name: 'Willow Creek', x: 0, z: 152 },
  { name: 'Windmill Farm', x: 245, z: -240 },
  { name: 'West Cottages', x: -240, z: -80 },
  { name: 'Orchard Park', x: -240, z: 220 },
  { name: 'South Crossing', x: 0, z: 280 },
  { name: 'North Meadow', x: 0, z: -410 },
];

export interface VillageWaypoint {
  x: number;
  z: number;
}

/**
 * Expands a closed polygon of road-intersection corners into a dense,
 * corner-filleted polyline shifted neatly into the right-hand driving lane.
 * Passing laneOffset=0 traces the exact road centerline.
 */
export function buildVillageRoadLoop(
  corners: VillageWaypoint[],
  stepDist = 28,
  cornerRadius = 6.5
): VillageWaypoint[] {
  const n = corners.length;
  if (n < 3) return corners;
  const out: VillageWaypoint[] = [];

  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];

    const dxIn = curr.x - prev.x;
    const dzIn = curr.z - prev.z;
    const lenIn = Math.max(0.001, Math.hypot(dxIn, dzIn));
    const uxIn = dxIn / lenIn;
    const uzIn = dzIn / lenIn;

    const dxOut = next.x - curr.x;
    const dzOut = next.z - curr.z;
    const lenOut = Math.max(0.001, Math.hypot(dxOut, dzOut));
    const uxOut = dxOut / lenOut;
    const uzOut = dzOut / lenOut;

    const rad = Math.min(cornerRadius, lenIn * 0.25, lenOut * 0.25);
    const startX = curr.x - uxIn * rad;
    const startZ = curr.z - uzIn * rad;
    const endX = curr.x + uxOut * rad;
    const endZ = curr.z + uzOut * rad;

    // Gentle quadratic curve through the intersection corner
    const dot = uxIn * uxOut + uzIn * uzOut;
    if (dot < 0.96) {
      out.push({ x: startX, z: startZ });
      out.push({
        x: 0.25 * startX + 0.5 * curr.x + 0.25 * endX,
        z: 0.25 * startZ + 0.5 * curr.z + 0.25 * endZ,
      });
      out.push({ x: endX, z: endZ });
    } else {
      out.push({ x: curr.x, z: curr.z });
    }

    // Subdivide straight segment from end -> nextStart so vehicles stay dead-on the road
    const nextCorner = corners[(i + 1) % n];
    const nextAfter = corners[(i + 2) % n];
    const nDxOut = nextAfter.x - nextCorner.x;
    const nDzOut = nextAfter.z - nextCorner.z;
    const nLenOut = Math.max(0.001, Math.hypot(nDxOut, nDzOut));
    const nextRad = Math.min(cornerRadius, lenOut * 0.25, nLenOut * 0.25);
    const segLen = lenOut - rad - nextRad;
    if (segLen > stepDist) {
      const steps = Math.floor(segLen / stepDist);
      for (let s = 1; s < steps; s++) {
        const d = (s / steps) * segLen;
        out.push({ x: endX + uxOut * d, z: endZ + uzOut * d });
      }
    }
  }

  return out;
}

/**
 * Generates crisp procedural 3D village road meshes:
 * - Two-lane asphalt strips with dashed yellow centerlines & white shoulder lines
 * - Elevated concrete sidewalks flanking each road block
 * - Zebra crosswalk intersections
 * - Cobblestone Town Square plaza aprons
 * - Subtle lane stop bars
 */
export function createVillageRoadMeshes(maxAnisotropy: number): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.CanvasTexture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = (t: THREE.CanvasTexture): THREE.CanvasTexture => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    textures.push(t);
    return t;
  };
  const trackLinearTex = (t: THREE.CanvasTexture, isAO = false): THREE.CanvasTexture => {
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = maxAnisotropy;
    if (isAO) t.channel = 0;
    textures.push(t);
    return t;
  };
  const makePBRSet = (
    src: HTMLCanvasElement,
    size: number,
    normalStrength: number,
    roughMin: number,
    roughMax: number,
    aoMin: number,
    aoMax: number,
    wrapS: THREE.Wrapping,
    wrapT: THREE.Wrapping
  ) => {
    const { normalCanvas, roughCanvas, aoCanvas } = buildPBRMapsFromCanvas(
      src,
      size,
      normalStrength,
      roughMin,
      roughMax,
      aoMin,
      aoMax
    );
    const normalMap = trackLinearTex(new THREE.CanvasTexture(normalCanvas));
    const roughnessMap = trackLinearTex(new THREE.CanvasTexture(roughCanvas));
    const aoMap = trackLinearTex(new THREE.CanvasTexture(aoCanvas), true);
    normalMap.wrapS = wrapS;
    normalMap.wrapT = wrapT;
    roughnessMap.wrapS = wrapS;
    roughnessMap.wrapT = wrapT;
    aoMap.wrapS = wrapS;
    aoMap.wrapT = wrapT;
    return { normalMap, roughnessMap, aoMap };
  };
  const cloneLinearWithRepeat = (base: THREE.CanvasTexture, rx: number, ry: number, isAO = false) => {
    const c = base.clone();
    c.colorSpace = THREE.NoColorSpace;
    if (isAO) c.channel = 0;
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    textures.push(c);
    return c;
  };

  // 1. High-resolution two-lane asphalt texture (U = road width, V = length)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#333b45';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle asphalt aggregate speckle
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 4200; i++) {
    const shade = 40 + Math.floor(rand() * 28);
    rCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    rCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  // Faint tire wear tracks in each lane
  rCtx.fillStyle = 'rgba(20, 24, 30, 0.24)';
  rCtx.fillRect(46, 0, 32, 256);
  rCtx.fillRect(178, 0, 32, 256);
  // Crisp white outer edge lines
  rCtx.fillStyle = '#e5e7eb';
  rCtx.fillRect(10, 0, 6, 256);
  rCtx.fillRect(240, 0, 6, 256);
  // Subtle dark curb gutter tint right at edges
  rCtx.fillStyle = '#252b33';
  rCtx.fillRect(0, 0, 6, 256);
  rCtx.fillRect(250, 0, 6, 256);
  // Warm amber dashed center line
  rCtx.fillStyle = '#facc15';
  rCtx.fillRect(123, 24, 10, 102);
  rCtx.fillRect(123, 152, 10, 82);

  const asphaltBaseTex = trackTex(new THREE.CanvasTexture(roadCanvas));
  asphaltBaseTex.wrapS = THREE.ClampToEdgeWrapping;
  asphaltBaseTex.wrapT = THREE.RepeatWrapping;
  const asphaltPBR = makePBRSet(
    roadCanvas,
    256,
    2.4,
    0.76,
    0.94,
    0.62,
    1.0,
    THREE.ClampToEdgeWrapping,
    THREE.RepeatWrapping
  );

  // 2. Concrete sidewalk paving texture
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 128;
  swCanvas.height = 128;
  const swCtx = swCanvas.getContext('2d')!;
  swCtx.fillStyle = '#c5c1b8';
  swCtx.fillRect(0, 0, 128, 128);
  swCtx.strokeStyle = '#9e998e';
  swCtx.lineWidth = 3;
  for (let y = 0; y <= 128; y += 32) {
    swCtx.beginPath();
    swCtx.moveTo(0, y);
    swCtx.lineTo(128, y);
    swCtx.stroke();
  }
  for (let x = 0; x <= 128; x += 64) {
    swCtx.beginPath();
    swCtx.moveTo(x, 0);
    swCtx.lineTo(x, 128);
    swCtx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    const shade = 175 + Math.floor(rand() * 35);
    swCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
    swCtx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }
  const sidewalkTex = trackTex(new THREE.CanvasTexture(swCanvas));
  sidewalkTex.wrapS = THREE.RepeatWrapping;
  sidewalkTex.wrapT = THREE.RepeatWrapping;
  const sidewalkPBR = makePBRSet(
    swCanvas,
    128,
    2.6,
    0.78,
    0.94,
    0.55,
    1.0,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping
  );

  // 3. Intersection box texture with 4 zebra crosswalks
  const ixCanvas = document.createElement('canvas');
  ixCanvas.width = 256;
  ixCanvas.height = 256;
  const ixCtx = ixCanvas.getContext('2d')!;
  ixCtx.fillStyle = '#333b45';
  ixCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const shade = 42 + Math.floor(rand() * 24);
    ixCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ixCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ixCtx.fillStyle = '#f1f5f9';
  const stripes = 6;
  for (let s = 0; s < stripes; s++) {
    const p = 28 + s * 36;
    // Top & bottom crosswalks
    ixCtx.fillRect(p, 8, 20, 28);
    ixCtx.fillRect(p, 220, 20, 28);
    // Left & right crosswalks
    ixCtx.fillRect(8, p, 28, 20);
    ixCtx.fillRect(220, p, 28, 20);
  }
  const intersectionTex = trackTex(new THREE.CanvasTexture(ixCanvas));
  const intersectionPBR = makePBRSet(
    ixCanvas,
    256,
    2.2,
    0.74,
    0.94,
    0.66,
    1.0,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );

  // 4. Cobblestone texture for Town Square plaza
  const cobCanvas = document.createElement('canvas');
  cobCanvas.width = 128;
  cobCanvas.height = 128;
  const cCtx = cobCanvas.getContext('2d')!;
  cCtx.fillStyle = '#8b8378';
  cCtx.fillRect(0, 0, 128, 128);
  const cobPalette = ['#c9b99e', '#b9a88e', '#d2c5ae', '#a89a84'];
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 5; col++) {
      cCtx.fillStyle = cobPalette[Math.floor(rand() * cobPalette.length)];
      cCtx.fillRect(col * 32 + off + 2, row * 16 + 2, 28, 12);
    }
  }
  const cobbleTex = trackTex(new THREE.CanvasTexture(cobCanvas));
  cobbleTex.wrapS = THREE.RepeatWrapping;
  cobbleTex.wrapT = THREE.RepeatWrapping;
  cobbleTex.repeat.set(9, 18);
  const cobblePBR = makePBRSet(
    cobCanvas,
    128,
    3.6,
    0.72,
    0.96,
    0.45,
    1.0,
    THREE.RepeatWrapping,
    THREE.RepeatWrapping
  );
  cobblePBR.normalMap.repeat.set(9, 18);
  cobblePBR.roughnessMap.repeat.set(9, 18);
  cobblePBR.aoMap.repeat.set(9, 18);

  const roadY = VILLAGE_GROUND_Y + 0.08;
  const sidewalkY = VILLAGE_GROUND_Y + 0.14;
  const halfR = VILLAGE_ROAD_WIDTH * 0.5;

  const intersectionMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: intersectionTex,
      normalMap: intersectionPBR.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: intersectionPBR.roughnessMap,
      aoMap: intersectionPBR.aoMap,
      aoMapIntensity: 0.6,
      roughness: 1.0,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d1c6,
      normalMap: sidewalkPBR.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: sidewalkPBR.roughnessMap,
      aoMap: sidewalkPBR.aoMap,
      aoMapIntensity: 0.55,
      roughness: 1.0,
      metalness: 0.02,
    })
  );

  const cobbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobbleTex,
      normalMap: cobblePBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: cobblePBR.roughnessMap,
      aoMap: cobblePBR.aoMap,
      aoMapIntensity: 0.85,
      roughness: 1.0,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Build reusable texture clone per road segment length so dashed lines never stretch
  const addRoadSegment = (
    cx: number,
    cz: number,
    length: number,
    alongX: boolean
  ) => {
    if (length <= 1) return;
    const roadRepT = Math.max(1, length / 18);
    const texClone = asphaltBaseTex.clone();
    texClone.needsUpdate = true;
    texClone.repeat.set(1, roadRepT);
    textures.push(texClone);

    const segMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: texClone,
        normalMap: cloneLinearWithRepeat(asphaltPBR.normalMap, 1, roadRepT),
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: cloneLinearWithRepeat(asphaltPBR.roughnessMap, 1, roadRepT),
        aoMap: cloneLinearWithRepeat(asphaltPBR.aoMap, 1, roadRepT, true),
        aoMapIntensity: 0.6,
        roughness: 1.0,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );

    const geo = trackGeo(new THREE.PlaneGeometry(VILLAGE_ROAD_WIDTH, length));
    geo.rotateX(-Math.PI / 2);
    if (alongX) geo.rotateY(Math.PI / 2);

    const mesh = new THREE.Mesh(geo, segMat);
    mesh.position.set(cx, roadY, cz);
    mesh.receiveShadow = true;
    group.add(mesh);

    // Sidewalks flanking both edges of this road segment
    const swRepT = Math.max(1, length / 10);
    const swTexClone = sidewalkTex.clone();
    swTexClone.needsUpdate = true;
    swTexClone.repeat.set(1, swRepT);
    textures.push(swTexClone);

    const swMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: swTexClone,
        normalMap: cloneLinearWithRepeat(sidewalkPBR.normalMap, 1, swRepT),
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: cloneLinearWithRepeat(sidewalkPBR.roughnessMap, 1, swRepT),
        aoMap: cloneLinearWithRepeat(sidewalkPBR.aoMap, 1, swRepT, true),
        aoMapIntensity: 0.72,
        roughness: 1.0,
        metalness: 0.02,
      })
    );

    const swOffset = halfR + VILLAGE_SIDEWALK_WIDTH * 0.5;
    const swGeo = trackGeo(new THREE.BoxGeometry(VILLAGE_SIDEWALK_WIDTH, 0.22, length));
    if (alongX) swGeo.rotateY(Math.PI / 2);

    [-swOffset, swOffset].forEach((side) => {
      const sw = new THREE.Mesh(swGeo, swMat);
      if (alongX) {
        sw.position.set(cx, sidewalkY - 0.05, cz + side);
      } else {
        sw.position.set(cx + side, sidewalkY - 0.05, cz);
      }
      sw.receiveShadow = true;
      group.add(sw);

      // Subtle crisp curb rim
      const curbGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.26, length));
      if (alongX) curbGeo.rotateY(Math.PI / 2);
      const curb = new THREE.Mesh(curbGeo, curbMat);
      const curbPos = side > 0 ? halfR + 0.14 : -halfR - 0.14;
      if (alongX) {
        curb.position.set(cx, sidewalkY - 0.03, cz + curbPos);
      } else {
        curb.position.set(cx + curbPos, sidewalkY - 0.03, cz);
      }
      curb.receiveShadow = true;
      group.add(curb);
    });
  };

  // Place intersection crosswalk squares at every junction
  const ixGeo = trackGeo(new THREE.PlaneGeometry(VILLAGE_ROAD_WIDTH + 0.4, VILLAGE_ROAD_WIDTH + 0.4));
  ixGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < VILLAGE_X_ROADS.length; i++) {
    for (let j = 0; j < VILLAGE_Z_ROADS.length; j++) {
      const ix = new THREE.Mesh(ixGeo, intersectionMat);
      ix.position.set(VILLAGE_X_ROADS[i], roadY + 0.008, VILLAGE_Z_ROADS[j]);
      ix.receiveShadow = true;
      group.add(ix);
    }
  }

  // E–W road segments between consecutive X junctions
  for (let j = 0; j < VILLAGE_Z_ROADS.length; j++) {
    const rz = VILLAGE_Z_ROADS[j];
    for (let i = 0; i < VILLAGE_X_ROADS.length - 1; i++) {
      const x0 = VILLAGE_X_ROADS[i] + halfR;
      const x1 = VILLAGE_X_ROADS[i + 1] - halfR;
      addRoadSegment((x0 + x1) * 0.5, rz, x1 - x0, true);
    }
  }

  // N–S road segments between consecutive Z junctions (clipped cleanly at each bridge!)
  for (let i = 0; i < VILLAGE_X_ROADS.length; i++) {
    const rx = VILLAGE_X_ROADS[i];
    const brZ = villageRiverZ(rx);
    const brGap = VILLAGE_BRIDGE_LENGTH * 0.47;

    for (let j = 0; j < VILLAGE_Z_ROADS.length - 1; j++) {
      const zStart = VILLAGE_Z_ROADS[j] + halfR;
      const zEnd = VILLAGE_Z_ROADS[j + 1] - halfR;

      if (brZ > zStart && brZ < zEnd) {
        // Split cleanly at the stone creek bridge so road never pokes across water
        const nEnd = brZ - brGap;
        const sStart = brZ + brGap;
        if (nEnd > zStart + 1) addRoadSegment(rx, (zStart + nEnd) * 0.5, nEnd - zStart, false);
        if (zEnd > sStart + 1) addRoadSegment(rx, (sStart + zEnd) * 0.5, zEnd - sStart, false);
      } else {
        addRoadSegment(rx, (zStart + zEnd) * 0.5, zEnd - zStart, false);
      }
    }
  }

  // Cobblestone Town Square plazas on both sides of Main Street (between z=-146 and z=-16)
  const plazaGeo = trackGeo(new THREE.PlaneGeometry(46, 128));
  plazaGeo.rotateX(-Math.PI / 2);
  [-33, 33].forEach((px) => {
    const plaza = new THREE.Mesh(plazaGeo, cobbleMat);
    plaza.position.set(px, VILLAGE_GROUND_Y + 0.055, -81);
    plaza.receiveShadow = true;
    group.add(plaza);
  });

  // Gentle circular crosswalk border at Spawn (Main & High Street)
  const centerCircleGeo = trackGeo(new THREE.RingGeometry(4.2, 4.9, 32));
  centerCircleGeo.rotateX(-Math.PI / 2);
  const centerCircleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const centerCircle = new THREE.Mesh(centerCircleGeo, centerCircleMat);
  centerCircle.position.set(0, roadY + 0.02, 0);
  group.add(centerCircle);

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
