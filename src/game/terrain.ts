import * as THREE from 'three';
import type { BoostPadSpec, BridgeSpec, MapId, RampSpec, ZoneLabel } from './types';
import type { ProceduralTextureSet } from './textures';
import { applySubsurfaceScattering } from './sss';
import {
  applyFresnelRimLight,
  applyPlanarWaterReflection,
  applyWaterCaustics,
} from './optics';
import {
  VILLAGE_BOOST_PADS,
  VILLAGE_BRIDGES,
  VILLAGE_GROUND_Y,
  VILLAGE_RAMPS,
  VILLAGE_ZONE_LABELS,
  createVillageRoadMeshes,
  isInVillagePlaza,
  villageRiverZ,
  villageRoadDistance,
} from './villageRoads';

export const WORLD_RADIUS = 620;
export const TERRAIN_SIZE = 1680;
export const GRAND_HALF_X = 960;
export const GRAND_HALF_Z = 720;
export const WATER_LEVEL = -0.45;

export type MapBounds =
  | { shape: 'circle'; radius: number }
  | { shape: 'rect'; halfX: number; halfZ: number };

export function getMapBounds(mapId: MapId = activeMapId): MapBounds {
  if (mapId === 'grand') {
    return { shape: 'rect', halfX: GRAND_HALF_X, halfZ: GRAND_HALF_Z };
  }
  return { shape: 'circle', radius: WORLD_RADIUS };
}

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

export function grandRiverZ(x: number): number {
  return 165 + Math.sin(x * 0.0052) * 34;
}

function grandRiverSlope(x: number): number {
  return 0.0052 * 34 * Math.cos(x * 0.0052);
}

export function iceRiverZ(x: number): number {
  return 96 + Math.sin(x * 0.011 + 0.4) * 36 + Math.cos(x * 0.022) * 12;
}

function iceRiverSlope(x: number): number {
  return 0.011 * 36 * Math.cos(x * 0.011 + 0.4) - 0.022 * 12 * Math.sin(x * 0.022);
}

