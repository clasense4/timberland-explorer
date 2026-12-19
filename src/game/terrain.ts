import * as THREE from 'three';
import type { BridgeSpec, MapId, RampSpec, ZoneLabel } from './types';
import type { ProceduralTextureSet } from './textures';

export const WORLD_RADIUS = 400;
export const TERRAIN_SIZE = 1120;
export const WATER_LEVEL = -0.45;

export const TIMBERLAND_RAMPS: RampSpec[] = [
  { x: 22, z: -32, yaw: 0.28, width: 8.0, length: 13, height: 2.8 },
  { x: 88, z: -96, yaw: -0.7, width: 9.0, length: 14, height: 3.4 },
  { x: 132, z: -58, yaw: 2.3, width: 8.5, length: 14, height: 3.1 },
  { x: -64, z: 72, yaw: 1.05, width: 8.0, length: 13, height: 2.8 },
  { x: -165, z: -36, yaw: -0.4, width: 8.5, length: 14, height: 3.2 },
  { x: 24, z: 156, yaw: 1.7, width: 8.5, length: 14, height: 3.0 },
  { x: 210, z: 95, yaw: -1.1, width: 9.0, length: 15, height: 3.5 },
  { x: -195, z: 165, yaw: 0.65, width: 8.5, length: 14, height: 3.2 },
  { x: 45, z: -245, yaw: 2.8, width: 9.0, length: 15, height: 3.4 },
  { x: -240, z: -140, yaw: -0.95, width: 8.5, length: 14, height: 3.1 },
];

export const TIMBERLAND_BRIDGES: BridgeSpec[] = [
  { x: -16, z: -86, yaw: 0.15, width: 9.0, length: 28, deckHeight: 0.9 },
  { x: 135, z: -48, yaw: -0.68, width: 9.0, length: 28, deckHeight: 0.9 },
  { x: -190, z: -98, yaw: 0.32, width: 9.0, length: 28, deckHeight: 0.9 },
];

export const TIMBERLAND_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Base Clearing', x: 0, z: 16 },
  { name: 'Crystal Creek', x: 16, z: -98 },
  { name: 'Lookout Peak', x: -150, z: -150 },
  { name: 'Jump Meadow', x: 132, z: -46 },
  { name: 'Whispering Pines', x: 195, z: 175 },
  { name: 'Cedar Summit', x: 210, z: -165 },
  { name: 'Sunny Knoll', x: -62, z: 195 },
];

export const CANYON_RAMPS: RampSpec[] = [
  { x: 18, z: -28, yaw: 0.12, width: 9.0, length: 14, height: 3.2 },
  { x: 76, z: 48, yaw: 1.15, width: 9.5, length: 15, height: 3.6 },
  { x: -72, z: -58, yaw: -0.6, width: 9.0, length: 14, height: 3.3 },
  { x: 152, z: -98, yaw: 2.05, width: 9.5, length: 16, height: 3.8 },
  { x: -145, z: 96, yaw: 0.42, width: 9.0, length: 15, height: 3.4 },
  { x: 12, z: 172, yaw: -1.4, width: 9.5, length: 15, height: 3.6 },
  { x: -205, z: -165, yaw: 0.85, width: 9.0, length: 15, height: 3.4 },
  { x: 218, z: 128, yaw: -2.15, width: 9.5, length: 16, height: 3.9 },
  { x: -38, z: -212, yaw: 1.65, width: 9.5, length: 15, height: 3.7 },
  { x: 190, z: -215, yaw: -0.5, width: 9.0, length: 15, height: 3.5 },
];

export const CANYON_BRIDGES: BridgeSpec[] = [
  { x: -28, z: 68, yaw: 0.35, width: 9.5, length: 30, deckHeight: 1.0 },
  { x: 112, z: 74, yaw: -0.45, width: 9.5, length: 30, deckHeight: 1.0 },
  { x: -172, z: 32, yaw: 0.18, width: 9.5, length: 30, deckHeight: 1.0 },
];

