import * as THREE from 'three';
import type { BridgeSpec, MapId, RampSpec, ZoneLabel } from './types';
import type { ProceduralTextureSet } from './textures';

export const WORLD_RADIUS = 620;
export const TERRAIN_SIZE = 1680;
export const WATER_LEVEL = -0.45;

function timberlandCreekZ(x: number): number {
  return -88 + Math.sin(x * 0.014) * 32 + Math.cos(x * 0.028) * 11;
}

function timberlandCreekSlope(x: number): number {
  return 0.014 * 32 * Math.cos(x * 0.014) - 0.028 * 11 * Math.sin(x * 0.028);
}

function canyonWashZ(x: number): number {
  return 64 + Math.sin(x * 0.015 + 0.6) * 28 - Math.cos(x * 0.026) * 14;
}

function canyonWashSlope(x: number): number {
  return 0.015 * 28 * Math.cos(x * 0.015 + 0.6) + 0.026 * 14 * Math.sin(x * 0.026);
}

export function cityRiverZ(x: number): number {
  return 178 + Math.sin(x * 0.0085) * 32;
}

function cityRiverSlope(x: number): number {
  return 0.0085 * 32 * Math.cos(x * 0.0085);
}

function makeRiverBridge(
  x: number,
  width: number,
  length: number,
  deckHeight: number,
  zFn: (vx: number) => number,
  slopeFn: (vx: number) => number
): BridgeSpec {
  return {
    x,
    z: zFn(x),
    yaw: Math.atan2(-slopeFn(x), 1),
    width,
    length,
    deckHeight,
  };
}

export const TIMBERLAND_RAMPS: RampSpec[] = [
  { x: 22, z: -32, yaw: 0.28, width: 8.0, length: 13, height: 2.8 },
  { x: 88, z: -96, yaw: -0.7, width: 9.0, length: 14, height: 3.4 },
  { x: 132, z: -28, yaw: 2.3, width: 8.5, length: 14, height: 3.1 },
  { x: -64, z: 72, yaw: 1.05, width: 8.0, length: 13, height: 2.8 },
  { x: -165, z: -36, yaw: -0.4, width: 8.5, length: 14, height: 3.2 },
  { x: 24, z: 156, yaw: 1.7, width: 8.5, length: 14, height: 3.0 },
  { x: 210, z: 95, yaw: -1.1, width: 9.0, length: 15, height: 3.5 },
  { x: -195, z: 165, yaw: 0.65, width: 8.5, length: 14, height: 3.2 },
  { x: 45, z: -245, yaw: 2.8, width: 9.0, length: 15, height: 3.4 },
  { x: -240, z: -140, yaw: -0.95, width: 8.5, length: 14, height: 3.1 },
  // Expanded outer ring ramps
  { x: 345, z: -210, yaw: -0.55, width: 9.2, length: 15, height: 3.6 },
  { x: 380, z: 225, yaw: -2.25, width: 9.0, length: 15, height: 3.5 },
  { x: -355, z: 245, yaw: 0.85, width: 9.0, length: 15, height: 3.5 },
  { x: -395, z: -215, yaw: -1.25, width: 9.0, length: 15, height: 3.4 },
  { x: 18, z: -430, yaw: 1.5, width: 9.5, length: 16, height: 3.8 },
  { x: -45, z: 410, yaw: -1.5, width: 9.2, length: 15, height: 3.6 },
];

export const TIMBERLAND_BRIDGES: BridgeSpec[] = [
  { x: -16, z: -86, yaw: 0.15, width: 9.0, length: 28, deckHeight: 0.9 },
  { x: 135, z: -48, yaw: -0.68, width: 9.0, length: 28, deckHeight: 0.9 },
  { x: -190, z: -98, yaw: 0.32, width: 9.0, length: 28, deckHeight: 0.9 },
  makeRiverBridge(325, 9.5, 30, 0.95, timberlandCreekZ, timberlandCreekSlope),
  makeRiverBridge(-345, 9.5, 30, 0.95, timberlandCreekZ, timberlandCreekSlope),
];