export function getGrandBiomeWeights(x: number, z: number): {
  wood: number;
  desert: number;
  city: number;
  ice: number;
} {
  const east = smoothstep(-95, 95, x);
  const south = smoothstep(-95, 95, z);
  return {
    wood: (1 - east) * (1 - south),
    desert: east * (1 - south),
    city: (1 - east) * south,
    ice: east * south,
  };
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
  { x: 22, z: -42, yaw: Math.PI - 0.18, width: 11.5, length: 20, height: 5.4 }, // Mega-ramp near spawn
  { x: 88, z: -96, yaw: -0.7, width: 10.5, length: 18, height: 4.6 },
  { x: 132, z: -28, yaw: 2.3, width: 9.5, length: 16, height: 3.8 },
  { x: -64, z: 72, yaw: 1.05, width: 9.0, length: 15, height: 3.4 },
  { x: -165, z: -36, yaw: -0.4, width: 9.5, length: 16, height: 3.8 },
  { x: 24, z: 156, yaw: 1.7, width: 9.5, length: 16, height: 3.6 },
  { x: 210, z: 95, yaw: -1.1, width: 11.0, length: 20, height: 5.2 }, // Mega-ramp east
  { x: -195, z: 165, yaw: 0.65, width: 9.5, length: 16, height: 3.8 },
  { x: 45, z: -245, yaw: 2.8, width: 10.5, length: 18, height: 4.5 },
  { x: -240, z: -140, yaw: -0.95, width: 9.5, length: 16, height: 3.6 },
  // Expanded outer ring ramps
  { x: 345, z: -210, yaw: -0.55, width: 10.5, length: 18, height: 4.6 },
  { x: 380, z: 225, yaw: -2.25, width: 10.0, length: 17, height: 4.2 },
  { x: -355, z: 245, yaw: 0.85, width: 10.0, length: 17, height: 4.2 },
  { x: -395, z: -215, yaw: -1.25, width: 10.0, length: 17, height: 4.1 },
  { x: 18, z: -430, yaw: 1.5, width: 12.0, length: 22, height: 5.8 }, // Ridge Mega-ramp
  { x: -45, z: 410, yaw: -1.5, width: 10.5, length: 18, height: 4.6 },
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
  { x: 14, z: -40, yaw: Math.PI - 0.12, width: 11.8, length: 21, height: 5.6 }, // Mega-ramp near spawn
  { x: 76, z: 48, yaw: 1.15, width: 10.5, length: 18, height: 4.5 },
  { x: -72, z: -58, yaw: -0.6, width: 9.5, length: 16, height: 3.8 },
  { x: 152, z: -98, yaw: 2.05, width: 11.5, length: 20, height: 5.4 }, // Dune Bowl Mega-ramp
  { x: -145, z: 96, yaw: 0.42, width: 9.5, length: 16, height: 3.8 },
  { x: 12, z: 172, yaw: -1.4, width: 10.5, length: 18, height: 4.4 },
  { x: -205, z: -165, yaw: 0.85, width: 9.5, length: 16, height: 3.9 },
  { x: 218, z: 128, yaw: -2.15, width: 10.5, length: 18, height: 4.6 },
  { x: -38, z: -212, yaw: 1.65, width: 10.0, length: 17, height: 4.2 },
  { x: 190, z: -215, yaw: -0.5, width: 9.5, length: 16, height: 3.9 },
  // Expanded outer desert jumps
  { x: 365, z: -180, yaw: -0.75, width: 11.0, length: 19, height: 4.8 },
  { x: 345, z: 280, yaw: 2.4, width: 10.5, length: 18, height: 4.6 },
  { x: -375, z: 220, yaw: 0.55, width: 10.0, length: 17, height: 4.4 },
  { x: -360, z: -285, yaw: -1.1, width: 10.5, length: 18, height: 4.5 },
  { x: -15, z: -425, yaw: 0.05, width: 12.2, length: 22, height: 6.0 }, // Basin Mega-ramp
  { x: 45, z: 410, yaw: 3.1, width: 11.0, length: 19, height: 4.8 },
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
  // Central boulevard Mega-Ramp straight ahead of spawn
  { x: 0, z: -56, yaw: Math.PI, width: 12.0, length: 20, height: 5.2 },
  // Avenue stunt lines across Downtown, Midtown, Uptown & Park
  { x: 120, z: -60, yaw: Math.PI, width: 10.5, length: 18, height: 4.5 },
  { x: -120, z: 60, yaw: 0, width: 10.5, length: 18, height: 4.5 },
  { x: 60, z: -120, yaw: Math.PI / 2, width: 9.8, length: 16, height: 3.8 },
  { x: 185, z: 0, yaw: -Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  { x: -215, z: -135, yaw: 0.55, width: 10.5, length: 18, height: 4.4 },
  { x: -265, z: -195, yaw: -0.95, width: 9.5, length: 15, height: 3.6 },
  { x: 240, z: -240, yaw: Math.PI, width: 12.0, length: 21, height: 5.6 }, // Uptown Mega-ramp
  { x: -120, z: -310, yaw: 0, width: 10.5, length: 18, height: 4.4 },
  { x: 360, z: -60, yaw: 0, width: 10.5, length: 18, height: 4.5 },
  { x: -360, z: 0, yaw: Math.PI, width: 10.0, length: 17, height: 4.1 },
  { x: 120, z: 360, yaw: Math.PI / 2, width: 11.5, length: 20, height: 5.2 }, // South Quay Mega-ramp
  { x: -120, z: 360, yaw: -Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  { x: 0, z: -395, yaw: Math.PI / 2, width: 12.0, length: 22, height: 5.8 }, // Beltway Mega-ramp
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

export const GRAND_RAMPS: RampSpec[] = [
  // Central Crossroads Mega-ramp launches into all 4 biomes
  { x: 0, z: -64, yaw: Math.PI, width: 12.2, length: 22, height: 5.6 },
  { x: -72, z: 0, yaw: -Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  { x: 72, z: 0, yaw: Math.PI / 2, width: 10.5, length: 18, height: 4.4 },
  // Northwest: Timberland Woods
  { x: -240, z: -180, yaw: -0.65, width: 10.5, length: 18, height: 4.5 },
  { x: -460, z: -140, yaw: 0.4, width: 10.0, length: 17, height: 4.2 },
  { x: -660, z: -320, yaw: 0, width: 12.0, length: 22, height: 5.8 }, // Woods Mega-ramp
  { x: -340, z: -480, yaw: Math.PI / 2, width: 10.0, length: 17, height: 4.2 },
  // Northeast: Red Rock Desert
  { x: 240, z: -175, yaw: 0.72, width: 10.5, length: 18, height: 4.6 },
  { x: 460, z: -160, yaw: -0.45, width: 10.5, length: 18, height: 4.6 },
  { x: 660, z: -310, yaw: Math.PI, width: 12.2, length: 22, height: 6.0 }, // Desert Mega-ramp
  { x: 340, z: -480, yaw: -Math.PI / 2, width: 10.5, length: 18, height: 4.5 },
  // Southwest: Metro City
  { x: -280, z: 320, yaw: Math.PI / 2, width: 10.0, length: 17, height: 4.2 },
  { x: -420, z: 480, yaw: -Math.PI / 2, width: 11.8, length: 21, height: 5.5 }, // City Mega-ramp
  { x: -660, z: 360, yaw: 0, width: 10.0, length: 17, height: 4.2 },
  // Southeast: Frost Glacier
  { x: 240, z: 310, yaw: 0.55, width: 10.5, length: 18, height: 4.5 },
  { x: 660, z: 320, yaw: Math.PI, width: 12.2, length: 22, height: 5.8 }, // Glacier Mega-ramp
  { x: 380, z: 480, yaw: Math.PI / 2, width: 10.5, length: 18, height: 4.6 },
  { x: 780, z: 180, yaw: 0.15, width: 10.0, length: 17, height: 4.2 },
];

export const GRAND_BRIDGES: BridgeSpec[] = [
  makeRiverBridge(-660, 12.5, 38, 1.05, grandRiverZ, grandRiverSlope),
  makeRiverBridge(-360, 12.5, 38, 1.05, grandRiverZ, grandRiverSlope),
  makeRiverBridge(0, 14.0, 38, 1.05, grandRiverZ, grandRiverSlope),
  makeRiverBridge(360, 12.5, 38, 1.05, grandRiverZ, grandRiverSlope),
  makeRiverBridge(660, 12.5, 38, 1.05, grandRiverZ, grandRiverSlope),
];

export const GRAND_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Central Crossroads', x: 0, z: 16 },
  { name: 'Timberland Woods', x: -340, z: -260 },
  { name: 'Lookout Cabin', x: -560, z: -410 },
  { name: 'Red Rock Desert', x: 360, z: -260 },
  { name: 'Sunstone Arch', x: 560, z: -400 },
  { name: 'Metro City', x: -350, z: 340 },
  { name: 'Skyline Spire', x: -560, z: 360 },
  { name: 'Frost Glacier', x: 360, z: 340 },
  { name: 'Aurora Citadel', x: 560, z: 380 },
  { name: 'Grand Canal', x: 0, z: 165 },
];

export const ICE_RAMPS: RampSpec[] = [
  { x: 0, z: -50, yaw: Math.PI, width: 12.0, length: 21, height: 5.5 }, // Mega-ramp ahead of spawn
  { x: 108, z: -26, yaw: 0.55, width: 10.5, length: 18, height: 4.5 },
  { x: -118, z: -42, yaw: -0.65, width: 10.5, length: 18, height: 4.4 },
  { x: 165, z: 225, yaw: 1.55, width: 11.8, length: 21, height: 5.4 }, // Aurora Mega-ramp
  { x: -165, z: 215, yaw: -1.35, width: 10.5, length: 18, height: 4.4 },
  { x: 245, z: -165, yaw: -0.9, width: 10.5, length: 18, height: 4.6 },
  { x: -255, z: -175, yaw: 0.85, width: 10.0, length: 17, height: 4.2 },
  { x: 0, z: -255, yaw: Math.PI / 2, width: 11.8, length: 21, height: 5.6 }, // Icefield Mega-ramp
  { x: 355, z: 185, yaw: -0.35, width: 10.5, length: 18, height: 4.6 },
  { x: -355, z: 195, yaw: 0.35, width: 10.5, length: 18, height: 4.4 },
  { x: 280, z: -320, yaw: 2.3, width: 10.0, length: 17, height: 4.3 },
  { x: -290, z: -315, yaw: -2.2, width: 10.0, length: 17, height: 4.3 },
  { x: 95, z: 365, yaw: 1.5, width: 10.5, length: 18, height: 4.6 },
  { x: -110, z: 360, yaw: -1.5, width: 10.5, length: 18, height: 4.4 },
];

export const ICE_BRIDGES: BridgeSpec[] = [
  makeRiverBridge(-245, 12.0, 36, 1.05, iceRiverZ, iceRiverSlope),
  makeRiverBridge(0, 13.0, 36, 1.05, iceRiverZ, iceRiverSlope),
  makeRiverBridge(245, 12.0, 36, 1.05, iceRiverZ, iceRiverSlope),
];

export const ICE_ZONE_LABELS: ZoneLabel[] = [
  { name: 'Base Outpost', x: 0, z: 16 },
  { name: 'Aurora Citadel', x: 185, z: 265 },
  { name: 'Frost Lodge', x: -185, z: -165 },
  { name: 'Glacial River', x: 0, z: 96 },
  { name: 'Aurora Lagoon', x: 190, z: -155 },
  { name: 'Frost Tarn', x: -205, z: 195 },
  { name: 'Crystal Ridge', x: 345, z: -45 },
  { name: 'Snow Bowl', x: -345, z: 20 },
  { name: 'North Icefield', x: 0, z: -335 },
  { name: 'South Glacier', x: 0, z: 355 },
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
  if (mapId === 'grand') return GRAND_RAMPS;
  if (mapId === 'village') return VILLAGE_RAMPS;
  if (mapId === 'ice') return ICE_RAMPS;
  if (mapId === 'canyon') return CANYON_RAMPS;
  if (mapId === 'city') return CITY_RAMPS;
  return TIMBERLAND_RAMPS;
}

function makeBoostPadForRamp(ramp: RampSpec, gap = 14): BoostPadSpec {
  const dist = ramp.length * 0.5 + gap;
  return {
    x: ramp.x - Math.sin(ramp.yaw) * dist,
    z: ramp.z - Math.cos(ramp.yaw) * dist,
    yaw: ramp.yaw,
    width: Math.min(9.5, ramp.width * 0.82),
    length: 14,
  };
}

export function getMapBoostPads(mapId: MapId = activeMapId): BoostPadSpec[] {
  if (mapId === 'village') return VILLAGE_BOOST_PADS;
  const ramps = getMapRamps(mapId);
  if (mapId === 'grand') {
    return [
      makeBoostPadForRamp(ramps[0], 14),
      makeBoostPadForRamp(ramps[5], 15),
      makeBoostPadForRamp(ramps[9], 15),
      makeBoostPadForRamp(ramps[12], 15),
      makeBoostPadForRamp(ramps[15], 15),
      { x: 0, z: -18, yaw: Math.PI, width: 8.5, length: 13 },
    ];
  }
  if (mapId === 'city') {
    return [
      makeBoostPadForRamp(ramps[0], 13),
      makeBoostPadForRamp(ramps[7], 14),
      makeBoostPadForRamp(ramps[11], 14),
      makeBoostPadForRamp(ramps[13], 14),
      { x: -120, z: 0, yaw: 0, width: 8.5, length: 14 },
      { x: 120, z: 0, yaw: Math.PI, width: 8.5, length: 14 },
    ];
  }
  if (mapId === 'ice') {
    return [
      makeBoostPadForRamp(ramps[0], 13),
      makeBoostPadForRamp(ramps[3], 14),
      makeBoostPadForRamp(ramps[7], 14),
      makeBoostPadForRamp(ramps[1], 12),
      { x: 0, z: -14, yaw: Math.PI, width: 8.5, length: 13 },
      { x: -245, z: -40, yaw: Math.PI, width: 8.5, length: 14 },
    ];
  }
  if (mapId === 'canyon') {
    return [
      makeBoostPadForRamp(ramps[0], 12),
      makeBoostPadForRamp(ramps[3], 14),
      makeBoostPadForRamp(ramps[14], 15),
      makeBoostPadForRamp(ramps[10], 13),
      { x: 0, z: -8, yaw: Math.PI - 0.12, width: 8.5, length: 13 },
      { x: -140, z: 20, yaw: 0.42, width: 8.5, length: 14 },
    ];
  }
  // Timberland Valley
  return [
    makeBoostPadForRamp(ramps[0], 12),
    makeBoostPadForRamp(ramps[6], 14),
    makeBoostPadForRamp(ramps[14], 15),
    makeBoostPadForRamp(ramps[1], 13),
    { x: 0, z: -14, yaw: Math.PI, width: 8.5, length: 13 },
    { x: -90, z: -30, yaw: -0.4, width: 8.5, length: 13 },
  ];
}

export function sampleBoostPadAt(
  x: number,
  z: number,
  mapId: MapId = activeMapId
): BoostPadSpec | null {
  const pads = getMapBoostPads(mapId);
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i];
    const dx = x - pad.x;
    const dz = z - pad.z;
    const sinY = Math.sin(pad.yaw);
    const cosY = Math.cos(pad.yaw);
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    if (Math.abs(localX) <= pad.width * 0.52 && Math.abs(localZ) <= pad.length * 0.52) {
      return pad;
    }
  }
  return null;
}

export function getMapBridges(mapId: MapId = activeMapId): BridgeSpec[] {
  if (mapId === 'grand') return GRAND_BRIDGES;
  if (mapId === 'village') return VILLAGE_BRIDGES;
  if (mapId === 'ice') return ICE_BRIDGES;
  if (mapId === 'canyon') return CANYON_BRIDGES;
  if (mapId === 'city') return CITY_BRIDGES;
  return TIMBERLAND_BRIDGES;
}

export function getMapZoneLabels(mapId: MapId = activeMapId): ZoneLabel[] {
  if (mapId === 'grand') return GRAND_ZONE_LABELS;
  if (mapId === 'village') return VILLAGE_ZONE_LABELS;
  if (mapId === 'ice') return ICE_ZONE_LABELS;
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
  if (mapId === 'grand') {
    const dRiver = Math.abs(z - grandRiverZ(x));
    const woodPond = Math.hypot(x + 340, z + 210) - 28;
    const desertOasis = Math.hypot(x - 360, z + 210) - 28;
    const iceLagoon = Math.hypot(x - 420, z - 360) - 34;
    return Math.min(dRiver, woodPond + 6, desertOasis + 6, iceLagoon + 6);
  }

  if (mapId === 'village') {
    const dRiver = Math.abs(z - villageRiverZ(x));
    const millPond = Math.hypot(x - 245, z - 210) - 24;
    return Math.min(dRiver, millPond + 6);
  }

  if (mapId === 'ice') {
    const dRiver = Math.abs(z - iceRiverZ(x));
    const auroraLagoon = Math.hypot(x - 190, z + 155) - 30;
    const frostTarn = Math.hypot(x + 205, z - 195) - 24;
    return Math.min(dRiver, auroraLagoon + 6, frostTarn + 5);
  }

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
 * Helper: nearest distance to Grand Frontier highways, rectangular beltway & city district grid.
 */
export function grandRoadDistance(x: number, z: number): number {
  const dEW = Math.abs(z);
  const dNS = Math.abs(x);
  const bx = Math.abs(x) - 660;
  const bz = Math.abs(z) - 480;
  const dBelt =
    Math.abs(x) <= 672 && Math.abs(z) <= 492
      ? Math.min(Math.abs(bx), Math.abs(bz))
      : Math.hypot(Math.max(0, bx), Math.max(0, bz));

  let dCity = 999;
  if (x < -10 && z > 10 && x > -840 && z < 660) {
    const gx = Math.abs(((x + 70) % 140 + 140) % 140 - 70);
    const gz = Math.abs(((z + 70) % 140 + 140) % 140 - 70);
    dCity = Math.min(gx, gz);
  }
  return Math.min(dEW, dNS, dBelt, dCity);
}

/**
 * Returns 0..1 indicating proximity to dirt exploration loop trails or paved avenues.
 */
export function trailFactorAt(x: number, z: number, mapId: MapId = activeMapId): number {
  if (mapId === 'grand') {
    const plaza = Math.max(0, 1 - smoothstep(38, 56, Math.hypot(x, z)));
    const dRoad = grandRoadDistance(x, z);
    const road = 1 - smoothstep(10.0, 15.0, dRoad);
    return Math.max(plaza, road);
  }

  if (mapId === 'village') {
    const plaza = isInVillagePlaza(x, z) ? 0.92 : 0;
    const road = 1 - smoothstep(7.5, 11.2, villageRoadDistance(x, z));
    return Math.max(plaza, road);
  }

  if (mapId === 'ice') {
    const plaza = Math.max(0, 1 - smoothstep(32, 48, Math.hypot(x, z)));
    const northLoop = Math.abs(Math.hypot(x / 310, (z + 180) / 145) - 1.0) * 185;
    const southLoop = Math.abs(Math.hypot(x / 315, (z - 285) / 120) - 1.0) * 160;
    const spine = Math.abs(z) < 420 ? Math.abs(x) : 999;
    const d = Math.min(northLoop, southLoop, spine);
    return Math.max(plaza, 1 - smoothstep(5.5, 11.5, d));
  }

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
  if (mapId === 'grand') {
    const w = getGrandBiomeWeights(x, z);
    const spawnFlatten = smoothstep(28, 72, Math.hypot(x, z));
    // Flatten main cross highways slightly so high-speed driving between biomes feels great
    const dHighway = Math.min(Math.abs(x), Math.abs(z));
    const hwyFlatten = smoothstep(14, 34, dHighway);
    const flatMask = Math.min(spawnFlatten, 0.3 + 0.7 * hwyFlatten);

    // Wood (NW) rolling hills + Lookout ridge
    const woodH =
      (Math.sin(x * 0.014) * Math.cos(z * 0.013) * 4.8 +
        Math.sin(x * 0.032 + 0.7) * Math.sin(z * 0.03) * 2.2) +
      Math.max(0, 1 - smoothstep(20, 110, Math.hypot(x + 560, z + 410))) * 16.5;

    // Desert (NE) dunes + stepped mesas
    const desertH =
      (Math.sin(x * 0.02 + Math.cos(z * 0.014)) * 3.8 +
        Math.cos(z * 0.024) * 2.4) +
      mesaHeight(x, z, 560, -400, 95, 18.0) +
      mesaHeight(x, z, 770, -240, 82, 22.0);

    // City (SW) flat paved district
    const cityH = 0.0;

    // Ice (SE) smooth undulating snow drifts + glacial peaks
    const iceH =
      (Math.sin(x * 0.016 + 0.4) * Math.cos(z * 0.017) * 3.6 +
        Math.cos((x + z) * 0.012) * 2.6) +
      Math.max(0, 1 - smoothstep(24, 120, Math.hypot(x - 760, z - 460))) * 22.0 +
      Math.max(0, 1 - smoothstep(20, 95, Math.hypot(x - 560, z - 380))) * 12.0;

    let h = 0.35 + (woodH * w.wood + desertH * w.desert + cityH * w.city + iceH * w.ice) * flatMask;

    // Rectangular outer ridge rim framing the entire 1920m × 1440m map
    const boxT = Math.max(Math.abs(x) / GRAND_HALF_X, Math.abs(z) / GRAND_HALF_Z);
    const rimT = smoothstep(0.95, 1.2, boxT);
    const rimWave = 0.8 + 0.2 * Math.sin(x * 0.011 + z * 0.009) + 0.14 * Math.cos(x * 0.023 - z * 0.017);
    h += rimT * rimT * 84 * rimWave;

    h = Math.max(0.28, h);

    // Carve Grand Canal river + Wood pond + Desert oasis + Ice glacial lagoon
    const riverD = creekSignedDistance(x, z, 'grand');
    const riverCarve = 1 - smoothstep(8.5, 22.0, riverD);
    if (riverCarve > 0) {
      h = THREE.MathUtils.lerp(h, -1.35, riverCarve);
    }

    return h;
  }

  if (mapId === 'village') {
    const r = Math.hypot(x, z);
    // Crisp flat village basin so every paved road, sidewalk & cottage sits flush
    let h = VILLAGE_GROUND_Y;

    // Gentle rolling countryside hills outside the village road grid
    const inTownBox =
      Math.abs(x) <= 345 && z >= -345 && z <= 305;
    if (!inTownBox) {
      const dxTown = Math.max(0, Math.abs(x) - 345);
      const dzTown = z < -345 ? -345 - z : z > 305 ? z - 305 : 0;
      const townBlend = smoothstep(0, 75, Math.hypot(dxTown, dzTown));
      const rolling =
        Math.sin(x * 0.014) * Math.cos(z * 0.014) * 3.8 +
        Math.sin(x * 0.028 + 0.6) * Math.cos(z * 0.026) * 1.9;
      h += Math.max(0, rolling + 1.4) * townBlend;
    }

    // Scenic distant green hills & alpine peaks framing the horizon
    const rimT = smoothstep(510, 785, r);
    const rimAngle = Math.atan2(z, x);
    const rimWave =
      0.78 +
      0.22 * Math.sin(rimAngle * 7.0 + 0.4) +
      0.16 * Math.cos(rimAngle * 13.0);
    h += rimT * rimT * 74 * rimWave;

    // Carve gentle Willow Creek & Mill Pond
    const creekD = creekSignedDistance(x, z, 'village');
    const creekCarve = 1 - smoothstep(7.2, 18.0, creekD);
    if (creekCarve > 0) {
      h = THREE.MathUtils.lerp(h, -1.28, creekCarve);
    }

    return h;
  }

  if (mapId === 'ice') {
    const spawnDist = Math.hypot(x, z);
    const spawnFlatten = smoothstep(18, 48, spawnDist);
    const drifts =
      Math.sin(x * 0.015 + 0.4) * Math.cos(z * 0.014 - 0.2) * 5.2 +
      Math.cos(x * 0.032 - z * 0.025) * 2.4 +
      Math.sin((x - z) * 0.008) * 3.4;

    const eastRidge = Math.max(0, 1 - smoothstep(18, 108, Math.hypot(x - 345, z + 45))) * 18.5;
    const westBowl = Math.max(0, 1 - smoothstep(22, 95, Math.hypot(x + 345, z - 20))) * 14.5;
    const northPeak = Math.max(0, 1 - smoothstep(22, 115, Math.hypot(x - 15, z + 390))) * 22.0;
    const southPeak = Math.max(0, 1 - smoothstep(22, 112, Math.hypot(x + 25, z - 425))) * 19.5;
    const citFlat = smoothstep(24, 52, Math.hypot(x - 185, z - 265));
    const lodgeFlat = smoothstep(18, 44, Math.hypot(x + 185, z + 165));

    const r = Math.hypot(x, z);
    const rimT = smoothstep(515, 785, r);
    const rimNoise =
      0.78 +
      0.24 * Math.sin(Math.atan2(z, x) * 6.0 + 0.8) +
      0.2 * Math.cos(Math.atan2(z, x) * 11.0);
    const glacierRim = rimT * rimT * 92 * rimNoise;

    let h =
      0.35 +
      drifts * spawnFlatten * citFlat * lodgeFlat +
      eastRidge +
      westBowl +
      northPeak +
      southPeak +
      glacierRim;
    h = Math.max(0.28, h);

    const riverD = creekSignedDistance(x, z, 'ice');
    const riverCarve = 1 - smoothstep(7.0, 18.0, riverD);
    if (riverCarve > 0) {
      h = THREE.MathUtils.lerp(h, -1.3, riverCarve);
    }
    return h;
  }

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
  if (mapId === 'grand') {
    if (groundHeightAt(x, z, 'grand') < WATER_LEVEL + 0.08) return 'Grand Canal';
    if (Math.hypot(x, z) < 58) return 'Central Crossroads';
    if (Math.hypot(x + 560, z + 410) < 92) return 'Lookout Cabin';
    if (Math.hypot(x - 560, z + 400) < 92) return 'Sunstone Arch';
    if (Math.hypot(x + 560, z - 360) < 92) return 'Skyline Spire';
    if (Math.hypot(x - 560, z - 380) < 92) return 'Aurora Citadel';
    if (x < 0 && z < 0) return 'Timberland Woods';
    if (x >= 0 && z < 0) return 'Red Rock Desert';
    if (x < 0 && z >= 0) return 'Metro City';
    return 'Frost Glacier';
  }

  if (mapId === 'village') {
    if (groundHeightAt(x, z, 'village') < WATER_LEVEL + 0.08) return 'Willow Creek';
    if (isInVillagePlaza(x, z)) return 'Town Square';
    if (Math.abs(x) < 16 && z >= -320 && z <= 280) return 'Main Street';
    if (Math.abs(z) < 16 && x >= -320 && x <= 320) return 'High Street';
    if (Math.hypot(x - 245, z + 240) < 78) return 'Windmill Farm';
    if (Math.hypot(x + 240, z - 220) < 72) return 'Orchard Park';
    if (x < -80 && z < 80) return 'West Cottages';
    if (x > 80 && z < 80) return 'Bakery Lane';
    if (z > 220) return 'South Crossing';
    if (Math.hypot(x, z) > 460) return 'North Meadow';
    return 'Maplebrook Village';
  }

  if (mapId === 'ice') {
    if (groundHeightAt(x, z, 'ice') < WATER_LEVEL + 0.08) return 'Glacial River';
    if (Math.hypot(x - 185, z - 265) < 72) return 'Aurora Citadel';
    if (Math.hypot(x + 185, z + 165) < 64) return 'Frost Lodge';
    if (Math.hypot(x - 190, z + 155) < 58) return 'Aurora Lagoon';
    if (Math.hypot(x + 205, z - 195) < 54) return 'Frost Tarn';
    if (Math.hypot(x - 345, z + 45) < 88) return 'Crystal Ridge';
    if (Math.hypot(x + 345, z - 20) < 88) return 'Snow Bowl';
    if (Math.hypot(x, z) < 44) return 'Base Outpost';
    if (Math.hypot(x, z) > 505) return 'Glacier Peaks';
    if (z < -220) return 'North Icefield';
    if (z > 220) return 'South Glacier';
    return 'Frostbite Glacier';
  }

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
  boostTexture: THREE.CanvasTexture;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const isCanyon = mapId === 'canyon';
  const isCity = mapId === 'city';
  const isIce = mapId === 'ice';
  const isVillage = mapId === 'village';
  const isGrand = mapId === 'grand';

  const planeW = isGrand ? GRAND_HALF_X * 2 + 440 : TERRAIN_SIZE;
  const planeH = isGrand ? GRAND_HALF_Z * 2 + 440 : TERRAIN_SIZE;
  const segX = isGrand ? 280 : 280;
  const segZ = isGrand ? 224 : 280;
  const geo = new THREE.PlaneGeometry(planeW, planeH, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();
  const cWoodBlend = new THREE.Color();
  const cDesertBlend = new THREE.Color();
  const cCityBlend = new THREE.Color();
  const cIceBlend = new THREE.Color();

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

  // Ice palette: crisp snowfields, glacial cyan, frost slate
  const cFrostWhite = new THREE.Color('#eef6ff');
  const cGlacierBlue = new THREE.Color('#9bd7f2');
  const cIceCliff = new THREE.Color('#6486a3');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeightAt(x, z, mapId);
    pos.setY(i, h);

    const trail = trailFactorAt(x, z, mapId);
    const creekD = creekSignedDistance(x, z, mapId);
    const r = Math.hypot(x, z);

    if (isGrand) {
      const w = getGrandBiomeWeights(x, z);
      // Wood color
      const fPatch = 0.5 + 0.5 * Math.sin(x * 0.025) * Math.cos(z * 0.025);
      cWoodBlend.copy(cMeadow).lerp(cPineFloor, fPatch * 0.7);
      if (h > 13.5) cWoodBlend.lerp(cRock, smoothstep(13.5, 28, h) * 0.85);
      // Desert color
      const dPatch = 0.5 + 0.5 * Math.sin(x * 0.02 + z * 0.014);
      cDesertBlend.copy(cDesertSand).lerp(cWarmDune, dPatch * 0.65);
      if (h > 9.0) {
        const strataWave = Math.sin(h * 0.9) * 0.5 + 0.5;
        const band = strataWave < 0.45 ? cStrataRed : strataWave < 0.8 ? cStrataTerracotta : cStrataCream;
        cDesertBlend.lerp(band, smoothstep(9.0, 16.0, h) * 0.9);
      }
      // City color
      const tile = 0.5 + 0.5 * Math.sin(x * 0.07) * Math.cos(z * 0.07);
      cCityBlend.copy(cSidewalk).lerp(cBlockConcrete, tile * 0.45);
      // Ice color
      const iPatch = 0.5 + 0.5 * Math.sin(x * 0.022 - z * 0.018);
      cIceBlend.copy(cFrostWhite).lerp(cGlacierBlue, iPatch * 0.48);
      if (h > 15.0) cIceBlend.lerp(cIceCliff, smoothstep(15.0, 32.0, h) * 0.7);

      // Weighted smooth blend across all 4 quadrants
      tmpColor.setRGB(
        cWoodBlend.r * w.wood + cDesertBlend.r * w.desert + cCityBlend.r * w.city + cIceBlend.r * w.ice,
        cWoodBlend.g * w.wood + cDesertBlend.g * w.desert + cCityBlend.g * w.city + cIceBlend.g * w.ice,
        cWoodBlend.b * w.wood + cDesertBlend.b * w.desert + cCityBlend.b * w.city + cIceBlend.b * w.ice
      );

      // Highway / City Avenue / Central Crossroads asphalt overlay
      if (trail > 0.02) {
        const roadCol = w.desert > 0.65 ? cCanyonTrack : w.wood > 0.65 ? cDirtTrail : cAsphalt;
        tmpColor.lerp(roadCol, trail * 0.9);
        const dHwy = Math.min(Math.abs(x), Math.abs(z));
        if (dHwy < 0.85 && r > 46) {
          const dash = Math.sin((Math.abs(x) < Math.abs(z) ? z : x) * 0.42) > 0.25 ? 0.55 : 0;
          if (dash > 0) tmpColor.lerp(cLaneDash, dash);
        }
      }

      if (h < WATER_LEVEL + 0.7) {
        const bankT = 1 - smoothstep(WATER_LEVEL - 0.35, WATER_LEVEL + 0.7, h);
        const bankCol = w.ice > 0.5 ? cGlacierBlue : w.city > 0.5 ? cCityRock : cSand;
        tmpColor.lerp(bankCol, bankT * 0.72);
      }

      const micro = Math.sin(x * 0.2) * Math.cos(z * 0.2) * 0.022;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 9 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.78;
        colors[i * 3 + 1] *= 0.84;
        colors[i * 3 + 2] *= 0.92;
      }
    } else if (isVillage) {
      // Lush sunny countryside meadow, golden farmland patches & hillside stone
      const lushPatch = 0.5 + 0.5 * Math.sin(x * 0.02 + 0.5) * Math.cos(z * 0.018);
      tmpColor.set('#5fa14b').lerp(new THREE.Color('#47853e'), lushPatch * 0.65);

      // Golden wheat field tint around Windmill Farm (NE outer corner)
      const farmDist = Math.hypot(x - 245, z + 240);
      if (farmDist < 68 && villageRoadDistance(x, z) > 12) {
        const farmT = 1 - smoothstep(42, 68, farmDist);
        tmpColor.lerp(new THREE.Color('#d6b252'), farmT * 0.82);
      }

      // Soft gravel apron right underneath roads (real 3D asphalt sits cleanly on top)
      if (trail > 0.02) {
        tmpColor.lerp(isInVillagePlaza(x, z) ? new THREE.Color('#c5b79c') : new THREE.Color('#8e918c'), trail * 0.75);
      }

      // Sandy pebble bank along Willow Creek
      if (h < WATER_LEVEL + 0.65) {
        const bankT = 1 - smoothstep(WATER_LEVEL - 0.35, WATER_LEVEL + 0.65, h);
        tmpColor.lerp(cSand, bankT * 0.75);
      }

      // Alpine meadow rock & soft snow caps on distant rim peaks
      if (h > 14.5 || r > 520) {
        const rockT = smoothstep(14.5, 28.0, h);
        tmpColor.lerp(cRock, rockT * 0.72);
      }
      if (h > 32.0) {
        const snowT = smoothstep(32.0, 48.0, h);
        tmpColor.lerp(cSnow, snowT * 0.85);
      }

      const micro = Math.sin(x * 0.24) * Math.cos(z * 0.24) * 0.022;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 8 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.8;
        colors[i * 3 + 1] *= 0.86;
        colors[i * 3 + 2] *= 0.9;
      }
    } else if (isIce) {
      const iPatch = 0.5 + 0.5 * Math.sin(x * 0.02 - z * 0.016);
      tmpColor.copy(cFrostWhite).lerp(cGlacierBlue, iPatch * 0.44);

      if (trail > 0.02) {
        tmpColor.lerp(cCityRock, trail * 0.65);
      }

      if (h < WATER_LEVEL + 0.8) {
        const bankT = 1 - smoothstep(WATER_LEVEL - 0.35, WATER_LEVEL + 0.8, h);
        tmpColor.lerp(cGlacierBlue, bankT * 0.82);
      }

      if (h > 13.5 || r > 515) {
        const cliffT = smoothstep(13.5, 29.0, h);
        tmpColor.lerp(cIceCliff, cliffT * 0.82);
      }

      const micro = Math.sin(x * 0.21) * Math.cos(z * 0.19) * 0.02;
      colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + micro));
      colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + micro));
      colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + micro));

      if (creekD < 8 && h < WATER_LEVEL) {
        colors[i * 3] *= 0.76;
        colors[i * 3 + 1] *= 0.88;
        colors[i * 3 + 2] *= 0.96;
      }
    } else if (isCity) {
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

  const repX = isGrand ? 84 : 64;
  const repY = isGrand ? 68 : 64;
  textures.terrainDetailMap.repeat.set(repX, repY);
  textures.terrainNormalMap.repeat.set(repX, repY);
  textures.terrainRoughnessMap.repeat.set(repX, repY);
  textures.terrainAOMap.repeat.set(repX, repY);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrainDetailMap,
    normalMap: textures.terrainNormalMap,
    normalScale: new THREE.Vector2(isCity ? 0.55 : isIce ? 0.65 : 0.95, isCity ? 0.55 : isIce ? 0.65 : 0.95),
    roughnessMap: textures.terrainRoughnessMap,
    aoMap: textures.terrainAOMap,
    aoMapIntensity: 0.55,
    roughness: 1.0,
    metalness: isCity || isGrand ? 0.04 : 0.02,
  });
  if (!isCity) {
    applySubsurfaceScattering(terrainMat, {
      color: isIce ? 0x9be7ff : isCanyon ? 0xfdba74 : 0xd9f99d,
      intensity: isIce ? 0.12 : isCanyon ? 0.06 : 0.08,
      distortion: 0.4,
      power: 4.0,
      wrap: 0.3,
      ambient: 0.0,
      useAlbedo: true,
      cacheKey: `terrain_${isIce ? 'ice' : isCanyon ? 'canyon' : 'grass'}`,
    });
  }
  applyWaterCaustics(terrainMat, {
    color: isCanyon ? 0x99f6e4 : isCity ? 0x7dd3fc : 0xa5f3fc,
    intensity: 0.85,
    mode: 'bed',
    cacheKey: 'terrain_bed',
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering creek / turquoise oasis lagoon / urban harbor river plane
  const waterGeo = new THREE.PlaneGeometry(planeW, planeH, isGrand ? 128 : 112, isGrand ? 96 : 112);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: isGrand ? 0x38b6d8 : isCity ? 0x2b95c4 : isCanyon ? 0x2dd4bf : isVillage ? 0x3db6d9 : 0x52c2e0,
    map: textures.waterRippleMap,
    normalMap: textures.waterNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.waterRoughnessMap,
    aoMap: textures.waterAOMap,
    aoMapIntensity: 0.35,
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.32,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.42,
    transparent: true,
    opacity: isCity ? 0.84 : isCanyon ? 0.82 : 0.8,
    side: THREE.DoubleSide,
  });
  applySubsurfaceScattering(waterMat, {
    color: isCanyon ? 0x2dd4bf : isCity ? 0x38bdf8 : 0x38e8f5,
    intensity: 0.38,
    distortion: 0.45,
    power: 3.8,
    wrap: 0.34,
    ambient: 0.06,
    useAlbedo: false,
    cacheKey: 'water',
  });
  applyWaterCaustics(waterMat, {
    color: isCanyon ? 0x99f6e4 : 0xbae6fd,
    intensity: 0.3,
    mode: 'surface',
    cacheKey: 'water_surf',
  });
  applyFresnelRimLight(waterMat, {
    color: 0xe0f2fe,
    intensity: 0.18,
    power: 4.0,
    skyMix: 0.55,
    cacheKey: 'water_rim',
  });
  applyPlanarWaterReflection(waterMat, 0.52);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Crisp real 3D asphalt roads, sidewalks, crosswalks & cobblestone plaza for Maplebrook Village
  const villageRoadRig = isVillage
    ? createVillageRoadMeshes(textures.terrainDetailMap.anisotropy || 4)
    : null;
  if (villageRoadRig) {
    group.add(villageRoadRig.group);
  }

  // Stunt ramps & bridges (steel/concrete for city & grand, dressed stone for village, timber for forest/canyon)
  const useSteel = isCity || isGrand;
  const woodMat = new THREE.MeshStandardMaterial({
    map: useSteel ? undefined : isVillage ? textures.rockMap : textures.woodPlankMap,
    normalMap: useSteel ? undefined : isVillage ? textures.rockNormalMap : textures.woodNormalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: useSteel ? undefined : isVillage ? textures.rockRoughnessMap : textures.woodRoughnessMap,
    aoMap: useSteel ? undefined : isVillage ? textures.rockAOMap : textures.woodAOMap,
    aoMapIntensity: 0.8,
    color: useSteel ? 0x64748b : isVillage ? 0xc8c1b5 : isCanyon ? 0xc27b48 : 0xd4a373,
    roughness: useSteel ? 0.62 : 1.0,
    metalness: useSteel ? 0.22 : 0.04,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    map: useSteel ? undefined : isVillage ? textures.rockMap : textures.woodPlankMap,
    normalMap: useSteel ? undefined : isVillage ? textures.rockNormalMap : textures.woodNormalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: useSteel ? undefined : isVillage ? textures.rockRoughnessMap : textures.woodRoughnessMap,
    aoMap: useSteel ? undefined : isVillage ? textures.rockAOMap : textures.woodAOMap,
    aoMapIntensity: 0.8,
    color: useSteel ? 0x334155 : isVillage ? 0x8f887d : isCanyon ? 0x7c4328 : 0x755238,
    roughness: useSteel ? 0.45 : 1.0,
    metalness: useSteel ? 0.55 : 0.04,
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
    // Scale world-unit ExtrudeGeometry UVs so scanned planks and stone read crisply
    const rampUv = extrudeGeo.getAttribute('uv');
    if (rampUv) {
      for (let i = 0; i < rampUv.count; i++) {
        rampUv.setXY(i, rampUv.getX(i) * 0.2, rampUv.getY(i) * 0.2);
      }
      rampUv.needsUpdate = true;
    }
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

  // Glowing animated turbo boost pads with scrolling forward chevrons
  const boostCanvas = document.createElement('canvas');
  boostCanvas.width = 128;
  boostCanvas.height = 256;
  const bCtx = boostCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#061a20';
    bCtx.fillRect(0, 0, 128, 256);
    // Subtle dark lane center gradient
    const laneGrad = bCtx.createLinearGradient(0, 0, 128, 0);
    laneGrad.addColorStop(0, 'rgba(34, 211, 238, 0.35)');
    laneGrad.addColorStop(0.18, 'rgba(6, 26, 32, 0.0)');
    laneGrad.addColorStop(0.82, 'rgba(6, 26, 32, 0.0)');
    laneGrad.addColorStop(1, 'rgba(34, 211, 238, 0.35)');
    bCtx.fillStyle = laneGrad;
    bCtx.fillRect(0, 0, 128, 256);
    // Side neon strips
    bCtx.fillStyle = '#22d3ee';
    bCtx.fillRect(0, 0, 8, 256);
    bCtx.fillRect(120, 0, 8, 256);
    // 2 bold tall V-chevrons pointing toward top of canvas (maps to local +Z forward launch direction)
    [68, 196].forEach((cy, idx) => {
      bCtx.strokeStyle = idx === 0 ? '#34d399' : '#fbbf24';
      bCtx.lineWidth = 18;
      bCtx.lineCap = 'round';
      bCtx.lineJoin = 'round';
      bCtx.beginPath();
      bCtx.moveTo(20, cy + 44);
      bCtx.lineTo(64, cy - 42);
      bCtx.lineTo(108, cy + 44);
      bCtx.stroke();

      bCtx.strokeStyle = idx === 0 ? '#d1fae5' : '#fef3c7';
      bCtx.lineWidth = 6;
      bCtx.beginPath();
      bCtx.moveTo(20, cy + 44);
      bCtx.lineTo(64, cy - 42);
      bCtx.lineTo(108, cy + 44);
      bCtx.stroke();
    });
  }
  const boostTexture = new THREE.CanvasTexture(boostCanvas);
  boostTexture.colorSpace = THREE.SRGBColorSpace;
  boostTexture.wrapS = THREE.ClampToEdgeWrapping;
  boostTexture.wrapT = THREE.RepeatWrapping;
  boostTexture.repeat.set(1, 1);

  const boostMat = new THREE.MeshBasicMaterial({
    map: boostTexture,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const boostFrameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(0.28, 1.9, 2.8),
    toneMapped: false,
  });

  const boostPads = getMapBoostPads(mapId);
  boostPads.forEach((pad) => {
    const sinY = Math.sin(pad.yaw);
    const cosY = Math.cos(pad.yaw);
    // Conformed chevron strip geometry positioned directly in world space so all 4 corners hug slopes
    const stripGeo = new THREE.PlaneGeometry(pad.width, pad.length, 4, 8);
    stripGeo.rotateX(-Math.PI / 2);
    stripGeo.rotateY(Math.PI);
    const sPos = stripGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const lx = sPos.getX(i);
      const lz = sPos.getZ(i);
      const wx = pad.x + lx * cosY + lz * sinY;
      const wz = pad.z - lx * sinY + lz * cosY;
      const wy = groundHeightAt(wx, wz, mapId) + 0.14;
      sPos.setXYZ(i, wx, wy, wz);
    }
    stripGeo.computeVertexNormals();
    rampGeos.push(stripGeo);
    const strip = new THREE.Mesh(stripGeo, boostMat);
    group.add(strip);

    // Conformed glowing side curb rails hugging exact terrain height
    [-pad.width * 0.5, pad.width * 0.5].forEach((sideX) => {
      const railGeo = new THREE.BoxGeometry(0.32, 0.22, pad.length, 1, 1, 8);
      const rPos = railGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const lx = rPos.getX(i) + sideX;
        const ly = rPos.getY(i);
        const lz = rPos.getZ(i);
        const wx = pad.x + lx * cosY + lz * sinY;
        const wz = pad.z - lx * sinY + lz * cosY;
        const wy = groundHeightAt(wx, wz, mapId) + 0.16 + ly;
        rPos.setXYZ(i, wx, wy, wz);
      }
      railGeo.computeVertexNormals();
      rampGeos.push(railGeo);
      const rail = new THREE.Mesh(railGeo, boostFrameMat);
      group.add(rail);
    });
  });

  return {
    group,
    waterMesh,
    boostTexture,
    dispose: () => {
      geo.dispose();
      terrainMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      woodMat.dispose();
      braceMat.dispose();
      stripeMat.dispose();
      boostTexture.dispose();
      boostMat.dispose();
      boostFrameMat.dispose();
      rampGeos.forEach((g) => g.dispose());
      villageRoadRig?.dispose();
    },
  };
}