export const CANYON_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Canyon Camp', x: 0, z: 16 },
  { name: 'Mirage Oasis', x: 105, z: 82 },
  { name: 'Mesa Outpost', x: -145, z: -145 },
  { name: 'Dune Bowl', x: 168, z: -90 },
  { name: 'Sunstone Arch', x: 205, z: 140 },
  { name: 'Rattlesnake Wash', x: -55, z: 76 },
  { name: 'Sunset Flats', x: -185, z: 175 },
];

// Active map pointer so pure terrain physics helpers remain fast and ergonomic
let activeMapId: MapId = 'timberland';

export function setActiveTerrainMap(mapId: MapId): void {
  activeMapId = mapId;
}

export function getActiveTerrainMap(): MapId {
  return activeMapId;
}

export function getMapRamps(mapId: MapId = activeMapId): RampSpec[] {
  return mapId === 'canyon' ? CANYON_RAMPS : TIMBERLAND_RAMPS;
}

export function getMapBridges(mapId: MapId = activeMapId): BridgeSpec[] {
  return mapId === 'canyon' ? CANYON_BRIDGES : TIMBERLAND_BRIDGES;
}

export function getMapZoneLabels(mapId: MapId = activeMapId): ZoneLabel[] {
  return mapId === 'canyon' ? CANYON_ZONE_LABELS : TIMBERLAND_ZONE_LABELS;
}

// Keep legacy exports referencing Timberland arrays for safety
export const RAMPS = TIMBERLAND_RAMPS;
export const BRIDGES = TIMBERLAND_BRIDGES;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes signed distance to the winding creek / canyon oasis wash.
 */
export function creekSignedDistance(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'canyon') {
    const curveZ = 64 + Math.sin(x * 0.015 + 0.6) * 28 - Math.cos(x * 0.026) * 14;
    const dWash = Math.abs(z - curveZ);
    // Main turquoise oasis lagoon
    const oasisMain = Math.hypot(x - 102, z - 88) - 26;
    // Western desert spring pool
    const oasisWest = Math.hypot(x + 150, z - 42) - 20;
    return Math.min(dWash, oasisMain + 5, oasisWest + 5);
  }

  const curveZ = -88 + Math.sin(x * 0.014) * 32 + Math.cos(x * 0.028) * 11;
  const dMain = Math.abs(z - curveZ);
  // Alpine lake near (64, -74)
  const pondDist = Math.hypot(x - 64, z + 74) - 24;
  // Second mountain tarn near (-145, -108)
  const tarnDist = Math.hypot(x + 145, z + 108) - 20;
  return Math.min(dMain, pondDist + 6, tarnDist + 6);
}

/**
 * Returns 0..1 indicating proximity to dirt exploration loop trails.
 */
export function trailFactorAt(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'canyon') {
    // Sweeping figure-8 / canyon rally track
    const rx = x / 185;
    const rz = z / 160;
    const angle = Math.atan2(rz, rx);
    const targetR = 1.0 + 0.14 * Math.cos(angle * 2.0 - 0.5) + 0.08 * Math.sin(angle * 4.0);
    const r = Math.hypot(rx, rz);
    const distOuter = Math.abs(r - targetR) * 155;

    // Fast oval dune track
    const ir = Math.hypot(x / 88, z / 62);
    const distInner = Math.abs(ir - 1.0) * 68;

    // Straight desert runway through Canyon Camp (0, 0)
    const distRunway = Math.abs(z) < 175 ? Math.abs(x - Math.sin(z * 0.02) * 12) : 999;

    const d = Math.min(distOuter, distInner, distRunway);
    return 1 - smoothstep(4.2, 10.5, d);
  }

  const rx = x / 165;
  const rz = z / 150;
  const angle = Math.atan2(rz, rx);
  const targetR = 1.0 + 0.16 * Math.sin(angle * 3.0 + 0.4);
  const r = Math.hypot(rx, rz);
  const distToOuterLoop = Math.abs(r - targetR) * 145;

  // Inner meadow loop
  const ir = Math.hypot(x / 72, z / 68);
  const distToInnerLoop = Math.abs(ir - 1.0) * 68;

  // Central meadow connector through spawn (0, 0)
  const distToCenterRoad =
    Math.abs(x * 0.85 + z * 0.52) < 180 ? Math.abs(x * 0.52 - z * 0.85) : 999;

  const d = Math.min(distToOuterLoop, distToInnerLoop, distToCenterRoad);
  return 1 - smoothstep(3.5, 9.5, d);
}