export const TIMBERLAND_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Base Clearing', x: 0, z: 16 },
  { name: 'Crystal Creek', x: 16, z: -98 },
  { name: 'Lookout Peak', x: -150, z: -150 },
  { name: 'Jump Meadow', x: 132, z: -46 },
  { name: 'Whispering Pines', x: 195, z: 175 },
  { name: 'Cedar Summit', x: 210, z: -165 },
  { name: 'Sunny Knoll', x: -62, z: 195 },
  { name: 'North Ridge', x: 18, z: -415 },
  { name: 'East Timber', x: 385, z: 20 },
  { name: 'West Hollow', x: -405, z: 130 },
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
  // Expanded outer desert jumps
  { x: 365, z: -180, yaw: -0.75, width: 9.5, length: 16, height: 4.0 },
  { x: 345, z: 280, yaw: 2.4, width: 9.5, length: 16, height: 3.9 },
  { x: -375, z: 220, yaw: 0.55, width: 9.5, length: 16, height: 3.8 },
  { x: -360, z: -285, yaw: -1.1, width: 9.5, length: 16, height: 3.9 },
  { x: -15, z: -425, yaw: 0.05, width: 10.0, length: 16, height: 4.1 },
  { x: 45, z: 410, yaw: 3.1, width: 9.8, length: 16, height: 4.0 },
];

export const CANYON_BRIDGES: BridgeSpec[] = [
  { x: -28, z: 68, yaw: 0.35, width: 9.5, length: 30, deckHeight: 1.0 },
  { x: 112, z: 74, yaw: -0.45, width: 9.5, length: 30, deckHeight: 1.0 },
  { x: -172, z: 32, yaw: 0.18, width: 9.5, length: 30, deckHeight: 1.0 },
  makeRiverBridge(318, 10.0, 32, 1.05, canyonWashZ, canyonWashSlope),
  makeRiverBridge(-342, 10.0, 32, 1.05, canyonWashZ, canyonWashSlope),
];

export const CANYON_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Canyon Camp', x: 0, z: 16 },
  { name: 'Mirage Oasis', x: 105, z: 82 },
  { name: 'Mesa Outpost', x: -145, z: -145 },
  { name: 'Dune Bowl', x: 168, z: -90 },
  { name: 'Sunstone Arch', x: 205, z: 140 },
  { name: 'Rattlesnake Wash', x: -55, z: 76 },
  { name: 'Sunset Flats', x: -185, z: 175 },
  { name: 'Red Basin', x: -15, z: -415 },
  { name: 'Copper Bluff', x: 385, z: -170 },
  { name: 'Coyote Flats', x: -395, z: 200 },
];

export const CITY_RAMPS: RampSpec[] = [
  // Central boulevard launch right ahead of spawn
  { x: 0, z: -56, yaw: Math.PI, width: 9.5, length: 14, height: 3.1 },
  // Avenue stunt lines across Downtown, Midtown, Uptown & Park
  { x: 120, z: -60, yaw: Math.PI, width: 9.5, length: 15, height: 3.4 },
  { x: -120, z: 60, yaw: 0, width: 9.5, length: 15, height: 3.4 },
  { x: 60, z: -120, yaw: Math.PI / 2, width: 9.2, length: 14, height: 3.2 },
  { x: 185, z: 0, yaw: -Math.PI / 2, width: 9.5, length: 15, height: 3.5 },
  { x: -215, z: -135, yaw: 0.55, width: 9.5, length: 15, height: 3.6 },
  { x: -265, z: -195, yaw: -0.95, width: 9.0, length: 14, height: 3.2 },
  { x: 240, z: -240, yaw: Math.PI, width: 10.0, length: 16, height: 3.9 },
  { x: -120, z: -310, yaw: 0, width: 9.5, length: 15, height: 3.6 },
  { x: 360, z: -60, yaw: 0, width: 9.5, length: 15, height: 3.7 },
  { x: -360, z: 0, yaw: Math.PI, width: 9.5, length: 15, height: 3.5 },
  { x: 120, z: 360, yaw: Math.PI / 2, width: 10.0, length: 16, height: 3.8 },
  { x: -120, z: 360, yaw: -Math.PI / 2, width: 9.5, length: 15, height: 3.6 },
  { x: 0, z: -395, yaw: Math.PI / 2, width: 10.0, length: 16, height: 3.9 },
];

export const CITY_BRIDGES: BridgeSpec[] = [
  makeRiverBridge(-360, 12.5, 36, 1.05, cityRiverZ, cityRiverSlope),
  makeRiverBridge(-240, 12.5, 36, 1.05, cityRiverZ, cityRiverSlope),
  makeRiverBridge(-120, 12.5, 36, 1.05, cityRiverZ, cityRiverSlope),
  makeRiverBridge(0, 13.5, 36, 1.05, cityRiverZ, cityRiverSlope),
  makeRiverBridge(120, 12.5, 36, 1.05, cityRiverZ, cityRiverSlope),
  makeRiverBridge(360, 12.5, 36, 1.05, cityRiverZ, cityRiverSlope),
];

