import * as THREE from 'three';
import {
  WATER_LEVEL,
  creekSignedDistance,
  getMapBounds,
  groundHeightAt,
  surfaceHeightAt,
} from './terrain';
import type { ProceduralTextureSet } from './textures';
import type { MapId, ObstacleCircle } from './types';
import { VILLAGE_LANE_OFFSET, buildVillageRoadLoop } from './villageRoads';
import { applyFresnelRimLight } from './optics';

export type NpcRole = 'traffic' | 'friend';
export type NpcStyle = 'sedan' | 'pickup' | 'van' | 'buddyTruck' | 'buddyBuggy';

interface Waypoint {
  x: number;
  z: number;
}

export interface NpcVehicle {
  id: number;
  role: NpcRole;
  style: NpcStyle;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  beaconRing: THREE.Mesh | null;
  flagPivot: THREE.Group | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  baseSpeed: number;
  radius: number;
  topY: number;
  wheelRadius: number;
  route: Waypoint[];
  routeIndex: number;
  routeDir: 1 | -1;
  laneOffset: number;
  following: boolean;
  followTimer: number;
  followOffsetX: number;
  followOffsetZ: number;
  hopVelY: number;
  hopOffset: number;
  bumpCooldown: number;
  yieldTimer: number;
  beepCooldown: number;
  phase: number;
}

export interface NpcTrafficRig {
  group: THREE.Group;
  vehicles: NpcVehicle[];
  setFriendsEnabled: (enabled: boolean) => void;
  reactToHorn: (px: number, pz: number) => 'friend' | 'traffic' | null;
  handlePlayerBump: (
    vehicle: NpcVehicle,
    pushNx: number,
    pushNz: number,
    impactSpeed: number
  ) => void;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
    isStarlight: boolean,
    obstacles: ObstacleCircle[]
  ) => void;
  dispose: () => void;
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function buildEllipseRoute(rx: number, rz: number, segments: number, waveAmp = 0, waveFreq = 0, wavePhase = 0): Waypoint[] {
  const pts: Waypoint[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const mod = waveAmp !== 0 ? 1 + waveAmp * Math.sin(a * waveFreq + wavePhase) : 1;
    pts.push({
      x: Math.cos(a) * rx * mod,
      z: Math.sin(a) * rz * mod,
    });
  }
  return pts;
}