/**
 * Helper for flat-topped stepped sandstone mesas.
 */
function mesaHeight(x: number, z: number, cx: number, cz: number, radius: number, peakH: number): number {
  const d = Math.hypot(x - cx, z - cz);
  const raw = 1 - smoothstep(radius * 0.55, radius, d);
  if (raw <= 0) return 0;
  // Subtle terraced shelf step for red-rock mesa silhouette
  const shelf = raw < 0.45 ? raw * 1.15 : raw < 0.72 ? 0.52 + (raw - 0.45) * 1.78 : 1.0;
  return Math.min(1, shelf) * peakH;
}

/**
 * Pure analytical terrain heightfield for both maps.
 */
export function groundHeightAt(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'canyon') {
    const spawnDist = Math.hypot(x, z);
    const spawnFlatten = smoothstep(18, 48, spawnDist);

    // Sweeping desert dunes & smooth bowls for high-speed buggy jumps
    const dunes =
      Math.sin(x * 0.022 + Math.cos(z * 0.014) * 1.2) * 3.8 +
      Math.cos(z * 0.028 - x * 0.01) * 2.4 +
      Math.sin((x - z) * 0.012) * 3.2;

    // Dramatic stepped red-rock mesas around the canyon
    const outpostMesa = mesaHeight(x, z, -145, -145, 76, 17.5);
    const eastButte = mesaHeight(x, z, 215, -155, 68, 22.0);
    const southButte = mesaHeight(x, z, -195, 180, 72, 18.0);
    const northRidge = mesaHeight(x, z, 40, -240, 82, 15.5);

    // Towering layered sandstone canyon rim walls
    const r = Math.hypot(x, z);
    const rimT = smoothstep(325, 495, r);
    const rimAngle = Math.atan2(z, x);
    const wallMod =
      0.8 +
      0.22 * Math.sin(rimAngle * 9.0 + 0.3) +
      0.14 * Math.cos(rimAngle * 15.0 - 0.8);
    // Terraced cliff effect on the outer wall
    const wallRaw = rimT * 1.15;
    const terraced = wallRaw < 0.38 ? wallRaw * 1.3 : wallRaw < 0.65 ? 0.49 + (wallRaw - 0.38) * 1.9 : 1.0;
    const canyonRim = Math.min(1.25, terraced) * terraced * 68 * wallMod;

    let h =
      (dunes + 1.4) * spawnFlatten +
      outpostMesa +
      eastButte +
      southButte +
      northRidge +
      canyonRim;

    // Slightly flatten Dune Bowl racing track
    const bowlDist = Math.hypot(x - 168, z + 90);
    if (bowlDist < 65) {
      const bowlT = 1 - smoothstep(18, 65, bowlDist);
      h = THREE.MathUtils.lerp(h, 0.8 + Math.sin(bowlDist * 0.14) * 0.9, bowlT * 0.65);
    }

    h = Math.max(0.28, h);

    // Carve winding canyon wash and turquoise oasis lagoons
    const washD = creekSignedDistance(x, z, 'canyon');
    const washCarve = 1 - smoothstep(7.0, 18.5, washD);
    if (washCarve > 0) {
      h = THREE.MathUtils.lerp(h, -1.25, washCarve);
    }

    return h;
  }

  // Timberland Valley (original heightfield)
  const spawnDist = Math.hypot(x, z);
  const spawnFlatten = smoothstep(14, 42, spawnDist);

  const rolling =
    Math.sin(x * 0.016) * Math.cos(z * 0.015) * 4.8 +
    Math.sin(x * 0.038 + 1.1) * Math.sin(z * 0.034) * 2.1 +
    Math.cos((x + z) * 0.009) * 3.2;

  const hillDist = Math.hypot(x + 150, z + 150);
  const lookoutHill = Math.max(0, 1 - smoothstep(14, 88, hillDist)) * 18.5;

  const ridgeDist = Math.hypot(x - 195, z - 175);
  const pineRidge = Math.max(0, 1 - smoothstep(16, 98, ridgeDist)) * 16.0;

  const knollDist = Math.hypot(x + 62, z - 195);
  const sunnyKnoll = Math.max(0, 1 - smoothstep(12, 76, knollDist)) * 12.5;

  const cedarDist = Math.hypot(x - 210, z + 165);
  const cedarSummit = Math.max(0, 1 - smoothstep(15, 86, cedarDist)) * 15.0;

  const r = Math.hypot(x, z);
  const rimT = smoothstep(330, 520, r);
  const mountainNoise =
    0.74 +
    0.26 * Math.sin(Math.atan2(z, x) * 7.0 + 0.5) +
    0.18 * Math.cos(Math.atan2(z, x) * 13.0);
  const mountainRim = rimT * rimT * 74 * mountainNoise;

  let h =
    rolling * spawnFlatten +
    lookoutHill +
    pineRidge +
    sunnyKnoll +
    cedarSummit +
    mountainRim;

  h = Math.max(0.22, h);

  const creekD = creekSignedDistance(x, z, 'timberland');
  const creekCarve = 1 - smoothstep(6.5, 17.5, creekD);
  if (creekCarve > 0) {
    const targetBed = -1.35;
    h = THREE.MathUtils.lerp(h, targetBed, creekCarve);
  }

  return h;
}