export const CITY_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Central Plaza', x: 0, z: 16 },
  { name: 'Skyline Spire', x: 0, z: -180 },
  { name: 'Metro Park', x: -225, z: -145 },
  { name: 'Harbor River', x: 0, z: 178 },
  { name: 'East Pier', x: 245, z: 185 },
  { name: 'Midtown Strip', x: 180, z: -120 },
  { name: 'Uptown Core', x: 180, z: -360 },
  { name: 'West Avenue', x: -360, z: 0 },
  { name: 'South Quay', x: 120, z: 360 },
  { name: 'North Beltway', x: 0, z: -440 },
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
  if (mapId === 'canyon') return CANYON_RAMPS;
  if (mapId === 'city') return CITY_RAMPS;
  return TIMBERLAND_RAMPS;
}

export function getMapBridges(mapId: MapId = activeMapId): BridgeSpec[] {
  if (mapId === 'canyon') return CANYON_BRIDGES;
  if (mapId === 'city') return CITY_BRIDGES;
  return TIMBERLAND_BRIDGES;
}

export function getMapZoneLabels(mapId: MapId = activeMapId): ZoneLabel[] {
  if (mapId === 'canyon') return CANYON_ZONE_LABELS;
  if (mapId === 'city') return CITY_ZONE_LABELS;
  return TIMBERLAND_ZONE_LABELS;
}

// Keep legacy exports referencing Timberland arrays for safety
export const RAMPS = TIMBERLAND_RAMPS;
export const BRIDGES = TIMBERLAND_BRIDGES;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes signed distance to the winding creek / canyon oasis wash / metro river.
 */
export function creekSignedDistance(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'city') {
    const curveZ = cityRiverZ(x);
    const dRiver = Math.abs(z - curveZ);
    // East Pier harbor basin
    const harborBasin = Math.hypot(x - 245, z - 195) - 34;
    // Small decorative pond in Metro Park
    const parkPond = Math.hypot(x + 255, z + 115) - 20;
    return Math.min(dRiver, harborBasin + 6, parkPond + 5);
  }

  if (mapId === 'canyon') {
    const curveZ = canyonWashZ(x);
    const dWash = Math.abs(z - curveZ);
    // Main turquoise oasis lagoon
    const oasisMain = Math.hypot(x - 102, z - 88) - 26;
    // Western desert spring pool
    const oasisWest = Math.hypot(x + 150, z - 42) - 20;
    return Math.min(dWash, oasisMain + 5, oasisWest + 5);
  }

  const curveZ = timberlandCreekZ(x);
  const dMain = Math.abs(z - curveZ);
  // Alpine lake near (64, -74)
  const pondDist = Math.hypot(x - 64, z + 74) - 24;
  // Second mountain tarn near (-145, -108)
  const tarnDist = Math.hypot(x + 145, z + 108) - 20;
  return Math.min(dMain, pondDist + 6, tarnDist + 6);
}

/**
 * Helper: nearest distance to city avenue grid (spacing = 120m).
 */
export function cityRoadDistance(x: number, z: number): number {
  const gx = Math.abs(((x + 60) % 120 + 120) % 120 - 60);
  const gz = Math.abs(((z + 60) % 120 + 120) % 120 - 60);
  const dGrid = Math.min(gx, gz);
  const dBelt = Math.abs(Math.hypot(x, z) - 440);
  return Math.min(dGrid, dBelt);
}

/**
 * Returns 0..1 indicating proximity to dirt exploration loop trails or city asphalt avenues.
 */