function getTrafficRoutes(mapId: MapId): { pts: Waypoint[]; speed: number; count: number; laneOffset: number }[] {
  if (mapId === 'village') {
    // Inner Town Square loop (passes directly along Main Street & High Street!)
    const mainLoop = buildVillageRoadLoop(
      [
        { x: -160, z: -160 },
        { x: 160, z: -160 },
        { x: 160, z: 0 },
        { x: 0, z: 0 },
        { x: -160, z: 0 },
      ],
      22,
      6.0
    );
    // Main Street River Crossing Loop (crosses Willow Creek over real stone bridges at x=0 and x=160)
    const eastBridgeLoop = buildVillageRoadLoop(
      [
        { x: 0, z: -160 },
        { x: 160, z: -160 },
        { x: 160, z: 280 },
        { x: 0, z: 280 },
      ],
      22,
      6.0
    );
    // West Village & Orchard Loop (crosses Willow Creek over bridges at x=-320 and x=0)
    const westLoop = buildVillageRoadLoop(
      [
        { x: -320, z: -160 },
        { x: 0, z: -160 },
        { x: 0, z: 280 },
        { x: -320, z: 280 },
      ],
      24,
      6.0
    );
    // Outer Country Ring Road connecting Windmill Farm, North Meadow & South Crossing
    const outerRing = buildVillageRoadLoop(
      [
        { x: -320, z: -320 },
        { x: 320, z: -320 },
        { x: 320, z: 280 },
        { x: -320, z: 280 },
      ],
      26,
      6.0
    );
    return [
      { pts: mainLoop, speed: 13.5, count: 4, laneOffset: VILLAGE_LANE_OFFSET },
      { pts: eastBridgeLoop, speed: 14.5, count: 4, laneOffset: VILLAGE_LANE_OFFSET },
      { pts: westLoop, speed: 14.0, count: 4, laneOffset: VILLAGE_LANE_OFFSET },
      { pts: outerRing, speed: 16.5, count: 6, laneOffset: VILLAGE_LANE_OFFSET },
    ];
  }

  if (mapId === 'grand') {
    const beltway: Waypoint[] = [
      { x: -660, z: -480 },
      { x: 0, z: -480 },
      { x: 660, z: -480 },
      { x: 660, z: 0 },
      { x: 660, z: 480 },
      { x: 0, z: 480 },
      { x: -660, z: 480 },
      { x: -660, z: 0 },
    ];
    // Central cross highway connecting all 4 quadrants using bridged x=0 and x=±660
    const northLoop: Waypoint[] = [
      { x: -660, z: 0 },
      { x: 0, z: 0 },
      { x: 660, z: 0 },
      { x: 660, z: -480 },
      { x: 0, z: -480 },
      { x: -660, z: -480 },
    ];
    // South downtown + Ice highway loop (south of Grand Canal, using bridged x=-660, 0, 660)
    const southLoop: Waypoint[] = [
      { x: -660, z: 280 },
      { x: -360, z: 280 },
      { x: 0, z: 280 },
      { x: 0, z: 480 },
      { x: -660, z: 480 },
    ];
    const eastLoop: Waypoint[] = [
      { x: 0, z: 0 },
      { x: 660, z: 0 },
      { x: 660, z: 480 },
      { x: 0, z: 480 },
    ];
    return [
      { pts: beltway, speed: 24, count: 6, laneOffset: 2.2 },
      { pts: northLoop, speed: 22, count: 5, laneOffset: 2.0 },
      { pts: southLoop, speed: 19, count: 4, laneOffset: 2.0 },
      { pts: eastLoop, speed: 21, count: 4, laneOffset: 2.0 },
    ];
  }

  if (mapId === 'city') {
    // All N-S legs use bridged avenues (-360, -240, -120, 0, 120, 360) and avoid Metro Park (-225, -145)
    const innerRing: Waypoint[] = [
      { x: -120, z: -120 },
      { x: 120, z: -120 },
      { x: 120, z: 120 },
      { x: -120, z: 120 },
    ];
    const southRiverLoop: Waypoint[] = [
      { x: -360, z: 0 },
      { x: -120, z: 0 },
      { x: 0, z: 0 },
      { x: 120, z: 0 },
      { x: 120, z: 360 },
      { x: -360, z: 360 },
    ];
    const northLoop: Waypoint[] = [
      { x: 0, z: -360 },
      { x: 360, z: -360 },
      { x: 360, z: 0 },
      { x: 0, z: 0 },
    ];
    // East bridged loop across the harbor river via x=120 and x=360 bridges
    const eastBridgeLoop: Waypoint[] = [
      { x: 120, z: -240 },
      { x: 360, z: -240 },
      { x: 360, z: 181 },
      { x: 360, z: 360 },
      { x: 120, z: 360 },
      { x: 120, z: 205 },
    ];
    return [
      { pts: innerRing, speed: 18, count: 4, laneOffset: 2.2 },
      { pts: southRiverLoop, speed: 19, count: 4, laneOffset: 2.0 },
      { pts: northLoop, speed: 20, count: 4, laneOffset: 2.2 },
      { pts: eastBridgeLoop, speed: 20, count: 4, laneOffset: 2.0 },
    ];
  }

  if (mapId === 'ice') {
    const northIceLoop: Waypoint[] = [
      { x: -245, z: -90 },
      { x: 0, z: -60 },
      { x: 245, z: -85 },
      { x: 325, z: -185 },
      { x: 120, z: -325 },
      { x: -120, z: -320 },
      { x: -315, z: -190 },
    ];
    const southIceLoop: Waypoint[] = [
      { x: -245, z: 220 },
      { x: -60, z: 225 },
      { x: 80, z: 235 },
      { x: 265, z: 215 },
      { x: 315, z: 315 },
      { x: 80, z: 395 },
      { x: -160, z: 385 },
      { x: -315, z: 300 },
    ];
    return [
      { pts: northIceLoop, speed: 20, count: 5, laneOffset: 2.6 },
      { pts: southIceLoop, speed: 19, count: 4, laneOffset: 2.6 },
    ];
  }

  if (mapId === 'canyon') {
    // South & North dry rally loops + bridged central loop (x≈-16/105 kept clear of wash/oasis)
    const southLoop: Waypoint[] = [
      { x: -240, z: 175 },
      { x: 0, z: 180 },
      { x: 240, z: 175 },
      { x: 340, z: 260 },
      { x: 120, z: 360 },
      { x: -160, z: 350 },
      { x: -330, z: 250 },
    ];
    const northLoop: Waypoint[] = [
      { x: -260, z: -40 },
      { x: 0, z: -55 },
      { x: 260, z: -45 },
      { x: 350, z: -200 },
      { x: 120, z: -340 },
      { x: -160, z: -330 },
      { x: -340, z: -180 },
    ];
    return [
      { pts: southLoop, speed: 21, count: 5, laneOffset: 2.8 },
      { pts: northLoop, speed: 20, count: 5, laneOffset: 2.8 },
    ];
  }

  // Timberland: dry South meadow loop + North pine ridge loop (both stay completely clear of Crystal Creek)
  const southMeadowLoop: Waypoint[] = [
    { x: -280, z: 40 },
    { x: -120, z: 25 },
    { x: 60, z: 25 },
    { x: 260, z: 45 },
    { x: 350, z: 200 },
    { x: 160, z: 345 },
    { x: -140, z: 350 },
    { x: -340, z: 205 },
  ];
  const northRidgeLoop: Waypoint[] = [
    { x: -240, z: -210 },
    { x: -40, z: -220 },
    { x: 180, z: -210 },
    { x: 320, z: -290 },
    { x: 140, z: -385 },
    { x: -120, z: -385 },
    { x: -320, z: -300 },
  ];
  return [
    { pts: southMeadowLoop, speed: 18, count: 6, laneOffset: 2.8 },
    { pts: northRidgeLoop, speed: 17, count: 4, laneOffset: 2.8 },
  ];
}