export interface RampSample {
  height: number;
  slope: number;
  lipSlope: number;
  upX: number;
  upZ: number;
  t: number;
}

/**
 * Samples the drivable ramp directly under (x, z), writing surface height,
 * local Bezier slope, lip slope, uphill unit vector, and normalized progress t.
 */
export function sampleRampAt(
  x: number,
  z: number,
  out: RampSample,
  mapId: MapId = activeMapId
): boolean {
  const ramps = getMapRamps(mapId);
  let found = false;
  let bestY = -Infinity;

  for (let i = 0; i < ramps.length; i++) {
    const ramp = ramps[i];
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    // Inverse of Three.js rotation.y = ramp.yaw:
    // lx = dx*cos - dz*sin, lz = dx*sin + dz*cos
    const cos = Math.cos(ramp.yaw);
    const sin = Math.sin(ramp.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfW = ramp.width * 0.5;
    const halfL = ramp.length * 0.5;
    if (Math.abs(lx) <= halfW + 0.06 && Math.abs(lz) <= halfL + 0.06) {
      const t = Math.max(0, Math.min(1, (lz + halfL) / ramp.length));
      const baseH = groundHeightAt(ramp.x, ramp.z, mapId);
      // Exact quadratic Bezier matching ExtrudeGeometry shape: P0=0.02, P1=0.36*H, P2=H
      const oneMinusT = 1 - t;
      const rampOffset =
        oneMinusT * oneMinusT * 0.02 +
        2 * oneMinusT * t * (ramp.height * 0.36) +
        t * t * ramp.height;
      const rampSurface = baseH + rampOffset;
      if (rampSurface > bestY) {
        bestY = rampSurface;
        const dHdt =
          2 * oneMinusT * (ramp.height * 0.36 - 0.02) +
          2 * t * (ramp.height - ramp.height * 0.36);
        out.height = rampSurface;
        out.slope = dHdt / ramp.length;
        out.lipSlope = (2 * (ramp.height - ramp.height * 0.36)) / ramp.length;
        out.upX = sin;
        out.upZ = cos;
        out.t = t;
        found = true;
      }
    }
  }

  return found;
}

/**
 * Evaluates full drivable surface height including stunt ramps and bridges.
 * When `maxSupportY` is supplied, elevated ramp/bridge surfaces higher than
 * `maxSupportY` are ignored so vehicles under a bridge or beside a tall ramp
 * wall stay on the lower surface instead of snapping upward onto the deck.
 */
export function surfaceHeightAt(
  x: number,
  z: number,
  mapId: MapId = activeMapId,
  maxSupportY?: number
): number {
  let h = groundHeightAt(x, z, mapId);
  const ramps = getMapRamps(mapId);
  const bridges = getMapBridges(mapId);

  for (let i = 0; i < ramps.length; i++) {
    const ramp = ramps[i];
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    const cos = Math.cos(ramp.yaw);
    const sin = Math.sin(ramp.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfW = ramp.width * 0.5;
    const halfL = ramp.length * 0.5;
    if (Math.abs(lx) <= halfW + 0.06 && Math.abs(lz) <= halfL + 0.06) {
      const t = Math.max(0, Math.min(1, (lz + halfL) / ramp.length));
      const baseH = groundHeightAt(ramp.x, ramp.z, mapId);
      // Exact quadratic Bezier matching ExtrudeGeometry shape: P0=0.02, P1=0.36*H, P2=H
      const oneMinusT = 1 - t;
      const rampOffset =
        oneMinusT * oneMinusT * 0.02 +
        2 * oneMinusT * t * (ramp.height * 0.36) +
        t * t * ramp.height;
      const rampSurface = baseH + rampOffset;
      if (
        rampSurface > h &&
        (maxSupportY === undefined || rampSurface <= maxSupportY)
      ) {
        h = rampSurface;
      }
    }
  }

  for (let i = 0; i < bridges.length; i++) {
    const br = bridges[i];
    const dx = x - br.x;
    const dz = z - br.z;
    const cos = Math.cos(br.yaw);
    const sin = Math.sin(br.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfW = br.width * 0.5;
    const halfL = br.length * 0.5;
    if (Math.abs(lx) <= halfW + 0.06 && Math.abs(lz) <= halfL + 0.06) {
      const normZ = Math.max(-1, Math.min(1, lz / halfL));
      const arch = (1 - normZ * normZ) * 1.25;
      const deckY = br.deckHeight + arch;
      if (
        deckY > h &&
        (maxSupportY === undefined || deckY <= maxSupportY)
      ) {
        h = deckY;
      }
    }
  }

  return h;
}

export function getZoneNameAt(x: number, z: number, mapId: MapId = activeMapId): string {
  if (mapId === 'canyon') {
    if (groundHeightAt(x, z, 'canyon') < WATER_LEVEL + 0.08) return 'Mirage Oasis';
    if (Math.hypot(x + 145, z + 145) < 74) return 'Mesa Outpost';
    if (Math.hypot(x - 168, z + 90) < 68) return 'Dune Bowl';
    if (Math.hypot(x - 205, z - 140) < 72) return 'Sunstone Arch';
    if (Math.hypot(x + 55, z - 76) < 60) return 'Rattlesnake Wash';
    if (Math.hypot(x + 185, z - 175) < 70) return 'Sunset Flats';
    if (Math.hypot(x, z) < 42) return 'Canyon Camp';
    if (Math.hypot(x, z) > 315) return 'Rim Cliffs';
    return 'Red Rock Canyon';
  }

  if (groundHeightAt(x, z, 'timberland') < WATER_LEVEL + 0.08) return 'Crystal Creek';
  if (Math.hypot(x + 150, z + 150) < 70) return 'Lookout Peak';
  if (Math.hypot(x - 110, z + 78) < 64) return 'Jump Meadow';
  if (Math.hypot(x - 195, z - 175) < 76) return 'Whispering Pines';
  if (Math.hypot(x - 210, z + 165) < 68) return 'Cedar Summit';
  if (Math.hypot(x + 62, z - 195) < 60) return 'Sunny Knoll';
  if (Math.hypot(x, z) < 38) return 'Base Clearing';
  if (Math.hypot(x, z) > 315) return 'Alpine Foothills';
  return 'Timberland Valley';
}

export function createTerrainAndWater(
  textures: ProceduralTextureSet,
  mapId: MapId = activeMapId
): {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const isCanyon = mapId === 'canyon';

  const segments = 240;
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();

  // Forest palette
  const cMeadow = new THREE.Color('#4c8c42');
  const cPineFloor = new THREE.Color('#326334');
  const cDirtTrail = new THREE.Color('#9e7b56');
  const cSand = new THREE.Color('#b69d74');
  const cRock = new THREE.Color('#6f757a');
  const cSnow = new THREE.Color('#e8eff5');

  // Canyon desert palette with stratified sandstone layers
  const cDesertSand = new THREE.Color('#e4be7e');
  const cWarmDune = new THREE.Color('#d89c60');
  const cCanyonTrack = new THREE.Color('#a45a36');
  const cOasisBank = new THREE.Color('#7ca355');
  const cStrataRed = new THREE.Color('#b84d33');
  const cStrataTerracotta = new THREE.Color('#cc6e42');
  const cStrataCream = new THREE.Color('#e5c39c');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeightAt(x, z, mapId);
    pos.setY(i, h);

    const trail = trailFactorAt(x, z, mapId);
    const creekD = creekSignedDistance(x, z, mapId);
    const r = Math.hypot(x, z);

    if (isCanyon) {
      const dunePatch = 0.5 + 0.5 * Math.sin(x * 0.02 + z * 0.014);
      tmpColor.copy(cDesertSand).lerp(cWarmDune, dunePatch * 0.7);

      if (trail > 0.02) {
        tmpColor.lerp(cCanyonTrack, trail * 0.85);
      }

      // Lush grassy rim right beside oasis water
      if (h < WATER_LEVEL + 0.9 && creekD < 26) {
        const bankT = 1 - smoothstep(WATER_LEVEL + 0.05, WATER_LEVEL + 0.9, h);
        tmpColor.lerp(cOasisBank, bankT * 0.55);
      }

      // Stratified red-rock horizontal bands on mesas & canyon rim walls
      if (h > 8.0 || r > 325) {
        const mesaT = smoothstep(8.0, 14.5, h);
        const strataWave = Math.sin(h * 0.95) * 0.5 + 0.5;
        const bandColor = strataWave < 0.42 ? cStrataRed : strataWave < 0.78 ? cStrataTerracotta : cStrataCream;
        tmpColor.lerp(bandColor, mesaT * 0.92);
      }

      const micro = Math.sin(x * 0.24) * Math.cos(z * 0.22) * 0.028;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 8 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.76;
        colors[i * 3 + 1] *= 0.84;
        colors[i * 3 + 2] *= 0.86;
      }
    } else {
      const forestPatch = 0.5 + 0.5 * Math.sin(x * 0.025) * Math.cos(z * 0.025);
      tmpColor.copy(cMeadow).lerp(cPineFloor, forestPatch * 0.72);

      if (trail > 0.02) {
        tmpColor.lerp(cDirtTrail, trail * 0.88);
      }

      if (h < WATER_LEVEL + 0.65) {
        const bankT = 1 - smoothstep(WATER_LEVEL - 0.5, WATER_LEVEL + 0.65, h);
        tmpColor.lerp(cSand, bankT * 0.85);
      }

      if (h > 13.5 || r > 345) {
        const rockT = smoothstep(13.5, 25.0, h);
        tmpColor.lerp(cRock, rockT * 0.9);
      }
      if (h > 28.0) {
        const snowT = smoothstep(28.0, 42.0, h);
        tmpColor.lerp(cSnow, snowT * 0.92);
      }

      const micro = Math.sin(x * 0.25) * Math.cos(z * 0.28) * 0.035;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 7 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.82;
        colors[i * 3 + 1] *= 0.86;
        colors[i * 3 + 2] *= 0.88;
      }
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  textures.terrainDetailMap.repeat.set(72, 72);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainDetailMap,
    roughness: isCanyon ? 0.95 : 0.92,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering creek / turquoise oasis lagoon plane
  const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 96, 96);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: isCanyon ? 0x2dd4bf : 0x52c2e0,
    map: textures.waterRippleMap,
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: isCanyon ? 0.82 : 0.8,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Stunt ramps
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    color: isCanyon ? 0xc27b48 : 0xd4a373,
    roughness: 0.78,
    metalness: 0.05,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    color: isCanyon ? 0x6b3520 : 0x5c3d28,
    roughness: 0.88,
    metalness: 0.04,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: isCanyon ? 0xef4444 : 0xf59e0b,
    roughness: 0.45,
    metalness: 0.1,
  });

  const rampGeos: THREE.BufferGeometry[] = [];
  const ramps = getMapRamps(mapId);
  const bridges = getMapBridges(mapId);

  ramps.forEach((ramp) => {
    const rGroup = new THREE.Group();
    const baseH = groundHeightAt(ramp.x, ramp.z, mapId);
    rGroup.position.set(ramp.x, baseH, ramp.z);
    rGroup.rotation.y = ramp.yaw;

    const shape = new THREE.Shape();
    const halfL = ramp.length * 0.5;
    shape.moveTo(-halfL, -0.35);
    shape.lineTo(halfL, -0.35);
    shape.lineTo(halfL, ramp.height);
    shape.quadraticCurveTo(0, ramp.height * 0.36, -halfL, 0.02);
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: ramp.width,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    extrudeGeo.translate(0, 0, -ramp.width * 0.5);
    extrudeGeo.rotateY(-Math.PI / 2);
    rampGeos.push(extrudeGeo);

    const wedge = new THREE.Mesh(extrudeGeo, woodMat);
    wedge.castShadow = true;
    wedge.receiveShadow = true;
    rGroup.add(wedge);

    const lipGeo = new THREE.BoxGeometry(ramp.width - 0.3, 0.14, 0.55);
    rampGeos.push(lipGeo);
    const lip = new THREE.Mesh(lipGeo, stripeMat);
    lip.position.set(0, ramp.height - 0.02, halfL - 0.35);
    rGroup.add(lip);

    [-ramp.width * 0.46, ramp.width * 0.46].forEach((sx) => {
      const postGeo = new THREE.BoxGeometry(0.32, ramp.height + 0.5, 0.36);
      rampGeos.push(postGeo);
      const post = new THREE.Mesh(postGeo, braceMat);
      post.position.set(sx, (ramp.height + 0.1) * 0.5, halfL - 0.4);
      post.castShadow = true;
      rGroup.add(post);
    });

    group.add(rGroup);
  });

  // Arched wooden bridges across the creek / canyon wash
  bridges.forEach((br) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(br.x, 0, br.z);
    bGroup.rotation.y = br.yaw;

    const plankCount = 20;
    const plankLen = br.length / plankCount;
    const plankGeo = new THREE.BoxGeometry(br.width, 0.32, plankLen * 0.88);
    rampGeos.push(plankGeo);

    for (let i = 0; i < plankCount; i++) {
      const lz = -br.length * 0.5 + (i + 0.5) * plankLen;
      const normZ = lz / (br.length * 0.5);
      const arch = (1 - normZ * normZ) * 1.25;
      const plank = new THREE.Mesh(plankGeo, woodMat);
      plank.position.set(0, br.deckHeight + arch - 0.16, lz);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bGroup.add(plank);
    }

    const postGeo = new THREE.CylinderGeometry(0.2, 0.22, 2.2, 8);
    rampGeos.push(postGeo);
    [-br.width * 0.48, br.width * 0.48].forEach((sx) => {
      for (let p = -2; p <= 2; p++) {
        const pz = p * (br.length * 0.22);
        const normZ = pz / (br.length * 0.5);
        const arch = (1 - normZ * normZ) * 1.25;
        const post = new THREE.Mesh(postGeo, braceMat);
        post.position.set(sx, br.deckHeight + arch + 0.3, pz);
        post.castShadow = true;
        bGroup.add(post);
      }
      const railGeo = new THREE.BoxGeometry(0.24, 0.24, br.length * 0.92);
      rampGeos.push(railGeo);
      const rail = new THREE.Mesh(railGeo, braceMat);
      rail.position.set(sx, br.deckHeight + 1.15, 0);
      rail.castShadow = true;
      bGroup.add(rail);
    });

    group.add(bGroup);
  });

  return {
    group,
    waterMesh,
    dispose: () => {
      geo.dispose();
      terrainMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      woodMat.dispose();
      braceMat.dispose();
      stripeMat.dispose();
      rampGeos.forEach((g) => g.dispose());
    },
  };
}