export function trailFactorAt(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'city') {
    // Keep Central Plaza spawn clean as wide paved square
    const plaza = Math.max(0, 1 - smoothstep(32, 48, Math.hypot(x, z)));
    // Metro Park keeps soft grass except along the outer edge avenues
    const parkDist = Math.hypot(x + 225, z + 145);
    const inPark = parkDist < 74;
    const dRoad = inPark ? 999 : cityRoadDistance(x, z);
    const road = 1 - smoothstep(9.5, 13.5, dRoad);
    return Math.max(plaza, road);
  }

  if (mapId === 'canyon') {
    // Sweeping outer canyon rally loop scaled for expanded map
    const rx = x / 390;
    const rz = z / 350;
    const angle = Math.atan2(rz, rx);
    const targetR = 1.0 + 0.14 * Math.cos(angle * 2.0 - 0.5) + 0.08 * Math.sin(angle * 4.0);
    const r = Math.hypot(rx, rz);
    const distOuter = Math.abs(r - targetR) * 320;

    // Mid rally loop
    const mr = Math.hypot(x / 195, z / 168);
    const distMid = Math.abs(mr - 1.0) * 165;

    // Fast inner oval dune track
    const ir = Math.hypot(x / 88, z / 62);
    const distInner = Math.abs(ir - 1.0) * 68;

    // Straight desert runway through Canyon Camp (0, 0)
    const distRunway = Math.abs(z) < 420 ? Math.abs(x - Math.sin(z * 0.012) * 18) : 999;

    const d = Math.min(distOuter, distMid, distInner, distRunway);
    return 1 - smoothstep(4.2, 10.5, d);
  }

  // Timberland expanded trail network
  const rx = x / 395;
  const rz = z / 365;
  const angle = Math.atan2(rz, rx);
  const targetR = 1.0 + 0.15 * Math.sin(angle * 3.0 + 0.4);
  const r = Math.hypot(rx, rz);
  const distToOuterLoop = Math.abs(r - targetR) * 330;

  // Mid forest loop
  const mr = Math.hypot(x / 185, z / 165);
  const distToMidLoop = Math.abs(mr - 1.0) * 160;

  // Inner meadow loop
  const ir = Math.hypot(x / 72, z / 68);
  const distToInnerLoop = Math.abs(ir - 1.0) * 68;

  // Central meadow connector through spawn (0, 0)
  const distToCenterRoad =
    Math.abs(x * 0.85 + z * 0.52) < 420 ? Math.abs(x * 0.52 - z * 0.85) : 999;

  const d = Math.min(distToOuterLoop, distToMidLoop, distToInnerLoop, distToCenterRoad);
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
 * Pure analytical terrain heightfield for all three maps.
 */