function getFriendRoutes(mapId: MapId): { pts: Waypoint[]; speed: number; style: NpcStyle; color: number; accent: number; laneOffset?: number }[] {
  if (mapId === 'village') {
    // Roaming buddies strictly follow the real paved village road lanes until honked at!
    return [
      {
        pts: buildVillageRoadLoop(
          [
            { x: 0, z: 0 },
            { x: 0, z: -160 },
            { x: 160, z: -160 },
            { x: 160, z: 0 },
          ],
          20,
          5.5
        ),
        speed: 14.5,
        style: 'buddyTruck',
        color: 0x06b6d4,
        accent: 0xfde047,
        laneOffset: VILLAGE_LANE_OFFSET,
      },
      {
        pts: buildVillageRoadLoop(
          [
            { x: -160, z: 0 },
            { x: 0, z: 0 },
            { x: 0, z: 280 },
            { x: -160, z: 280 },
          ],
          22,
          5.5
        ),
        speed: 15.0,
        style: 'buddyBuggy',
        color: 0x84cc16,
        accent: 0xffffff,
        laneOffset: VILLAGE_LANE_OFFSET,
      },
      {
        pts: buildVillageRoadLoop(
          [
            { x: 0, z: -320 },
            { x: 320, z: -320 },
            { x: 320, z: 0 },
            { x: 0, z: 0 },
          ],
          24,
          5.5
        ),
        speed: 16.0,
        style: 'buddyBuggy',
        color: 0xec4899,
        accent: 0xfde047,
        laneOffset: VILLAGE_LANE_OFFSET,
      },
    ];
  }

  if (mapId === 'ice') {
    return [
      {
        pts: [
          { x: -190, z: -60 },
          { x: 120, z: -60 },
          { x: 280, z: -190 },
          { x: 0, z: -310 },
          { x: -280, z: -190 },
        ],
        speed: 22,
        style: 'buddyTruck',
        color: 0x06b6d4,
        accent: 0xfde047,
      },
      {
        pts: [
          { x: -220, z: 250 },
          { x: 0, z: 235 },
          { x: 245, z: 225 },
          { x: 265, z: 350 },
          { x: -180, z: 375 },
        ],
        speed: 23,
        style: 'buddyBuggy',
        color: 0xf97316,
        accent: 0xffffff,
      },
    ];
  }

  if (mapId === 'grand') {
    return [
      {
        // Grand Explorer looping through all 4 biomes
        pts: [
          { x: -320, z: -310 },
          { x: 260, z: -320 },
          { x: 660, z: -260 },
          { x: 660, z: 320 },
          { x: 260, z: 480 },
          { x: -320, z: 480 },
          { x: -660, z: 220 },
          { x: -660, z: -240 },
        ],
        speed: 24,
        style: 'buddyTruck',
        color: 0x06b6d4, // turquoise
        accent: 0xfde047,
      },
      {
        // Wood & Central Crossroads buddy
        pts: [
          { x: -24, z: -20 },
          { x: -220, z: -20 },
          { x: -520, z: -300 },
          { x: -180, z: -480 },
          { x: 0, z: -260 },
        ],
        speed: 19,
        style: 'buddyBuggy',
        color: 0x84cc16, // lime
        accent: 0xffffff,
      },
      {
        // Desert Dune runner
        pts: [
          { x: 210, z: -35 },
          { x: 520, z: -80 },
          { x: 660, z: -320 },
          { x: 420, z: -480 },
          { x: 160, z: -260 },
        ],
        speed: 22,
        style: 'buddyBuggy',
        color: 0xf97316, // mango
        accent: 0xfef08a,
      },
      {
        // City cruiser
        pts: [
          { x: -660, z: 280 },
          { x: -420, z: 280 },
          { x: -420, z: 560 },
          { x: -660, z: 560 },
        ],
        speed: 18,
        style: 'buddyTruck',
        color: 0xec4899, // hot pink
        accent: 0xf8fafc,
      },
      {
        // Ice glacier scout
        pts: [
          { x: 120, z: 480 },
          { x: 660, z: 480 },
          { x: 660, z: 240 },
          { x: 240, z: 240 },
        ],
        speed: 21,
        style: 'buddyTruck',
        color: 0xa855f7, // bright violet
        accent: 0x67e8f9,
      },
      {
        // Central Crossroads greeter looping right near spawn!
        pts: buildEllipseRoute(58, 52, 16),
        speed: 15,
        style: 'buddyBuggy',
        color: 0x22c55e, // emerald
        accent: 0xfde047,
      },
    ];
  }

  return [
    {
      pts: buildEllipseRoute(mapId === 'city' ? 120 : 68, mapId === 'city' ? 120 : 62, 18),
      speed: 16,
      style: 'buddyTruck',
      color: 0x06b6d4,
      accent: 0xfde047,
    },
    {
      pts: buildEllipseRoute(mapId === 'city' ? 240 : 185, mapId === 'city' ? 240 : 165, 22),
      speed: 18,
      style: 'buddyBuggy',
      color: 0x84cc16,
      accent: 0xffffff,
    },
    {
      pts: [
        { x: -360, z: -240 },
        { x: -120, z: -240 },
        { x: -120, z: 0 },
        { x: -360, z: 0 },
      ].map((p) => (mapId === 'city' ? { x: p.x === -240 ? -120 : p.x, z: p.z } : { x: p.x * 0.72, z: p.z * 0.72 })),
      speed: 17,
      style: 'buddyBuggy',
      color: 0xec4899,
      accent: 0xfde047,
    },
    {
      pts: buildEllipseRoute(mapId === 'city' ? 360 : 285, mapId === 'city' ? 360 : 255, 26),
      speed: 20,
      style: 'buddyTruck',
      color: 0xf97316,
      accent: 0x38bdf8,
    },
  ];
}

export function createNpcTrafficRig(
  textures: ProceduralTextureSet,
  mapId: MapId
): NpcTrafficRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared materials for zero bloat
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x242e3d,
      map: textures.chassisNoiseMap,
      normalMap: textures.chassisNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: textures.chassisRoughnessMap,
      aoMap: textures.chassisAOMap,
      aoMapIntensity: 0.65,
      roughness: 1.0,
      metalness: 0.25,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111e2c, roughness: 0.16, metalness: 0.3 })
  );
  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      map: textures.tireTreadMap,
      normalMap: textures.tireTreadNormalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.tireTreadRoughnessMap,
      aoMap: textures.tireTreadAOMap,
      aoMapIntensity: 0.85,
      roughness: 1.0,
      metalness: 0.04,
    })
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe3ea, roughness: 0.22, metalness: 0.82 })
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe49e,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    })
  );
  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  const flagPoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.8 })
  );

  // Shared primitive geometries
  const wheelGeoSmall = trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.38, 12));
  wheelGeoSmall.rotateZ(Math.PI / 2);
  const wheelGeoBig = trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.64, 14));
  wheelGeoBig.rotateZ(Math.PI / 2);
  const rimGeoSmall = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 8));
  rimGeoSmall.rotateZ(Math.PI / 2);
  const rimGeoBig = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.66, 8));
  rimGeoBig.rotateZ(Math.PI / 2);
  const lampGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.14));
  const shadowGeo = trackGeo(new THREE.CircleGeometry(2.4, 14));
  shadowGeo.rotateX(-Math.PI / 2);
  const beaconGeo = trackGeo(new THREE.TorusGeometry(2.75, 0.14, 8, 22));
  beaconGeo.rotateX(Math.PI / 2);
  const flagPoleGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 2.5, 6));
  flagPoleGeo.translate(0, 1.25, 0);
  const flagClothGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.62, 1.05));
  flagClothGeo.translate(0, 2.2, 0.5);

  // Traffic palette (pleasant toy-scale cars)
  const trafficPalette: { style: NpcStyle; color: number }[] = [
    { style: 'sedan', color: 0xfacc15 }, // taxi yellow
    { style: 'pickup', color: 0x3b82f6 }, // sky blue
    { style: 'van', color: 0xf8fafc }, // white camper van
    { style: 'sedan', color: 0xef4444 }, // cherry red
    { style: 'pickup', color: 0x10b981 }, // mint pickup
    { style: 'van', color: 0xf59e0b }, // amber van
    { style: 'sedan', color: 0x64748b }, // slate sedan
  ];

  const buildMesh = (
    style: NpcStyle,
    colorHex: number,
    accentHex: number,
    isFriend: boolean
  ): {
    root: THREE.Group;
    bodyGroup: THREE.Group;
    wheelMeshes: THREE.Object3D[];
    beaconRing: THREE.Mesh | null;
    flagPivot: THREE.Group | null;
    wheelRadius: number;
    radius: number;
    topY: number;
  } => {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const paintMat = trackMat(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: colorHex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.carPaintNormalMap,
          normalScale: new THREE.Vector2(0.14, 0.14),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.16,
          envMapIntensity: 0.42,
        }),
        { color: 0xfff8eb, intensity: 0.16, power: 4.0, skyMix: 0.42, cacheKey: 'npc_paint' }
      )
    );
    const accentMat = trackMat(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.carPaintNormalMap,
          normalScale: new THREE.Vector2(0.12, 0.12),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.2,
          envMapIntensity: 0.42,
          emissive: isFriend ? accentHex : 0x000000,
          emissiveIntensity: isFriend ? 0.2 : 0,
        }),
        { color: 0xfef3c7, intensity: 0.14, power: 4.0, skyMix: 0.38, cacheKey: 'npc_accent' }
      )
    );

    const wheelMeshes: THREE.Object3D[] = [];
    const isBig = style === 'buddyTruck';
    const isBuggy = style === 'buddyBuggy';
    const wheelR = isBig ? 0.92 : 0.52;
    const wGeo = isBig ? wheelGeoBig : wheelGeoSmall;
    const rGeo = isBig ? rimGeoBig : rimGeoSmall;

    const addWheel = (wx: number, wy: number, wz: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(wGeo, rubberMat);
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(rGeo, rimMat);
      wg.add(rim);
      root.add(wg);
      wheelMeshes.push(wg);
    };

    const contact = new THREE.Mesh(shadowGeo, shadowMat);
    contact.position.y = 0.08;
    contact.scale.set(isBig ? 1.1 : 0.92, 1, isBig ? 1.2 : 1.1);
    root.add(contact);

    let radius = 2.05;
    let topY = 2.4;

    if (style === 'buddyTruck') {
      addWheel(-1.42, wheelR, -1.48);
      addWheel(1.42, wheelR, -1.48);
      addWheel(-1.42, wheelR, 1.48);
      addWheel(1.42, wheelR, 1.48);

      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.45, 4.1)), chassisMat);
      frame.position.y = 1.2;
      bodyGroup.add(frame);

      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.85, 4.45)), paintMat);
      lower.position.y = 1.78;
      lower.castShadow = true;
      lower.receiveShadow = true;
      bodyGroup.add(lower);

      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.2, 4.1)), accentMat);
      stripe.position.y = 1.75;
      bodyGroup.add(stripe);

      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.95, 2.0)), paintMat);
      cab.position.set(0, 2.6, -0.35);
      cab.castShadow = true;
      bodyGroup.add(cab);

      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.62, 1.75)), glassMat);
      win.position.set(0, 2.62, -0.38);
      bodyGroup.add(win);

      radius = 2.25;
      topY = 3.2;
    } else if (style === 'buddyBuggy') {
      addWheel(-1.32, wheelR, -1.42);
      addWheel(1.32, wheelR, -1.42);
      addWheel(-1.32, wheelR, 1.42);
      addWheel(1.32, wheelR, 1.42);

      const tub = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.56, 3.65)), paintMat);
      tub.position.y = 0.78;
      tub.castShadow = true;
      bodyGroup.add(tub);

      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.3, 1.25)), accentMat);
      hood.position.set(0, 1.12, -1.0);
      bodyGroup.add(hood);

      const cage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.88, 1.55)), chassisMat);
      cage.position.set(0, 1.48, 0.15);
      cage.castShadow = true;
      bodyGroup.add(cage);

      const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.42, 0.16)), glassMat);
      visor.position.set(0, 1.5, -0.62);
      visor.rotation.x = -0.35;
      bodyGroup.add(visor);

      radius = 1.95;
      topY = 2.1;
    } else if (style === 'van') {
      addWheel(-1.05, wheelR, -1.35);
      addWheel(1.05, wheelR, -1.35);
      addWheel(-1.05, wheelR, 1.35);
      addWheel(1.05, wheelR, 1.35);

      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 1.72, 4.35)), paintMat);
      body.position.y = 1.36;
      body.castShadow = true;
      body.receiveShadow = true;
      bodyGroup.add(body);

      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.55, 3.6)), glassMat);
      band.position.set(0, 1.66, -0.2);
      bodyGroup.add(band);

      radius = 2.15;
      topY = 2.45;
    } else if (style === 'pickup') {
      addWheel(-1.05, wheelR, -1.42);
      addWheel(1.05, wheelR, -1.42);
      addWheel(-1.05, wheelR, 1.42);
      addWheel(1.05, wheelR, 1.42);

      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.72, 4.4)), paintMat);
      lower.position.y = 0.88;
      lower.castShadow = true;
      lower.receiveShadow = true;
      bodyGroup.add(lower);

      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.76, 1.75)), paintMat);
      cab.position.set(0, 1.58, -0.45);
      cab.castShadow = true;
      bodyGroup.add(cab);

      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.5, 1.52)), glassMat);
      win.position.set(0, 1.6, -0.46);
      bodyGroup.add(win);

      radius = 2.1;
      topY = 2.2;
    } else {
      // Sedan
      addWheel(-0.98, wheelR, -1.28);
      addWheel(0.98, wheelR, -1.28);
      addWheel(-0.98, wheelR, 1.28);
      addWheel(0.98, wheelR, 1.28);

      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.62, 4.05)), paintMat);
      lower.position.y = 0.8;
      lower.castShadow = true;
      lower.receiveShadow = true;
      bodyGroup.add(lower);

      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.64, 2.05)), paintMat);
      cabin.position.set(0, 1.4, 0.12);
      cabin.castShadow = true;
      bodyGroup.add(cabin);

      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.44, 1.8)), glassMat);
      win.position.set(0, 1.42, 0.12);
      bodyGroup.add(win);

      radius = 1.98;
      topY = 1.9;
    }

    // Front headlights & rear taillights (local -Z is forward)
    const lampY = isBig ? 1.88 : isBuggy ? 0.92 : 0.92;
    const lampZ = isBig ? -2.24 : isBuggy ? -1.84 : style === 'sedan' ? -2.04 : -2.22;
    const rearZ = -lampZ;
    [-0.65, 0.65].forEach((lx) => {
      const hl = new THREE.Mesh(lampGeo, headlightMat);
      hl.position.set(lx, lampY, lampZ);
      bodyGroup.add(hl);
      const tl = new THREE.Mesh(lampGeo, taillightMat);
      tl.position.set(lx, lampY, rearZ);
      bodyGroup.add(tl);
    });

    // Roaming Friend signature: antenna flag pennant + glowing ground ring when following
    let beaconRing: THREE.Mesh | null = null;
    let flagPivot: THREE.Group | null = null;
    if (isFriend) {
      const ringMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      beaconRing = new THREE.Mesh(beaconGeo, ringMat);
      beaconRing.position.y = 0.22;
      beaconRing.visible = false;
      root.add(beaconRing);

      flagPivot = new THREE.Group();
      flagPivot.position.set(0.65, isBig ? 2.1 : 1.0, 1.3);
      const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
      flagPivot.add(pole);
      const clothMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        })
      );
      const cloth = new THREE.Mesh(flagClothGeo, clothMat);
      flagPivot.add(cloth);
      bodyGroup.add(flagPivot);
    }

    return { root, bodyGroup, wheelMeshes, beaconRing, flagPivot, wheelRadius: wheelR, radius, topY };
  };

  const vehicles: NpcVehicle[] = [];
  let nextId = 0;

  const sampleWaypointPos = (route: Waypoint[], idx: number, dir: 1 | -1, laneOffset: number) => {
    const n = route.length;
    const curr = route[((idx % n) + n) % n];
    const next = route[(((idx + dir) % n) + n) % n];
    const dx = next.x - curr.x;
    const dz = next.z - curr.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const tx = dx / len;
    const tz = dz / len;
    // Right-hand side perpendicular vector when facing (tx, tz)
    const rx = -tz;
    const rz = tx;
    return {
      x: curr.x + rx * laneOffset,
      z: curr.z + rz * laneOffset,
      yaw: Math.atan2(-tx, -tz),
    };
  };

  // Spawn road traffic vehicles across loops
  const trafficRoutes = getTrafficRoutes(mapId);
  trafficRoutes.forEach((tr, routeIdx) => {
    for (let i = 0; i < tr.count; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const startIdx = Math.floor((i / tr.count) * tr.pts.length) % tr.pts.length;
      const spec = trafficPalette[(nextId + routeIdx) % trafficPalette.length];
      const built = buildMesh(spec.style, spec.color, 0xffffff, false);
      const start = sampleWaypointPos(tr.pts, startIdx, dir, tr.laneOffset);
      const sy = surfaceHeightAt(start.x, start.z, mapId, 12);
      built.root.position.set(start.x, sy, start.z);
      built.root.rotation.y = start.yaw;
      group.add(built.root);

      vehicles.push({
        id: nextId++,
        role: 'traffic',
        style: spec.style,
        ...built,
        x: start.x,
        y: sy,
        z: start.z,
        yaw: start.yaw,
        pitch: 0,
        roll: 0,
        speed: tr.speed * (0.9 + (i % 3) * 0.08),
        baseSpeed: tr.speed * (0.9 + (i % 3) * 0.08),
        route: tr.pts,
        routeIndex: (startIdx + dir + tr.pts.length) % tr.pts.length,
        routeDir: dir,
        laneOffset: tr.laneOffset,
        following: false,
        followTimer: 0,
        followOffsetX: 0,
        followOffsetZ: 0,
        hopVelY: 0,
        hopOffset: 0,
        bumpCooldown: 0,
        yieldTimer: 0,
        beepCooldown: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  });

  // Spawn roaming friendly buddy trucks & buggies
  const friendRoutes = getFriendRoutes(mapId);
  friendRoutes.forEach((fr, idx) => {
    const built = buildMesh(fr.style, fr.color, fr.accent, true);
    const startIdx = Math.floor((idx / friendRoutes.length) * fr.pts.length) % fr.pts.length;
    const laneOff = fr.laneOffset ?? 0;
    const start = sampleWaypointPos(fr.pts, startIdx, 1, laneOff);
    const sy = surfaceHeightAt(start.x, start.z, mapId, 12);
    built.root.position.set(start.x, sy, start.z);
    built.root.rotation.y = start.yaw;
    group.add(built.root);

    const side = idx % 2 === 0 ? 1 : -1;
    vehicles.push({
      id: nextId++,
      role: 'friend',
      style: fr.style,
      ...built,
      x: start.x,
      y: sy,
      z: start.z,
      yaw: start.yaw,
      pitch: 0,
      roll: 0,
      speed: fr.speed,
      baseSpeed: fr.speed,
      route: fr.pts,
      routeIndex: (startIdx + 1) % fr.pts.length,
      routeDir: 1,
      laneOffset: laneOff,
      following: false,
      followTimer: 0,
      followOffsetX: side * (8.5 + (idx % 3) * 3.5),
      followOffsetZ: 7.5 + idx * 1.4,
      hopVelY: 0,
      hopOffset: 0,
      bumpCooldown: 0,
      yieldTimer: 0,
      beepCooldown: 0,
      phase: idx * 1.3,
    });
  });

  let friendsEnabled = true;

  const setFriendsEnabled = (enabled: boolean): void => {
    friendsEnabled = enabled;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.role === 'friend') {
        v.root.visible = enabled;
        if (!enabled) {
          v.following = false;
          v.followTimer = 0;
          if (v.beaconRing) v.beaconRing.visible = false;
        }
      }
    }
  };

  const reactToHorn = (px: number, pz: number): 'friend' | 'traffic' | null => {
    let reply: 'friend' | 'traffic' | null = null;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.role === 'friend' && !friendsEnabled) continue;
      const dist = Math.hypot(v.x - px, v.z - pz);
      if (v.role === 'friend' && dist < 68) {
        v.following = true;
        v.followTimer = 15.0;
        v.hopVelY = Math.max(v.hopVelY, 5.2);
        if (v.beepCooldown <= 0) {
          v.beepCooldown = 1.4;
          reply = 'friend';
        }
      } else if (v.role === 'traffic' && dist < 34) {
        v.yieldTimer = 1.2;
        if (v.beepCooldown <= 0 && !reply) {
          v.beepCooldown = 2.0;
          reply = 'traffic';
        }
      }
    }
    return reply;
  };

  const handlePlayerBump = (
    v: NpcVehicle,
    pushNx: number,
    pushNz: number,
    impactSpeed: number
  ): void => {
    if (v.bumpCooldown > 0) return;
    v.bumpCooldown = 0.25;
    v.x += pushNx * Math.min(1.6, 0.5 + impactSpeed * 0.05);
    v.z += pushNz * Math.min(1.6, 0.5 + impactSpeed * 0.05);
    v.hopVelY = Math.max(v.hopVelY, v.role === 'friend' ? 4.4 : 2.6);
    v.yieldTimer = 1.4;
    if (v.role === 'friend') {
      v.following = true;
      v.followTimer = 14.0;
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerYaw: number,
    isStarlight: boolean,
    obstacles: ObstacleCircle[]
  ): void => {
    headlightMat.emissiveIntensity = isStarlight ? 2.4 : 0.6;
    taillightMat.emissiveIntensity = isStarlight ? 1.8 : 0.45;

    const bounds = getMapBounds(mapId);
    const pFx = -Math.sin(playerYaw);
    const pFz = -Math.cos(playerYaw);
    const pRx = Math.cos(playerYaw);
    const pRz = -Math.sin(playerYaw);

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.role === 'friend' && !friendsEnabled) continue;
      if (v.bumpCooldown > 0) v.bumpCooldown -= dt;
      if (v.yieldTimer > 0) v.yieldTimer -= dt;
      if (v.beepCooldown > 0) v.beepCooldown -= dt;

      const distToPlayer = Math.hypot(playerX - v.x, playerZ - v.z);

      // Roaming friends naturally join you when you drive close!
      if (v.role === 'friend') {
        if (!v.following && distToPlayer < 24 && Math.abs(playerY - v.y) < 12) {
          v.following = true;
          v.followTimer = 12.0;
          v.hopVelY = Math.max(v.hopVelY, 4.0);
        }
        if (v.following) {
          v.followTimer -= dt;
          if (v.followTimer <= 0 || distToPlayer > 140) {
            v.following = false;
          }
        }
      }

      // Compute steering target
      let targetX = v.x;
      let targetZ = v.z;
      let desiredSpeed = v.baseSpeed;

      if (v.role === 'friend' && v.following) {
        // Staggered friendly escort position behind/beside the player
        targetX = playerX - pFx * v.followOffsetZ + pRx * v.followOffsetX;
        targetZ = playerZ - pFz * v.followOffsetZ + pRz * v.followOffsetX;
        const distToSlot = Math.hypot(targetX - v.x, targetZ - v.z);
        desiredSpeed = distToSlot < 5 ? 0 : Math.min(34, 8 + distToSlot * 0.9);
      } else {
        const wp = sampleWaypointPos(v.route, v.routeIndex, v.routeDir, v.laneOffset);
        targetX = wp.x;
        targetZ = wp.z;
        const dWp = Math.hypot(targetX - v.x, targetZ - v.z);
        const reachDist = mapId === 'village' ? 8.5 : v.role === 'traffic' ? 14 : 18;
        if (dWp < reachDist) {
          v.routeIndex = (v.routeIndex + v.routeDir + v.route.length) % v.route.length;
        }

        // Traffic politely slows when player is right ahead in their path
        if (v.role === 'traffic' || (mapId === 'village' && !v.following)) {
          const vFx = -Math.sin(v.yaw);
          const vFz = -Math.cos(v.yaw);
          const dxP = playerX - v.x;
          const dzP = playerZ - v.z;
          const ahead = dxP * vFx + dzP * vFz;
          const side = Math.abs(dxP * vFz - dzP * vFx);
          if (ahead > 2 && ahead < 18 && side < 6.0) {
            desiredSpeed = 0;
          } else if (v.yieldTimer > 0) {
            desiredSpeed = v.baseSpeed * 0.35;
          }

          // Gentle same-lane car spacing on village roads so AI never clips into each other
          if (mapId === 'village' && desiredSpeed > 0) {
            for (let j = 0; j < vehicles.length; j++) {
              if (j === i) continue;
              const other = vehicles[j];
              if (other.role === 'friend' && !friendsEnabled) continue;
              const odx = other.x - v.x;
              const odz = other.z - v.z;
              const oAhead = odx * vFx + odz * vFz;
              const oSide = Math.abs(odx * vFz - odz * vFx);
              if (oAhead > 1.5 && oAhead < 13.5 && oSide < 3.4) {
                desiredSpeed = Math.min(desiredSpeed, oAhead < 7.5 ? 0 : other.speed * 0.75);
              }
            }
          }
        }
      }

      const tx = targetX - v.x;
      const tz = targetZ - v.z;
      const tDist = Math.hypot(tx, tz);
      if (tDist > 1.2) {
        const desiredYaw = Math.atan2(-tx, -tz);
        const angleErr = normalizeAngle(desiredYaw - v.yaw);
        const maxTurn =
          (v.role === 'friend' && v.following
            ? 3.2
            : mapId === 'village'
              ? 3.8
              : 2.35) * dt;
        v.yaw += Math.max(-maxTurn, Math.min(maxTurn, angleErr));
        // Slow down cleanly on tight corners
        desiredSpeed *= Math.max(0.42, 1 - Math.abs(angleErr) * 0.38);
      }

      v.speed = THREE.MathUtils.lerp(v.speed, desiredSpeed, Math.min(1, dt * 3.8));
      const fx = -Math.sin(v.yaw);
      const fz = -Math.cos(v.yaw);
      let nextX = v.x + fx * v.speed * dt;
      let nextZ = v.z + fz * v.speed * dt;

      // Gentle avoidance of solid obstacles & deep water for roaming friends
      if (v.role === 'friend') {
        for (let k = 0; k < obstacles.length; k++) {
          const o = obstacles[k];
          const dx = nextX - o.x;
          const dz = nextZ - o.z;
          const minD = v.radius + o.radius + 1.0;
          if (dx * dx + dz * dz < minD * minD && dx * dx + dz * dz > 0.0001) {
            const d = Math.sqrt(dx * dx + dz * dz);
            nextX = o.x + (dx / d) * minD;
            nextZ = o.z + (dz / d) * minD;
          }
        }
        // Keep roaming friends out of deep unbridged water
        const gh = groundHeightAt(nextX, nextZ, mapId);
        const sh = surfaceHeightAt(nextX, nextZ, mapId, v.y + 3.0);
        if (gh < WATER_LEVEL - 0.1 && sh < WATER_LEVEL + 0.25 && creekSignedDistance(nextX, nextZ, mapId) < 10) {
          v.speed *= 0.6;
          nextX = v.x;
          nextZ = v.z;
        }
      }

      // Clamp to map bounds
      if (bounds.shape === 'rect') {
        nextX = Math.max(-bounds.halfX + 18, Math.min(bounds.halfX - 18, nextX));
        nextZ = Math.max(-bounds.halfZ + 18, Math.min(bounds.halfZ - 18, nextZ));
      } else {
        const rd = Math.hypot(nextX, nextZ);
        if (rd > bounds.radius - 18) {
          nextX = (nextX / rd) * (bounds.radius - 18);
          nextZ = (nextZ / rd) * (bounds.radius - 18);
        }
      }

      v.x = nextX;
      v.z = nextZ;

      // Ground height + pitch/roll alignment (handles bridges seamlessly!)
      const maxSupp = v.y + 2.8;
      const gCenter = surfaceHeightAt(v.x, v.z, mapId, maxSupp);
      const rx = Math.cos(v.yaw);
      const rz = -Math.sin(v.yaw);
      const gFront = surfaceHeightAt(v.x + fx * 1.4, v.z + fz * 1.4, mapId, maxSupp);
      const gRear = surfaceHeightAt(v.x - fx * 1.4, v.z - fz * 1.4, mapId, maxSupp);
      const gLeft = surfaceHeightAt(v.x - rx * 1.0, v.z - rz * 1.0, mapId, maxSupp);
      const gRight = surfaceHeightAt(v.x + rx * 1.0, v.z + rz * 1.0, mapId, maxSupp);

      v.y = THREE.MathUtils.lerp(v.y, gCenter, Math.min(1, dt * 14));
      const targetPitch = Math.atan2(gFront - gRear, 2.8);
      const targetRoll = Math.atan2(gLeft - gRight, 2.0);
      v.pitch = THREE.MathUtils.lerp(v.pitch, Math.max(-0.4, Math.min(0.4, targetPitch)), Math.min(1, dt * 10));
      v.roll = THREE.MathUtils.lerp(v.roll, Math.max(-0.35, Math.min(0.35, targetRoll)), Math.min(1, dt * 10));

      // Playful hop animation when honked at or bumped
      if (v.hopOffset > 0 || v.hopVelY > 0) {
        v.hopVelY -= 20 * dt;
        v.hopOffset += v.hopVelY * dt;
        if (v.hopOffset <= 0) {
          v.hopOffset = 0;
          v.hopVelY = 0;
        }
      }

      v.root.position.set(v.x, v.y + v.hopOffset, v.z);
      v.root.rotation.order = 'YXZ';
      v.root.rotation.y = v.yaw;
      v.root.rotation.x = v.pitch;
      v.root.rotation.z = v.roll;

      // Wheel rotation
      const wheelSpin = (v.speed / Math.max(0.25, v.wheelRadius)) * dt;
      for (let w = 0; w < v.wheelMeshes.length; w++) {
        v.wheelMeshes[w].rotation.x -= wheelSpin;
      }

      // Friend beacon ring + lively antenna flag wave
      if (v.beaconRing) {
        v.beaconRing.visible = v.following;
        if (v.following) {
          const pulse = 0.94 + Math.sin(elapsed * 5.2 + v.phase) * 0.1;
          v.beaconRing.scale.setScalar(pulse);
        }
      }
      if (v.flagPivot) {
        v.flagPivot.rotation.y = Math.sin(elapsed * 6.5 + v.phase) * (0.28 + Math.min(0.35, v.speed * 0.015));
      }
    }
  };

  return {
    group,
    vehicles,
    setFriendsEnabled,
    reactToHorn,
    handlePlayerBump,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