export function groundHeightAt(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'city') {
    const r = Math.hypot(x, z);
    // Flat urban street basin for crisp driving & skyline layout
    let h = 0.35;

    // Gentle rolling hills inside Metro Park
    const parkDist = Math.hypot(x + 225, z + 145);
    if (parkDist < 78) {
      const pt = 1 - smoothstep(18, 78, parkDist);
      h += pt * (2.6 + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.9);
    }

    // Coastal bluffs / distant hills surrounding the metro basin
    const rimT = smoothstep(525, 795, r);
    const rimAngle = Math.atan2(z, x);
    const rimMod = 0.78 + 0.22 * Math.sin(rimAngle * 8.0 + 0.2) + 0.14 * Math.cos(rimAngle * 13.0);
    h += rimT * rimT * 58 * rimMod;

    // Carve Metro River, East Pier Harbor Basin & Metro Park Pond
    const riverD = creekSignedDistance(x, z, 'city');
    const riverCarve = 1 - smoothstep(8.0, 20.5, riverD);
    if (riverCarve > 0) {
      h = THREE.MathUtils.lerp(h, -1.35, riverCarve);
    }

    return h;
  }

  if (mapId === 'canyon') {
    const spawnDist = Math.hypot(x, z);
    const spawnFlatten = smoothstep(18, 48, spawnDist);

    // Sweeping desert dunes & smooth bowls for high-speed buggy jumps
    const dunes =
      Math.sin(x * 0.022 + Math.cos(z * 0.014) * 1.2) * 3.8 +
      Math.cos(z * 0.028 - x * 0.01) * 2.4 +
      Math.sin((x - z) * 0.012) * 3.2;

    // Dramatic stepped red-rock mesas across expanded canyon
    const outpostMesa = mesaHeight(x, z, -145, -145, 76, 17.5);
    const eastButte = mesaHeight(x, z, 215, -155, 68, 22.0);
    const southButte = mesaHeight(x, z, -195, 180, 72, 18.0);
    const northRidge = mesaHeight(x, z, 40, -240, 82, 15.5);
    const outerNW = mesaHeight(x, z, -365, -310, 92, 23.0);
    const outerNE = mesaHeight(x, z, 395, -240, 88, 24.5);
    const outerSW = mesaHeight(x, z, -405, 250, 85, 19.5);
    const outerSE = mesaHeight(x, z, 355, 310, 90, 21.0);

    // Towering layered sandstone canyon rim walls (expanded to r=515..780)
    const r = Math.hypot(x, z);
    const rimT = smoothstep(515, 780, r);
    const rimAngle = Math.atan2(z, x);
    const wallMod =
      0.8 +
      0.22 * Math.sin(rimAngle * 9.0 + 0.3) +
      0.14 * Math.cos(rimAngle * 15.0 - 0.8);
    // Terraced cliff effect on the outer wall
    const wallRaw = rimT * 1.15;
    const terraced = wallRaw < 0.38 ? wallRaw * 1.3 : wallRaw < 0.65 ? 0.49 + (wallRaw - 0.38) * 1.9 : 1.0;
    const canyonRim = Math.min(1.25, terraced) * terraced * 78 * wallMod;

    let h =
      (dunes + 1.4) * spawnFlatten +
      outpostMesa +
      eastButte +
      southButte +
      northRidge +
      outerNW +
      outerNE +
      outerSW +
      outerSE +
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

  // Timberland Valley (expanded heightfield)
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

  // Outer peaks for the expanded valley
  const northPeak = Math.max(0, 1 - smoothstep(20, 108, Math.hypot(x - 20, z + 425))) * 19.5;
  const eastPeak = Math.max(0, 1 - smoothstep(18, 98, Math.hypot(x - 415, z + 40))) * 17.5;
  const westPeak = Math.max(0, 1 - smoothstep(18, 102, Math.hypot(x + 415, z - 140))) * 16.5;
  const southPeak = Math.max(0, 1 - smoothstep(20, 105, Math.hypot(x - 180, z - 415))) * 15.5;

  const r = Math.hypot(x, z);
  const rimT = smoothstep(520, 790, r);
  const mountainNoise =
    0.74 +
    0.26 * Math.sin(Math.atan2(z, x) * 7.0 + 0.5) +
    0.18 * Math.cos(Math.atan2(z, x) * 13.0);
  const mountainRim = rimT * rimT * 86 * mountainNoise;

  let h =
    rolling * spawnFlatten +
    lookoutHill +
    pineRidge +
    sunnyKnoll +
    cedarSummit +
    northPeak +
    eastPeak +
    westPeak +
    southPeak +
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
  if (mapId === 'city') {
    if (groundHeightAt(x, z, 'city') < WATER_LEVEL + 0.08) return 'Harbor River';
    if (Math.hypot(x, z + 180) < 58) return 'Skyline Spire';
    if (Math.hypot(x + 225, z + 145) < 82) return 'Metro Park';
    if (Math.hypot(x - 245, z - 195) < 62) return 'East Pier';
    if (Math.hypot(x, z) < 46) return 'Central Plaza';
    if (Math.hypot(x, z) > 495) return 'Outer Beltway';
    if (z < -260) return 'Uptown Core';
    if (z > 240) return 'South Quay';
    if (x < -260) return 'West Avenue';
    if (x > 260) return 'East District';
    return 'Midtown Strip';
  }

  if (mapId === 'canyon') {
    if (groundHeightAt(x, z, 'canyon') < WATER_LEVEL + 0.08) return 'Mirage Oasis';
    if (Math.hypot(x + 145, z + 145) < 74) return 'Mesa Outpost';
    if (Math.hypot(x - 168, z + 90) < 68) return 'Dune Bowl';
    if (Math.hypot(x - 205, z - 140) < 72) return 'Sunstone Arch';
    if (Math.hypot(x + 55, z - 76) < 60) return 'Rattlesnake Wash';
    if (Math.hypot(x + 185, z - 175) < 70) return 'Sunset Flats';
    if (Math.hypot(x + 15, z + 415) < 80) return 'Red Basin';
    if (Math.hypot(x - 385, z + 170) < 80) return 'Copper Bluff';
    if (Math.hypot(x + 395, z - 200) < 80) return 'Coyote Flats';
    if (Math.hypot(x, z) < 42) return 'Canyon Camp';
    if (Math.hypot(x, z) > 505) return 'Rim Cliffs';
    return 'Red Rock Canyon';
  }

  if (groundHeightAt(x, z, 'timberland') < WATER_LEVEL + 0.08) return 'Crystal Creek';
  if (Math.hypot(x + 150, z + 150) < 70) return 'Lookout Peak';
  if (Math.hypot(x - 110, z + 78) < 64) return 'Jump Meadow';
  if (Math.hypot(x - 195, z - 175) < 76) return 'Whispering Pines';
  if (Math.hypot(x - 210, z + 165) < 68) return 'Cedar Summit';
  if (Math.hypot(x + 62, z - 195) < 60) return 'Sunny Knoll';
  if (Math.hypot(x - 18, z + 415) < 80) return 'North Ridge';
  if (Math.hypot(x - 385, z - 20) < 80) return 'East Timber';
  if (Math.hypot(x + 405, z - 130) < 80) return 'West Hollow';
  if (Math.hypot(x, z) < 38) return 'Base Clearing';
  if (Math.hypot(x, z) > 505) return 'Alpine Foothills';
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
  const isCity = mapId === 'city';

  const segments = 280;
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

  // City palette: cool concrete blocks, dark asphalt avenues, lush urban park grass
  const cSidewalk = new THREE.Color('#9ca3af');
  const cBlockConcrete = new THREE.Color('#7e8794');
  const cAsphalt = new THREE.Color('#374151');
  const cLaneDash = new THREE.Color('#cbd5e1');
  const cParkGrass = new THREE.Color('#4f8f47');
  const cCityHill = new THREE.Color('#4c6b53');
  const cCityRock = new THREE.Color('#64748b');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeightAt(x, z, mapId);
    pos.setY(i, h);

    const trail = trailFactorAt(x, z, mapId);
    const creekD = creekSignedDistance(x, z, mapId);
    const r = Math.hypot(x, z);

    if (isCity) {
      const parkDist = Math.hypot(x + 225, z + 145);
      const parkT = 1 - smoothstep(56, 78, parkDist);
      const waterfrontGrass = creekD < 34 ? 1 - smoothstep(14, 34, creekD) : 0;
      const grassT = Math.max(parkT, waterfrontGrass * 0.85);

      const tile = 0.5 + 0.5 * Math.sin(x * 0.08) * Math.cos(z * 0.08);
      tmpColor.copy(cSidewalk).lerp(cBlockConcrete, tile * 0.45);
      tmpColor.lerp(cParkGrass, grassT);

      if (trail > 0.02) {
        tmpColor.lerp(cAsphalt, trail * 0.94);
        // Subtle dashed lane divider down avenue centers
        const dCenter = cityRoadDistance(x, z);
        if (dCenter < 0.7 && parkDist > 74 && r > 42) {
          const dash = Math.sin((Math.abs(x) < Math.abs(z) ? z : x) * 0.45) > 0.25 ? 0.55 : 0;
          if (dash > 0) tmpColor.lerp(cLaneDash, dash);
        }
      }

      if (h < WATER_LEVEL + 0.55) {
        const bankT = 1 - smoothstep(WATER_LEVEL - 0.3, WATER_LEVEL + 0.55, h);
        tmpColor.lerp(cCityRock, bankT * 0.7);
      }

      if (r > 520) {
        const hillT = smoothstep(520, 610, r);
        tmpColor.lerp(h > 22 ? cCityRock : cCityHill, hillT * 0.9);
      }

      const micro = Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.018;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 9 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.72;
        colors[i * 3 + 1] *= 0.78;
        colors[i * 3 + 2] *= 0.88;
      }
    } else if (isCanyon) {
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
      if (h > 8.0 || r > 515) {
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

      if (h > 13.5 || r > 525) {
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

  textures.terrainDetailMap.repeat.set(108, 108);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainDetailMap,
    roughness: isCity ? 0.88 : isCanyon ? 0.95 : 0.92,
    metalness: isCity ? 0.05 : 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering creek / turquoise oasis lagoon / urban harbor river plane
  const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 112, 112);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: isCity ? 0x2b95c4 : isCanyon ? 0x2dd4bf : 0x52c2e0,
    map: textures.waterRippleMap,
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: isCity ? 0.84 : isCanyon ? 0.82 : 0.8,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Stunt ramps & bridges (concrete/steel for city, timber for forest/canyon)
  const woodMat = new THREE.MeshStandardMaterial({
    map: isCity ? undefined : textures.woodPlankMap,
    color: isCity ? 0x64748b : isCanyon ? 0xc27b48 : 0xd4a373,
    roughness: isCity ? 0.62 : 0.78,
    metalness: isCity ? 0.22 : 0.05,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    color: isCity ? 0x334155 : isCanyon ? 0x6b3520 : 0x5c3d28,
    roughness: isCity ? 0.45 : 0.88,
    metalness: isCity ? 0.55 : 0.04,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: isCity ? 0xfacc15 : isCanyon ? 0xef4444 : 0xf59e0b,
    roughness: 0.42,
    metalness: 0.12,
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
