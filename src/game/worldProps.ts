import * as THREE from 'three';
import {
  GRAND_HALF_X,
  GRAND_HALF_Z,
  WATER_LEVEL,
  WORLD_RADIUS,
  creekSignedDistance,
  getMapBounds,
  getMapBridges,
  getMapRamps,
  grandRoadDistance,
  groundHeightAt,
  sampleBoostPadAt,
  surfaceHeightAt,
  trailFactorAt,
} from './terrain';
import type { ProceduralTextureSet } from './textures';
import type { MapId, ObstacleCircle } from './types';

export interface CollectibleStar {
  id: number;
  group: THREE.Group;
  beacon: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export type SmashableKind = 'crate' | 'hay' | 'cone';

export interface SmashableProp {
  id: number;
  kind: SmashableKind;
  group: THREE.Group;
  homeX: number;
  homeY: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVy: number;
  rotVz: number;
  radius: number;
  smashed: boolean;
  respawnTimer: number;
  popScale: number;
}

export type AnimalKind = 'deer' | 'fox' | 'duck';

export interface ForestAnimal {
  id: number;
  kind: AnimalKind;
  group: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  hopVelY: number;
  hopOffset: number;
  excitedTimer: number;
  fleeVx: number;
  fleeVz: number;
  soundCooldown: number;
}

export interface WorldPropsRig {
  group: THREE.Group;
  obstacles: ObstacleCircle[];
  stars: CollectibleStar[];
  smashables: SmashableProp[];
  animals: ForestAnimal[];
  smashProp: (prop: SmashableProp, impactVx: number, impactVz: number) => void;
  reactAnimalsToTruck: (tx: number, tz: number, isHonking: boolean) => AnimalKind | null;
  randomizeStars: () => void;
  getRandomSafeSpot: (minRadius?: number, maxRadius?: number) => { x: number; y: number; z: number; yaw: number };
  update: (elapsed: number, dt: number, isStarlight: boolean, helperMode: boolean) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isNearFeature(x: number, z: number, mapId: MapId): boolean {
  if (Math.hypot(x, z) < (mapId === 'grand' ? 60 : mapId === 'city' ? 42 : 30)) return true;
  if (mapId === 'grand') {
    if (Math.hypot(x + 560, z + 410) < 34) return true; // Lookout Cabin (Wood NW)
    if (Math.hypot(x - 560, z + 400) < 38) return true; // Sunstone Arch (Desert NE)
    if (Math.hypot(x + 560, z - 360) < 40) return true; // Skyline Spire (City SW)
    if (Math.hypot(x - 560, z - 380) < 42) return true; // Aurora Citadel (Ice SE)
  } else if (mapId === 'ice') {
    if (Math.hypot(x - 185, z - 265) < 42) return true; // Aurora Citadel
    if (Math.hypot(x + 185, z + 165) < 30) return true; // Frost Lodge
  } else if (mapId === 'city') {
    if (Math.hypot(x, z + 180) < 34) return true; // Skyline Spire landmark
  } else if (mapId === 'canyon') {
    if (Math.hypot(x + 145, z + 145) < 24) return true; // Mesa Outpost
    if (Math.hypot(x - 205, z - 140) < 26) return true; // Sunstone Arch
  } else {
    if (Math.hypot(x + 150, z + 150) < 20) return true;
  }
  if (trailFactorAt(x, z, mapId) > 0.25) return true;
  for (const r of getMapRamps(mapId)) {
    if (Math.hypot(x - r.x, z - r.z) < 16) return true;
  }
  for (const b of getMapBridges(mapId)) {
    if (Math.hypot(x - b.x, z - b.z) < 22) return true;
  }
  return false;
}

export function createWorldProps(
  textures: ProceduralTextureSet,
  mapId: MapId = 'timberland'
): WorldPropsRig {
  const isCanyon = mapId === 'canyon';
  const isCity = mapId === 'city';
  const isIce = mapId === 'ice';
  const isGrand = mapId === 'grand';
  const group = new THREE.Group();
  const obstacles: ObstacleCircle[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  let windmillBladePivot: THREE.Group | null = null;
  let cityBuildingMat: THREE.MeshStandardMaterial | null = null;
  let cityLampHeadMat: THREE.MeshStandardMaterial | null = null;
  let auroraRingMat: THREE.MeshStandardMaterial | null = null;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const rand = mulberry32(isGrand ? 20261219 : isCity ? 20260909 : isCanyon ? 20260704 : 20261114);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  if (isGrand) {
    // =========================================================================
    // GRAND FRONTIER (1920m × 1440m rectangular, 4 distinct biomes!)
    // NW (x<0, z<0): Timberland Woods
    // NE (x>=0, z<0): Red Rock Desert
    // SW (x<0, z>=0): Metro City
    // SE (x>=0, z>=0): Frost Glacier (Ice)
    // =========================================================================

    // --- Shared materials/geometries across biomes ---
    const isGrandBlocked = (px: number, pz: number, minPad = 0): boolean => {
      if (Math.abs(px) > GRAND_HALF_X - 42 || Math.abs(pz) > GRAND_HALF_Z - 42) return true;
      if (isNearFeature(px, pz, 'grand')) return true;
      if (grandRoadDistance(px, pz) < 20 + minPad) return true;
      if (creekSignedDistance(px, pz, 'grand') < 22 + minPad) return true;
      const gh = groundHeightAt(px, pz, 'grand');
      if (gh < WATER_LEVEL + 0.5 || gh > 38) return true;
      return false;
    };

    // -------------------------------------------------------------------------
    // A. WOOD (NW): Multi-tier Pines, Birches, Mossy Boulders, Lookout Cabin
    // -------------------------------------------------------------------------
    const WOOD_PINES = 560;
    const pTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 3.6, 7));
    pTrunkGeo.translate(0, 1.8, 0);
    const pTier1Geo = trackGeo(new THREE.ConeGeometry(2.8, 5.2, 7));
    pTier1Geo.translate(0, 4.9, 0);
    const pTier2Geo = trackGeo(new THREE.ConeGeometry(2.1, 4.4, 7));
    pTier2Geo.translate(0, 7.8, 0);
    const pTier3Geo = trackGeo(new THREE.ConeGeometry(1.35, 3.6, 7));
    pTier3Geo.translate(0, 10.4, 0);

    const pineTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.barkMap, color: 0x5c3e2a, roughness: 0.94 })
    );
    const pineLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 })
    );

    const wPineTrunks = new THREE.InstancedMesh(pTrunkGeo, pineTrunkMat, WOOD_PINES);
    const wPineT1 = new THREE.InstancedMesh(pTier1Geo, pineLeafMat, WOOD_PINES);
    const wPineT2 = new THREE.InstancedMesh(pTier2Geo, pineLeafMat, WOOD_PINES);
    const wPineT3 = new THREE.InstancedMesh(pTier3Geo, pineLeafMat, WOOD_PINES);
    wPineTrunks.castShadow = true;
    wPineT1.castShadow = true;
    wPineT2.castShadow = true;

    let placedWPines = 0;
    const pineShades = [0x2d6a3e, 0x357a46, 0x245932, 0x3f8a4e];
    for (let attempt = 0; attempt < 3200 && placedWPines < WOOD_PINES; attempt++) {
      const px = -40 - rand() * (GRAND_HALF_X - 95);
      const pz = -40 - rand() * (GRAND_HALF_Z - 95);
      if (isGrandBlocked(px, pz, 1.5)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 6.5)) continue;
      const py = groundHeightAt(px, pz, 'grand');
      const sc = 0.82 + rand() * 0.72;
      dummy.position.set(px, py - 0.15, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      wPineTrunks.setMatrixAt(placedWPines, dummy.matrix);
      wPineT1.setMatrixAt(placedWPines, dummy.matrix);
      wPineT2.setMatrixAt(placedWPines, dummy.matrix);
      wPineT3.setMatrixAt(placedWPines, dummy.matrix);
      colorTmp.setHex(pineShades[placedWPines % pineShades.length]);
      wPineT1.setColorAt(placedWPines, colorTmp);
      wPineT2.setColorAt(placedWPines, colorTmp);
      wPineT3.setColorAt(placedWPines, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 0.85 * sc, topY: py + 11 * sc });
      placedWPines++;
    }
    [wPineTrunks, wPineT1, wPineT2, wPineT3].forEach((m) => {
      m.count = placedWPines;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // Birch trees near Wood pond & roads
    const BIRCH_COUNT = 120;
    const bTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 4.4, 6));
    bTrunkGeo.translate(0, 2.2, 0);
    const bCrownGeo = trackGeo(new THREE.IcosahedronGeometry(1.9, 1));
    bCrownGeo.translate(0, 5.2, 0);
    const bTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.85 }));
    const bCrownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }));
    const birchTrunks = new THREE.InstancedMesh(bTrunkGeo, bTrunkMat, BIRCH_COUNT);
    const birchCrowns = new THREE.InstancedMesh(bCrownGeo, bCrownMat, BIRCH_COUNT);
    birchCrowns.castShadow = true;
    let placedBirch = 0;
    const birchShades = [0xcad65c, 0xdcb842, 0x8cc654];
    for (let attempt = 0; attempt < 900 && placedBirch < BIRCH_COUNT; attempt++) {
      const px = -45 - rand() * (GRAND_HALF_X - 110);
      const pz = -45 - rand() * (GRAND_HALF_Z - 110);
      if (isGrandBlocked(px, pz, 0)) continue;
      const py = groundHeightAt(px, pz, 'grand');
      const sc = 0.85 + rand() * 0.55;
      dummy.position.set(px, py - 0.1, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      birchTrunks.setMatrixAt(placedBirch, dummy.matrix);
      birchCrowns.setMatrixAt(placedBirch, dummy.matrix);
      colorTmp.setHex(birchShades[placedBirch % birchShades.length]);
      birchCrowns.setColorAt(placedBirch, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 0.65 * sc, topY: py + 7.2 * sc });
      placedBirch++;
    }
    [birchTrunks, birchCrowns].forEach((m) => {
      m.count = placedBirch;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // Lookout Cabin Landmark at (-560, -410)
    const cabinX = -560;
    const cabinZ = -410;
    const cabinY = groundHeightAt(cabinX, cabinZ, 'grand');
    const cabinGroup = new THREE.Group();
    cabinGroup.position.set(cabinX, cabinY - 0.2, cabinZ);
    cabinGroup.rotation.y = 0.65;
    const cabinBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(9.6, 5.4, 7.6)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.woodPlankMap, color: 0xa06438, roughness: 0.85 }))
    );
    cabinBody.position.y = 2.7;
    cabinBody.castShadow = true;
    cabinBody.receiveShadow = true;
    cabinGroup.add(cabinBody);
    const cabinRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(7.8, 3.8, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.8 }))
    );
    cabinRoof.position.y = 7.1;
    cabinRoof.rotation.y = Math.PI / 4;
    cabinRoof.castShadow = true;
    cabinGroup.add(cabinRoof);
    const cabinWinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff0b3, emissive: 0xf59e0b, emissiveIntensity: 0.95 })
    );
    const cWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.5, 0.2)), cabinWinMat);
    cWin.position.set(0, 3.1, 3.85);
    cabinGroup.add(cWin);
    const tower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.1, 1.4, 14, 6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.9 }))
    );
    tower.position.set(7.5, 7, -4.5);
    tower.castShadow = true;
    cabinGroup.add(tower);
    obstacles.push({ x: cabinX, z: cabinZ, radius: 6.2, topY: cabinY + 9 });
    group.add(cabinGroup);

    // -------------------------------------------------------------------------
    // B. DESERT (NE): Saguaro Cacti, Oasis Date Palms, Sandstone Sunstone Arch
    // -------------------------------------------------------------------------
    const CACTI_COUNT = 280;
    const cTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 5.4, 7));
    cTrunkGeo.translate(0, 2.7, 0);
    const cArmGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 2.2, 6));
    cArmGeo.translate(0, 1.1, 0);
    const cactusMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }));
    const gCactiT = new THREE.InstancedMesh(cTrunkGeo, cactusMat, CACTI_COUNT);
    const gCactiA1 = new THREE.InstancedMesh(cArmGeo, cactusMat, CACTI_COUNT);
    const gCactiA2 = new THREE.InstancedMesh(cArmGeo, cactusMat, CACTI_COUNT);
    gCactiT.castShadow = true;
    let placedCacti = 0;
    const cShades = [0x4c7c44, 0x3e6b3a, 0x5c8b49];
    for (let attempt = 0; attempt < 2200 && placedCacti < CACTI_COUNT; attempt++) {
      const px = 45 + rand() * (GRAND_HALF_X - 95);
      const pz = -45 - rand() * (GRAND_HALF_Z - 95);
      if (isGrandBlocked(px, pz, 1)) continue;
      if (Math.hypot(px - 360, pz + 210) < 42) continue; // Oasis palm zone
      const py = groundHeightAt(px, pz, 'grand');
      const sc = 0.78 + rand() * 0.75;
      const yaw = rand() * Math.PI * 2;
      dummy.position.set(px, py - 0.1, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      gCactiT.setMatrixAt(placedCacti, dummy.matrix);
      colorTmp.setHex(cShades[placedCacti % cShades.length]);
      gCactiT.setColorAt(placedCacti, colorTmp);

      dummy.position.set(px + Math.cos(yaw) * 0.85 * sc, py + 2.3 * sc, pz - Math.sin(yaw) * 0.85 * sc);
      dummy.rotation.set(0, yaw, -0.35);
      dummy.scale.setScalar(sc * 0.9);
      dummy.updateMatrix();
      gCactiA1.setMatrixAt(placedCacti, dummy.matrix);
      gCactiA1.setColorAt(placedCacti, colorTmp);

      dummy.position.set(px - Math.cos(yaw) * 0.82 * sc, py + 2.8 * sc, pz + Math.sin(yaw) * 0.82 * sc);
      dummy.rotation.set(0, yaw, 0.35);
      dummy.scale.setScalar(sc * 0.75);
      dummy.updateMatrix();
      gCactiA2.setMatrixAt(placedCacti, dummy.matrix);
      gCactiA2.setColorAt(placedCacti, colorTmp);

      obstacles.push({ x: px, z: pz, radius: 0.8 * sc, topY: py + 5.6 * sc });
      placedCacti++;
    }
    [gCactiT, gCactiA1, gCactiA2].forEach((m) => {
      m.count = placedCacti;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // Oasis Date Palms around (360, -210)
    const PALM_COUNT = 54;
    const palmTGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 6.2, 6));
    palmTGeo.translate(0, 3.1, 0);
    const palmCGeo = trackGeo(new THREE.ConeGeometry(2.8, 2.2, 7));
    palmCGeo.translate(0, 6.3, 0);
    const palmTrunks = new THREE.InstancedMesh(
      palmTGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0x8f6640, roughness: 0.9 })),
      PALM_COUNT
    );
    const palmCrowns = new THREE.InstancedMesh(
      palmCGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0x4b8e3e, roughness: 0.78 })),
      PALM_COUNT
    );
    let placedPalms = 0;
    for (let attempt = 0; attempt < 500 && placedPalms < PALM_COUNT; attempt++) {
      const ang = rand() * Math.PI * 2;
      const rad = 28 + rand() * 34;
      const px = 360 + Math.cos(ang) * rad;
      const pz = -210 + Math.sin(ang) * rad;
      const py = groundHeightAt(px, pz, 'grand');
      if (py < WATER_LEVEL + 0.3) continue;
      if (grandRoadDistance(px, pz) < 18) continue;
      const sc = 0.82 + rand() * 0.55;
      dummy.position.set(px, py - 0.15, pz);
      dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      palmTrunks.setMatrixAt(placedPalms, dummy.matrix);
      palmCrowns.setMatrixAt(placedPalms, dummy.matrix);
      obstacles.push({ x: px, z: pz, radius: 0.72 * sc, topY: py + 7.5 * sc });
      placedPalms++;
    }
    [palmTrunks, palmCrowns].forEach((m) => {
      m.count = placedPalms;
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // Giant Sunstone Arch Landmark at (560, -400) — drive right through!
    const archX = 560;
    const archZ = -400;
    const archY = groundHeightAt(archX, archZ, 'grand');
    const archMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc2633e, roughness: 0.92, metalness: 0.04 })
    );
    const archGroup = new THREE.Group();
    archGroup.position.set(archX, archY - 1, archZ);
    archGroup.rotation.y = 0.42;
    const archGeo = trackGeo(new THREE.TorusGeometry(20, 4.6, 10, 26, Math.PI));
    const archMesh = new THREE.Mesh(archGeo, archMat);
    archMesh.position.y = 6;
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    archGroup.add(archMesh);
    [-20, 20].forEach((ox) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(4.8, 6.2, 10, 8)), archMat);
      leg.position.set(ox, 4, 0);
      leg.castShadow = true;
      archGroup.add(leg);
      const wx = archX + Math.cos(0.42) * ox;
      const wz = archZ - Math.sin(0.42) * ox;
      obstacles.push({ x: wx, z: wz, radius: 5.5, topY: archY + 12 });
    });
    group.add(archGroup);

    // -------------------------------------------------------------------------
    // C. CITY (SW): Skyscrapers with glowing windows, Streetlamps, Skyline Spire
    // -------------------------------------------------------------------------
    const MAX_G_BLDGS = 120;
    const bldgGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    bldgGeo.translate(0, 0.5, 0);
    const roofGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.9, 1.06));
    roofGeo.translate(0, 0.45, 0);
    const spireGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.42, 1, 6));
    spireGeo.translate(0, 0.5, 0);

    cityBuildingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.cityWindowMap,
        emissive: 0xffebb8,
        emissiveMap: textures.cityWindowEmissiveMap,
        emissiveIntensity: 0.14,
        roughness: 0.42,
        metalness: 0.28,
      })
    );
    const roofCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 }));
    const spireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.78 }));

    const bldgMesh = new THREE.InstancedMesh(bldgGeo, cityBuildingMat, MAX_G_BLDGS);
    const roofMesh = new THREE.InstancedMesh(roofGeo, roofCapMat, MAX_G_BLDGS);
    const spireMesh = new THREE.InstancedMesh(spireGeo, spireMat, 48);
    bldgMesh.castShadow = true;
    bldgMesh.receiveShadow = true;
    roofMesh.castShadow = true;

    const cityPalette = [0x9fb8d4, 0xb6c4d4, 0xd9c7ad, 0x7c8ea3, 0xc99c86, 0x7ca2a6, 0x6b7c93];
    let placedBldgs = 0;
    let placedSpires = 0;

    // SW City block centers (between avenues spaced every 140m)
    for (let bx = -770; bx <= -70; bx += 140) {
      for (let bz = 70; bz <= 630; bz += 140) {
        if (Math.hypot(bx + 560, bz - 360) < 90) continue; // Keep Skyline Spire block clear
        if (creekSignedDistance(bx, bz, 'grand') < 54) continue; // Keep Grand Canal banks open
        const subOffsets: [number, number][] = [
          [-26, -24],
          [26, 22],
        ];
        if (rand() > 0.35) subOffsets.push([-24, 24]);

        for (let s = 0; s < subOffsets.length; s++) {
          if (placedBldgs >= MAX_G_BLDGS) break;
          const cx = bx + subOffsets[s][0];
          const cz = bz + subOffsets[s][1];
          if (creekSignedDistance(cx, cz, 'grand') < 38) continue;
          if (grandRoadDistance(cx, cz) < 28) continue;
          if (isNearFeature(cx, cz, 'grand')) continue;
          const cy = groundHeightAt(cx, cz, 'grand');
          if (cy < WATER_LEVEL + 0.6) continue;

          const bw = 20 + rand() * 14;
          const bd = 20 + rand() * 14;
          const distToSpire = Math.hypot(cx + 560, cz - 360);
          const bh = distToSpire < 260 ? 32 + rand() * 44 : 18 + rand() * 32;

          dummy.position.set(cx, cy - 0.3, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(bw, bh, bd);
          dummy.updateMatrix();
          bldgMesh.setMatrixAt(placedBldgs, dummy.matrix);
          colorTmp.setHex(cityPalette[placedBldgs % cityPalette.length]);
          bldgMesh.setColorAt(placedBldgs, colorTmp);

          dummy.position.set(cx, cy + bh - 0.35, cz);
          dummy.scale.set(bw, 1.3, bd);
          dummy.updateMatrix();
          roofMesh.setMatrixAt(placedBldgs, dummy.matrix);

          if (bh > 42 && placedSpires < 48) {
            const sh = 10 + rand() * 16;
            dummy.position.set(cx, cy + bh + 0.8, cz);
            dummy.scale.set(2.2, sh, 2.2);
            dummy.updateMatrix();
            spireMesh.setMatrixAt(placedSpires, dummy.matrix);
            placedSpires++;
          }

          obstacles.push({
            x: cx,
            z: cz,
            radius: Math.max(bw, bd) * 0.52,
            topY: cy + bh + 1,
          });
          placedBldgs++;
        }
      }
    }
    bldgMesh.count = placedBldgs;
    roofMesh.count = placedBldgs;
    spireMesh.count = placedSpires;
    bldgMesh.instanceMatrix.needsUpdate = true;
    roofMesh.instanceMatrix.needsUpdate = true;
    spireMesh.instanceMatrix.needsUpdate = true;
    if (bldgMesh.instanceColor) bldgMesh.instanceColor.needsUpdate = true;
    bldgMesh.computeBoundingSphere();
    roofMesh.computeBoundingSphere();
    spireMesh.computeBoundingSphere();
    group.add(bldgMesh, roofMesh, spireMesh);

    // Skyline Spire Landmark at (-560, 360)
    const spireX = -560;
    const spireZ = 360;
    const spireBaseY = groundHeightAt(spireX, spireZ, 'grand');
    const spireGroup = new THREE.Group();
    spireGroup.position.set(spireX, spireBaseY - 0.4, spireZ);
    const podium = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(12, 16, 12, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.45 }))
    );
    podium.position.y = 6;
    podium.castShadow = true;
    spireGroup.add(podium);
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(5.6, 10.5, 52, 16)),
      cityBuildingMat
    );
    shaft.position.y = 34;
    shaft.castShadow = true;
    spireGroup.add(shaft);
    const beaconRingMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.15 })
    );
    const deckRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(9.2, 1.2, 10, 24)), beaconRingMat);
    deckRing.rotation.x = Math.PI / 2;
    deckRing.position.y = 61;
    spireGroup.add(deckRing);
    const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 1.0, 28, 8)), spireMat);
    needle.position.y = 76;
    spireGroup.add(needle);
    windmillBladePivot = new THREE.Group();
    windmillBladePivot.position.set(0, 66, 0);
    const dishBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 0.7, 1.0)), beaconRingMat);
    dishBar.rotation.x = Math.PI / 2;
    windmillBladePivot.add(dishBar);
    spireGroup.add(windmillBladePivot);
    obstacles.push({ x: spireX, z: spireZ, radius: 13.5, topY: spireBaseY + 90 });
    group.add(spireGroup);

    // Boulevard Streetlamps along central highways & SW City avenues
    const MAX_G_LAMPS = 220;
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 7.6, 6));
    poleGeo.translate(0, 3.8, 0);
    const lampHeadGeo = trackGeo(new THREE.SphereGeometry(0.48, 8, 6));
    lampHeadGeo.translate(0, 7.7, 0);
    const lampPoleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.65 })
    );
    cityLampHeadMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd166, emissiveIntensity: 0.6, roughness: 0.2 })
    );
    const lampPoles = new THREE.InstancedMesh(poleGeo, lampPoleMat, MAX_G_LAMPS);
    const lampHeads = new THREE.InstancedMesh(lampHeadGeo, cityLampHeadMat, MAX_G_LAMPS);
    let placedLamps = 0;
    const tryGLamp = (lx: number, lz: number) => {
      if (placedLamps >= MAX_G_LAMPS) return;
      if (Math.abs(lx) > GRAND_HALF_X - 40 || Math.abs(lz) > GRAND_HALF_Z - 40) return;
      if (Math.hypot(lx, lz) < 58) return;
      if (creekSignedDistance(lx, lz, 'grand') < 24) return;
      for (const rmp of getMapRamps('grand')) {
        if (Math.hypot(lx - rmp.x, lz - rmp.z) < 14) return;
      }
      const ly = groundHeightAt(lx, lz, 'grand');
      if (ly < WATER_LEVEL + 0.5) return;
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lampPoles.setMatrixAt(placedLamps, dummy.matrix);
      lampHeads.setMatrixAt(placedLamps, dummy.matrix);
      placedLamps++;
    };
    for (let d = -840; d <= 840; d += 120) {
      tryGLamp(d, 16);
      tryGLamp(d, -16);
    }
    for (let d = -600; d <= 600; d += 120) {
      tryGLamp(16, d);
      tryGLamp(-16, d);
    }
    for (let av = -700; av <= -140; av += 140) {
      for (let d = 70; d <= 630; d += 140) {
        tryGLamp(av + 16, d);
        tryGLamp(av - 16, d);
      }
    }
    lampPoles.count = placedLamps;
    lampHeads.count = placedLamps;
    lampPoles.instanceMatrix.needsUpdate = true;
    lampHeads.instanceMatrix.needsUpdate = true;
    lampPoles.computeBoundingSphere();
    lampHeads.computeBoundingSphere();
    group.add(lampPoles, lampHeads);

    // -------------------------------------------------------------------------
    // D. ICE (SE): Crystal Ice Spires, Frost-Tipped Pines, Aurora Citadel
    // -------------------------------------------------------------------------
    const SPIRE_COUNT = 220;
    const iceSpireGeo = trackGeo(new THREE.ConeGeometry(2.2, 11.5, 6));
    iceSpireGeo.translate(0, 5.2, 0);
    const iceSpireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.16,
        metalness: 0.18,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.08,
      })
    );
    const iceSpires = new THREE.InstancedMesh(iceSpireGeo, iceSpireMat, SPIRE_COUNT);
    iceSpires.castShadow = true;
    iceSpires.receiveShadow = true;
    let placedIceSpires = 0;
    const iceShades = [0xbfefff, 0x8ed8f8, 0xdaf6ff, 0x6ec3e8];
    for (let attempt = 0; attempt < 1800 && placedIceSpires < SPIRE_COUNT; attempt++) {
      const px = 45 + rand() * (GRAND_HALF_X - 95);
      const pz = 45 + rand() * (GRAND_HALF_Z - 95);
      if (isGrandBlocked(px, pz, 1.5)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 7)) continue;
      const py = groundHeightAt(px, pz, 'grand');
      const scW = 0.75 + rand() * 1.45;
      const scH = 0.65 + rand() * 1.85;
      dummy.position.set(px, py - 0.5, pz);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      dummy.scale.set(scW, scH, scW);
      dummy.updateMatrix();
      iceSpires.setMatrixAt(placedIceSpires, dummy.matrix);
      colorTmp.setHex(iceShades[placedIceSpires % iceShades.length]);
      iceSpires.setColorAt(placedIceSpires, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 2.05 * scW, topY: py + 10.5 * scH });
      placedIceSpires++;
    }
    iceSpires.count = placedIceSpires;
    iceSpires.instanceMatrix.needsUpdate = true;
    if (iceSpires.instanceColor) iceSpires.instanceColor.needsUpdate = true;
    iceSpires.computeBoundingSphere();
    group.add(iceSpires);

    // Snow-frosted evergreen pines in Ice SE
    const FROST_PINES = 220;
    const frostLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
    const fTrunk = new THREE.InstancedMesh(pTrunkGeo, pineTrunkMat, FROST_PINES);
    const fT1 = new THREE.InstancedMesh(pTier1Geo, frostLeafMat, FROST_PINES);
    const fT2 = new THREE.InstancedMesh(pTier2Geo, frostLeafMat, FROST_PINES);
    const fT3 = new THREE.InstancedMesh(pTier3Geo, frostLeafMat, FROST_PINES);
    fT1.castShadow = true;
    let placedFP = 0;
    for (let attempt = 0; attempt < 1600 && placedFP < FROST_PINES; attempt++) {
      const px = 45 + rand() * (GRAND_HALF_X - 95);
      const pz = 45 + rand() * (GRAND_HALF_Z - 95);
      if (isGrandBlocked(px, pz, 1)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 6)) continue;
      const py = groundHeightAt(px, pz, 'grand');
      const sc = 0.75 + rand() * 0.65;
      dummy.position.set(px, py - 0.15, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      fTrunk.setMatrixAt(placedFP, dummy.matrix);
      fT1.setMatrixAt(placedFP, dummy.matrix);
      fT2.setMatrixAt(placedFP, dummy.matrix);
      fT3.setMatrixAt(placedFP, dummy.matrix);
      colorTmp.setHex(0x4b7780);
      fT1.setColorAt(placedFP, colorTmp);
      colorTmp.setHex(0x9fcad6);
      fT2.setColorAt(placedFP, colorTmp);
      colorTmp.setHex(0xeef8ff);
      fT3.setColorAt(placedFP, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 0.88 * sc, topY: py + 11 * sc });
      placedFP++;
    }
    [fTrunk, fT1, fT2, fT3].forEach((m) => {
      m.count = placedFP;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // Shared boulders across Wood (mossy gray), Desert (sandstone), and Ice (frost blue)
    const BOULDER_COUNT = 340;
    const gBoulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.75, 0));
    const gBoulderMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
    const gBoulders = new THREE.InstancedMesh(gBoulderGeo, gBoulderMat, BOULDER_COUNT);
    gBoulders.castShadow = true;
    gBoulders.receiveShadow = true;
    let placedBldrs = 0;
    for (let attempt = 0; attempt < 2200 && placedBldrs < BOULDER_COUNT; attempt++) {
      const px = (rand() * 2 - 1) * (GRAND_HALF_X - 65);
      const pz = (rand() * 2 - 1) * (GRAND_HALF_Z - 65);
      // Skip dense City SW core
      if (px < -10 && pz > 10) continue;
      if (isGrandBlocked(px, pz, 0.5)) continue;
      const py = groundHeightAt(px, pz, 'grand');
      const sc = 0.75 + rand() * 1.45;
      dummy.position.set(px, py + 0.1 * sc, pz);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.set(sc * (0.9 + rand() * 0.4), sc * 0.72, sc * (0.9 + rand() * 0.4));
      dummy.updateMatrix();
      gBoulders.setMatrixAt(placedBldrs, dummy.matrix);
      if (px >= 0 && pz < 0) colorTmp.setHex(0xb86d48);
      else if (px >= 0 && pz >= 0) colorTmp.setHex(0x9ac3d9);
      else colorTmp.setHex(0x7c8582);
      gBoulders.setColorAt(placedBldrs, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 1.55 * sc, topY: py + 1.85 * sc });
      placedBldrs++;
    }
    gBoulders.count = placedBldrs;
    gBoulders.instanceMatrix.needsUpdate = true;
    if (gBoulders.instanceColor) gBoulders.instanceColor.needsUpdate = true;
    gBoulders.computeBoundingSphere();
    group.add(gBoulders);

    // Aurora Citadel Landmark at (560, 380)
    const citX = 560;
    const citZ = 380;
    const citY = groundHeightAt(citX, citZ, 'grand');
    const citGroup = new THREE.Group();
    citGroup.position.set(citX, citY - 0.5, citZ);
    const citIceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdff6ff,
        roughness: 0.14,
        metalness: 0.25,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.16,
      })
    );
    const baseKeep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(12, 16, 16, 8)), citIceMat);
    baseKeep.position.y = 8;
    baseKeep.castShadow = true;
    citGroup.add(baseKeep);
    const mainSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(9.5, 42, 6)), citIceMat);
    mainSpire.position.y = 34;
    mainSpire.castShadow = true;
    citGroup.add(mainSpire);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const turret = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2, 22, 6)), citIceMat);
      turret.position.set(Math.cos(ang) * 11, 14, Math.sin(ang) * 11);
      turret.castShadow = true;
      citGroup.add(turret);
    }
    auroraRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.3,
        roughness: 0.15,
      })
    );
    const auroraRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(14.5, 1.15, 10, 32)), auroraRingMat);
    auroraRing.rotation.x = Math.PI / 2;
    auroraRing.position.y = 26;
    citGroup.add(auroraRing);
    obstacles.push({ x: citX, z: citZ, radius: 15.2, topY: citY + 55 });
    group.add(citGroup);
  } else if (isIce) {
    // =========================================================================
    // Standalone Frostbite Glacier Map (every prop has solid collision!)
    // =========================================================================
    const iceBlocked = (px: number, pz: number, pad = 0): boolean => {
      if (Math.hypot(px, pz) > WORLD_RADIUS - 38) return true;
      if (isNearFeature(px, pz, 'ice')) return true;
      if (creekSignedDistance(px, pz, 'ice') < 20 + pad) return true;
      if (groundHeightAt(px, pz, 'ice') < WATER_LEVEL + 0.45) return true;
      return false;
    };

    // 1. Crystal Ice Spires (280 spires, all collidable)
    const SPIRE_COUNT = 280;
    const iceSpireGeo = trackGeo(new THREE.ConeGeometry(2.2, 12.0, 6));
    iceSpireGeo.translate(0, 5.4, 0);
    const iceSpireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.14,
        metalness: 0.2,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.1,
      })
    );
    const iceSpires = new THREE.InstancedMesh(iceSpireGeo, iceSpireMat, SPIRE_COUNT);
    iceSpires.castShadow = true;
    iceSpires.receiveShadow = true;
    const iceShades = [0xc2f0ff, 0x8cd6f8, 0xe2f7ff, 0x67bde8];
    let placedSpires = 0;
    for (let attempt = 0; attempt < 2600 && placedSpires < SPIRE_COUNT; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 42 + Math.sqrt(rand()) * (WORLD_RADIUS - 85);
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (iceBlocked(px, pz, 1.5)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 7.5)) continue;
      const py = groundHeightAt(px, pz, 'ice');
      const scW = 0.72 + rand() * 1.45;
      const scH = 0.65 + rand() * 1.9;
      dummy.position.set(px, py - 0.5, pz);
      dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
      dummy.scale.set(scW, scH, scW);
      dummy.updateMatrix();
      iceSpires.setMatrixAt(placedSpires, dummy.matrix);
      colorTmp.setHex(iceShades[placedSpires % iceShades.length]);
      iceSpires.setColorAt(placedSpires, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 2.05 * scW, topY: py + 10.8 * scH });
      placedSpires++;
    }
    iceSpires.count = placedSpires;
    iceSpires.instanceMatrix.needsUpdate = true;
    if (iceSpires.instanceColor) iceSpires.instanceColor.needsUpdate = true;
    iceSpires.computeBoundingSphere();
    group.add(iceSpires);

    // 2. Snow-Frosted Pines (320 trees, all collidable)
    const FROST_PINES = 320;
    const pTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 3.6, 6));
    pTrunkGeo.translate(0, 1.8, 0);
    const pTier1Geo = trackGeo(new THREE.ConeGeometry(2.6, 4.4, 7));
    pTier1Geo.translate(0, 4.4, 0);
    const pTier2Geo = trackGeo(new THREE.ConeGeometry(2.05, 3.8, 7));
    pTier2Geo.translate(0, 6.7, 0);
    const pTier3Geo = trackGeo(new THREE.ConeGeometry(1.4, 3.1, 7));
    pTier3Geo.translate(0, 8.8, 0);

    const pineTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c3526, roughness: 0.92 }));
    const frostLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }));
    const fTrunk = new THREE.InstancedMesh(pTrunkGeo, pineTrunkMat, FROST_PINES);
    const fT1 = new THREE.InstancedMesh(pTier1Geo, frostLeafMat, FROST_PINES);
    const fT2 = new THREE.InstancedMesh(pTier2Geo, frostLeafMat, FROST_PINES);
    const fT3 = new THREE.InstancedMesh(pTier3Geo, frostLeafMat, FROST_PINES);
    fT1.castShadow = true;
    let placedFP = 0;
    for (let attempt = 0; attempt < 2800 && placedFP < FROST_PINES; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 36 + Math.sqrt(rand()) * (WORLD_RADIUS - 78);
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (iceBlocked(px, pz, 1)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 6.2)) continue;
      const py = groundHeightAt(px, pz, 'ice');
      const sc = 0.78 + rand() * 0.7;
      dummy.position.set(px, py - 0.15, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      fTrunk.setMatrixAt(placedFP, dummy.matrix);
      fT1.setMatrixAt(placedFP, dummy.matrix);
      fT2.setMatrixAt(placedFP, dummy.matrix);
      fT3.setMatrixAt(placedFP, dummy.matrix);
      colorTmp.setHex(0x416d78);
      fT1.setColorAt(placedFP, colorTmp);
      colorTmp.setHex(0x9bc7d6);
      fT2.setColorAt(placedFP, colorTmp);
      colorTmp.setHex(0xeef8ff);
      fT3.setColorAt(placedFP, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 0.9 * sc, topY: py + 11 * sc });
      placedFP++;
    }
    [fTrunk, fT1, fT2, fT3].forEach((m) => {
      m.count = placedFP;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // 3. Glacial Blue Boulders (200 boulders, all collidable)
    const BOULDER_COUNT = 200;
    const bGeo = trackGeo(new THREE.DodecahedronGeometry(1.75, 0));
    const bMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
    const bMesh = new THREE.InstancedMesh(bGeo, bMat, BOULDER_COUNT);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    let placedB = 0;
    for (let attempt = 0; attempt < 1800 && placedB < BOULDER_COUNT; attempt++) {
      const ang = rand() * Math.PI * 2;
      const dist = 34 + Math.sqrt(rand()) * (WORLD_RADIUS - 72);
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      if (iceBlocked(px, pz, 0.5)) continue;
      if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 4.5)) continue;
      const py = groundHeightAt(px, pz, 'ice');
      const sc = 0.78 + rand() * 1.35;
      dummy.position.set(px, py + 0.08 * sc, pz);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.set(sc * (0.9 + rand() * 0.35), sc * 0.74, sc * (0.9 + rand() * 0.35));
      dummy.updateMatrix();
      bMesh.setMatrixAt(placedB, dummy.matrix);
      colorTmp.setHex(placedB % 2 === 0 ? 0x9ac3d9 : 0xc7e4f2);
      bMesh.setColorAt(placedB, colorTmp);
      obstacles.push({ x: px, z: pz, radius: 1.55 * sc, topY: py + 1.85 * sc });
      placedB++;
    }
    bMesh.count = placedB;
    bMesh.instanceMatrix.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    bMesh.computeBoundingSphere();
    group.add(bMesh);

    // 4. Aurora Citadel Landmark at (185, 265)
    const citX = 185;
    const citZ = 265;
    const citY = groundHeightAt(citX, citZ, 'ice');
    const citGroup = new THREE.Group();
    citGroup.position.set(citX, citY - 0.5, citZ);
    const citIceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdff6ff,
        roughness: 0.14,
        metalness: 0.25,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.18,
      })
    );
    const baseKeep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(12, 16, 16, 8)), citIceMat);
    baseKeep.position.y = 8;
    baseKeep.castShadow = true;
    citGroup.add(baseKeep);
    const mainSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(9.5, 44, 6)), citIceMat);
    mainSpire.position.y = 35;
    mainSpire.castShadow = true;
    citGroup.add(mainSpire);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const turret = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.2, 22, 6)), citIceMat);
      turret.position.set(Math.cos(ang) * 11, 14, Math.sin(ang) * 11);
      turret.castShadow = true;
      citGroup.add(turret);
    }
    auroraRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.35,
        roughness: 0.15,
      })
    );
    const auroraRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(14.5, 1.15, 10, 32)), auroraRingMat);
    auroraRing.rotation.x = Math.PI / 2;
    auroraRing.position.y = 26;
    citGroup.add(auroraRing);
    obstacles.push({ x: citX, z: citZ, radius: 15.2, topY: citY + 56 });
    group.add(citGroup);

    // 5. Frost Lodge / Arctic Research Igloo Outpost at (-185, -165)
    const lodgeX = -185;
    const lodgeZ = -165;
    const lodgeY = groundHeightAt(lodgeX, lodgeZ, 'ice');
    const lodgeGroup = new THREE.Group();
    lodgeGroup.position.set(lodgeX, lodgeY - 0.3, lodgeZ);
    const snowBlockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.65 }));
    const cabinWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 }));
    const warmWindowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.1,
      })
    );
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(7.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      snowBlockMat
    );
    dome.castShadow = true;
    lodgeGroup.add(dome);
    const tunnel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 3.6, 5.2)), snowBlockMat);
    tunnel.position.set(0, 1.8, 6.2);
    tunnel.castShadow = true;
    lodgeGroup.add(tunnel);
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.8, 0.3)), cabinWoodMat);
    door.position.set(0, 1.4, 8.8);
    lodgeGroup.add(door);
    const winL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.2, 0.3)), warmWindowMat);
    winL.position.set(-4.6, 2.6, 4.9);
    winL.rotation.y = -0.65;
    lodgeGroup.add(winL);
    const winR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.2, 0.3)), warmWindowMat);
    winR.position.set(4.6, 2.6, 4.9);
    winR.rotation.y = 0.65;
    lodgeGroup.add(winR);
    obstacles.push({ x: lodgeX, z: lodgeZ, radius: 8.2, topY: lodgeY + 8.0 });
    group.add(lodgeGroup);
  } else if (isCity) {
    // =========================================================================
    // 1. Skyscrapers & Mid-Rise Buildings placed cleanly inside city blocks
    // =========================================================================
    const MAX_BUILDINGS = 260;
    const bldgGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    bldgGeo.translate(0, 0.5, 0);

    const roofGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.9, 1.06));
    roofGeo.translate(0, 0.45, 0);

    const spireGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.42, 1, 6));
    spireGeo.translate(0, 0.5, 0);

    cityBuildingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.cityWindowMap,
        emissive: 0xffebb8,
        emissiveMap: textures.cityWindowEmissiveMap,
        emissiveIntensity: 0.14,
        roughness: 0.42,
        metalness: 0.28,
      })
    );
    const roofCapMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    const spireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.3,
        metalness: 0.78,
      })
    );

    const bldgMesh = new THREE.InstancedMesh(bldgGeo, cityBuildingMat, MAX_BUILDINGS);
    const roofMesh = new THREE.InstancedMesh(roofGeo, roofCapMat, MAX_BUILDINGS);
    const spireMesh = new THREE.InstancedMesh(spireGeo, spireMat, 90);
    bldgMesh.castShadow = true;
    bldgMesh.receiveShadow = true;
    roofMesh.castShadow = true;
    spireMesh.castShadow = true;

    const paletteHex = [
      0x9fb8d4, // crisp glass blue
      0xb6c4d4, // silver steel
      0xd9c7ad, // warm sandstone
      0x7c8ea3, // slate tower
      0xc99c86, // terracotta brick
      0x7ca2a6, // coastal teal glass
      0x6b7c93, // dark charcoal steel
    ];

    let placedBldgs = 0;
    let placedSpires = 0;

    // City blocks are centered at -420, -300, -180, -60, 60, 180, 300, 420
    for (let bx = -420; bx <= 420; bx += 120) {
      for (let bz = -420; bz <= 420; bz += 120) {
        if (Math.hypot(bx, bz) > WORLD_RADIUS - 48) continue;
        // Leave Central Plaza open for spawn framing
        if (Math.hypot(bx, bz) < 86) continue;
        // Leave Skyline Spire block clear
        if (Math.abs(bx) < 40 && Math.abs(bz + 180) < 45) continue;
        // Leave Metro Park green and open
        if (Math.hypot(bx + 225, bz + 145) < 92) continue;

        // Place 2–3 well-spaced towers inside the 90x90m block interior
        const subOffsets: [number, number][] =
          rand() > 0.35
            ? [
                [-21, -20],
                [21, -18],
                [0, 22],
              ]
            : [
                [-20, -16],
                [20, 18],
              ];

        for (let s = 0; s < subOffsets.length; s++) {
          if (placedBldgs >= MAX_BUILDINGS) break;
          const cx = bx + subOffsets[s][0] + (rand() - 0.5) * 6;
          const cz = bz + subOffsets[s][1] + (rand() - 0.5) * 6;
          if (Math.hypot(cx, cz) > WORLD_RADIUS - 42) continue;
          if (Math.hypot(cx, cz) < 58) continue;
          if (Math.hypot(cx, cz + 180) < 42) continue;
          if (Math.hypot(cx + 225, cz + 145) < 86) continue;
          if (creekSignedDistance(cx, cz, mapId) < 36) continue;

          // Ensure towers never encroach on ramps or bridges
          let clear = true;
          for (const rmp of getMapRamps(mapId)) {
            if (Math.hypot(cx - rmp.x, cz - rmp.z) < 28) {
              clear = false;
              break;
            }
          }
          if (!clear) continue;
          for (const br of getMapBridges(mapId)) {
            if (Math.hypot(cx - br.x, cz - br.z) < 34) {
              clear = false;
              break;
            }
          }
          if (!clear) continue;

          const baseY = groundHeightAt(cx, cz, mapId);
          if (baseY < WATER_LEVEL + 0.5) continue;

          const distFromCore = Math.hypot(cx, cz + 120);
          const heightFactor = Math.max(0.28, 1 - distFromCore / 540);
          const w = 18 + rand() * 8;
          const d = 18 + rand() * 8;
          const h = 14 + heightFactor * 42 + rand() * 20;

          dummy.position.set(cx, baseY - 0.15, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(w, h, d);
          dummy.updateMatrix();
          bldgMesh.setMatrixAt(placedBldgs, dummy.matrix);

          colorTmp.setHex(paletteHex[Math.floor(rand() * paletteHex.length)]);
          bldgMesh.setColorAt(placedBldgs, colorTmp);

          dummy.position.set(cx, baseY - 0.15 + h, cz);
          dummy.scale.set(w, 1.4, d);
          dummy.updateMatrix();
          roofMesh.setMatrixAt(placedBldgs, dummy.matrix);

          if (h > 44 && placedSpires < 90 && rand() > 0.35) {
            const spireH = 10 + rand() * 14;
            dummy.position.set(cx, baseY + h + 0.8, cz);
            dummy.scale.set(1.6, spireH, 1.6);
            dummy.updateMatrix();
            spireMesh.setMatrixAt(placedSpires, dummy.matrix);
            placedSpires++;
          }

          obstacles.push({
            x: cx,
            z: cz,
            radius: Math.max(w, d) * 0.56,
            topY: baseY + h + 2,
          });
          placedBldgs++;
        }
      }
    }

    bldgMesh.count = placedBldgs;
    bldgMesh.instanceMatrix.needsUpdate = true;
    if (bldgMesh.instanceColor) bldgMesh.instanceColor.needsUpdate = true;
    bldgMesh.computeBoundingSphere();
    group.add(bldgMesh);

    roofMesh.count = placedBldgs;
    roofMesh.instanceMatrix.needsUpdate = true;
    roofMesh.computeBoundingSphere();
    group.add(roofMesh);

    spireMesh.count = placedSpires;
    spireMesh.instanceMatrix.needsUpdate = true;
    spireMesh.computeBoundingSphere();
    group.add(spireMesh);

    // =========================================================================
    // 2. Iconic Skyline Spire Landmark at (0, -180)
    // =========================================================================
    const spireGroup = new THREE.Group();
    const spireX = 0;
    const spireZ = -180;
    const spireBaseY = groundHeightAt(spireX, spireZ, mapId);
    spireGroup.position.set(spireX, spireBaseY, spireZ);

    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.12,
        metalness: 0.35,
        clearcoat: 0.9,
      })
    );
    const beaconRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );

    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(11, 13, 3.2, 8)), roofCapMat);
    pedestal.position.y = 1.6;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    spireGroup.add(pedestal);

    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.8, 7.6, 56, 8)), glassMat);
    shaft.position.y = 31;
    shaft.castShadow = true;
    spireGroup.add(shaft);

    const deckRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.5, 1.1, 10, 24)), beaconRingMat);
    deckRing.rotation.x = Math.PI / 2;
    deckRing.position.y = 58;
    spireGroup.add(deckRing);

    const needle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.9, 26, 8)), spireMat);
    needle.position.y = 72;
    spireGroup.add(needle);

    // Rotating rooftop radar/beacon bar
    windmillBladePivot = new THREE.Group();
    windmillBladePivot.position.set(0, 62.5, 0);
    const dishBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, 0.65, 0.9)), beaconRingMat);
    dishBar.rotation.x = Math.PI / 2;
    windmillBladePivot.add(dishBar);
    spireGroup.add(windmillBladePivot);

    obstacles.push({ x: spireX, z: spireZ, radius: 13.0, topY: spireBaseY + 86 });
    group.add(spireGroup);

    // =========================================================================
    // 3. Boulevard Streetlamps along main avenues
    // =========================================================================
    const MAX_LAMPS = 260;
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 7.4, 6));
    poleGeo.translate(0, 3.7, 0);
    const lampHeadGeo = trackGeo(new THREE.SphereGeometry(0.45, 8, 6));
    lampHeadGeo.translate(0, 7.5, 0);

    const lampPoleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
        metalness: 0.65,
      })
    );
    cityLampHeadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xffd166,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      })
    );

    const lampPoles = new THREE.InstancedMesh(poleGeo, lampPoleMat, MAX_LAMPS);
    const lampHeads = new THREE.InstancedMesh(lampHeadGeo, cityLampHeadMat, MAX_LAMPS);
    lampPoles.castShadow = true;

    let placedLamps = 0;
    const tryPlaceLamp = (lx: number, lz: number) => {
      if (placedLamps >= MAX_LAMPS) return;
      if (Math.hypot(lx, lz) > WORLD_RADIUS - 30) return;
      if (Math.hypot(lx, lz) < 38) return;
      if (creekSignedDistance(lx, lz, mapId) < 22) return;
      if (Math.hypot(lx + 225, lz + 145) < 76) return;
      for (const rmp of getMapRamps(mapId)) {
        if (Math.hypot(lx - rmp.x, lz - rmp.z) < 12) return;
      }
      const ly = groundHeightAt(lx, lz, mapId);
      if (ly < WATER_LEVEL + 0.5) return;
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lampPoles.setMatrixAt(placedLamps, dummy.matrix);
      lampHeads.setMatrixAt(placedLamps, dummy.matrix);
      placedLamps++;
    };

    for (let av = -360; av <= 360; av += 120) {
      for (let d = -420; d <= 420; d += 60) {
        if (Math.abs(d % 120) < 15) continue; // skip intersections
        tryPlaceLamp(av + 14.5, d);
        tryPlaceLamp(av - 14.5, d);
      }
    }

    lampPoles.count = placedLamps;
    lampHeads.count = placedLamps;
    lampPoles.instanceMatrix.needsUpdate = true;
    lampHeads.instanceMatrix.needsUpdate = true;
    lampPoles.computeBoundingSphere();
    lampHeads.computeBoundingSphere();
    group.add(lampPoles);
    group.add(lampHeads);

    // =========================================================================
    // 4. Metro Park & Riverbank Deciduous Trees
    // =========================================================================
    const TREE_COUNT = 240;
    const tTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 4.2, 7));
    tTrunkGeo.translate(0, 2.1, 0);
    const tCrownGeo = trackGeo(new THREE.IcosahedronGeometry(2.65, 1));
    tCrownGeo.translate(0, 5.4, 0);

    const tTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.barkMap,
        color: 0x6b4f3a,
        roughness: 0.92,
      })
    );
    const tCrownMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.82,
      })
    );

    const cityTrunks = new THREE.InstancedMesh(tTrunkGeo, tTrunkMat, TREE_COUNT);
    const cityCrowns = new THREE.InstancedMesh(tCrownGeo, tCrownMat, TREE_COUNT);
    cityTrunks.castShadow = true;
    cityCrowns.castShadow = true;
    cityCrowns.receiveShadow = true;

    let placedTrees = 0;
    let attempts = 0;
    while (placedTrees < TREE_COUNT && attempts < 6000) {
      attempts++;
      const inParkPick = rand() < 0.55;
      let tx: number;
      let tz: number;
      if (inParkPick) {
        const ang = rand() * Math.PI * 2;
        const rad = 8 + Math.sqrt(rand()) * 68;
        tx = -225 + Math.cos(ang) * rad;
        tz = -145 + Math.sin(ang) * rad;
      } else {
        tx = (rand() - 0.5) * 960;
        tz = (rand() - 0.5) * 960;
        const riverD = creekSignedDistance(tx, tz, mapId);
        if (riverD < 16 || riverD > 35) continue;
      }

      if (Math.hypot(tx, tz) > WORLD_RADIUS - 35) continue;
      if (isNearFeature(tx, tz, mapId)) continue;
      if (creekSignedDistance(tx, tz, mapId) < 14) continue;
      const ty = groundHeightAt(tx, tz, mapId);
      if (ty < WATER_LEVEL + 0.5) continue;

      const blocked = obstacles.some((o) => Math.hypot(tx - o.x, tz - o.z) < o.radius + 4.0);
      if (blocked) continue;

      const s = 0.8 + rand() * 0.55;
      dummy.position.set(tx, ty - 0.1, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      cityTrunks.setMatrixAt(placedTrees, dummy.matrix);
      cityCrowns.setMatrixAt(placedTrees, dummy.matrix);

      if (rand() > 0.2) {
        colorTmp.setRGB(0.16 + rand() * 0.1, 0.44 + rand() * 0.18, 0.15 + rand() * 0.06, THREE.SRGBColorSpace);
      } else {
        colorTmp.setRGB(0.76 + rand() * 0.12, 0.54 + rand() * 0.12, 0.14, THREE.SRGBColorSpace);
      }
      cityCrowns.setColorAt(placedTrees, colorTmp);

      obstacles.push({ x: tx, z: tz, radius: 0.9 * s, topY: ty + 7.8 * s });
      placedTrees++;
    }

    cityTrunks.count = placedTrees;
    cityCrowns.count = placedTrees;
    cityTrunks.instanceMatrix.needsUpdate = true;
    cityCrowns.instanceMatrix.needsUpdate = true;
    if (cityCrowns.instanceColor) cityCrowns.instanceColor.needsUpdate = true;
    cityTrunks.computeBoundingSphere();
    cityCrowns.computeBoundingSphere();
    group.add(cityTrunks);
    group.add(cityCrowns);
  } else if (isCanyon) {
    // =========================================================================
    // 1. Desert Saguaro Cacti (Instanced composite trunk + arms)
    // =========================================================================
    const CACTUS_COUNT = 560;
    const cactusTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 4.6, 8));
    cactusTrunkGeo.translate(0, 2.3, 0);
    const cactusCapGeo = trackGeo(new THREE.SphereGeometry(0.46, 8, 6));
    cactusCapGeo.translate(0, 4.6, 0);
    const armVertGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 2.1, 7));
    armVertGeo.translate(1.12, 3.3, 0);
    const armJointGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.36, 1.15, 7));
    armJointGeo.rotateZ(Math.PI / 2);
    armJointGeo.translate(0.62, 2.35, 0);
    const armLeftGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.33, 1.75, 7));
    armLeftGeo.translate(-1.05, 3.7, 0);
    const armLeftJointGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.32, 1.05, 7));
    armLeftJointGeo.rotateZ(Math.PI / 2);
    armLeftJointGeo.translate(-0.58, 2.9, 0);

    const cactusMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.02,
      })
    );

    const cTrunks = new THREE.InstancedMesh(cactusTrunkGeo, cactusMat, CACTUS_COUNT);
    const cCaps = new THREE.InstancedMesh(cactusCapGeo, cactusMat, CACTUS_COUNT);
    const cArmR = new THREE.InstancedMesh(armVertGeo, cactusMat, CACTUS_COUNT);
    const cJointR = new THREE.InstancedMesh(armJointGeo, cactusMat, CACTUS_COUNT);
    const cArmL = new THREE.InstancedMesh(armLeftGeo, cactusMat, CACTUS_COUNT);
    const cJointL = new THREE.InstancedMesh(armLeftJointGeo, cactusMat, CACTUS_COUNT);

    [cTrunks, cCaps, cArmR, cJointR, cArmL, cJointL].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });

    let placedCacti = 0;
    let attempts = 0;
    while (placedCacti < CACTUS_COUNT && attempts < 12000) {
      attempts++;
      const angle = rand() * Math.PI * 2;
      const dist = 34 + Math.sqrt(rand()) * (WORLD_RADIUS - 58);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (isNearFeature(x, z, mapId)) continue;
      if (creekSignedDistance(x, z, mapId) < 15) continue;
      const y = groundHeightAt(x, z, mapId);
      if (y < WATER_LEVEL + 0.6 || y > 26) continue;

      const s = 0.72 + rand() * 0.65;
      const sy = s * (0.85 + rand() * 0.35);
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, sy, s);
      dummy.updateMatrix();

      cTrunks.setMatrixAt(placedCacti, dummy.matrix);
      cCaps.setMatrixAt(placedCacti, dummy.matrix);
      cArmR.setMatrixAt(placedCacti, dummy.matrix);
      cJointR.setMatrixAt(placedCacti, dummy.matrix);
      cArmL.setMatrixAt(placedCacti, dummy.matrix);
      cJointL.setMatrixAt(placedCacti, dummy.matrix);

      colorTmp.setRGB(0.2 + rand() * 0.08, 0.42 + rand() * 0.14, 0.18 + rand() * 0.06, THREE.SRGBColorSpace);
      [cTrunks, cCaps, cArmR, cJointR, cArmL, cJointL].forEach((m) => m.setColorAt(placedCacti, colorTmp));
      obstacles.push({
        x,
        z,
        radius: Math.max(0.85, 0.95 * s),
        topY: y - 0.15 + 5.06 * sy,
      });
      placedCacti++;
    }

    [cTrunks, cCaps, cArmR, cJointR, cArmL, cJointL].forEach((m) => {
      m.count = placedCacti;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });

    // =========================================================================
    // 2. Oasis Date Palms flanking Mirage Oasis & western spring
    // =========================================================================
    const PALM_COUNT = 145;
    const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.44, 7.6, 7));
    palmTrunkGeo.translate(0, 3.8, 0);
    const frondGeo = trackGeo(new THREE.ConeGeometry(1.15, 4.2, 5));
    frondGeo.scale(0.65, 1.0, 0.16);
    frondGeo.rotateX(Math.PI * 0.6);
    frondGeo.translate(0, 0.1, 1.9);

    const palmTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.barkMap,
        color: 0x9b6b43,
        roughness: 0.92,
      })
    );
    const palmFrondMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );

    const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, PALM_COUNT);
    palmTrunks.castShadow = true;
    palmTrunks.receiveShadow = true;

    let placedPalms = 0;
    attempts = 0;
    while (placedPalms < PALM_COUNT && attempts < 6000) {
      attempts++;
      const x = (rand() - 0.5) * 980;
      const z = (rand() - 0.5) * 920;
      if (isNearFeature(x, z, mapId)) continue;
      const washD = creekSignedDistance(x, z, mapId);
      if (washD < 9 || washD > 38) continue;
      const y = groundHeightAt(x, z, mapId);
      if (y < WATER_LEVEL + 0.35 || y > 8) continue;

      const s = 0.85 + rand() * 0.45;
      const leanX = (rand() - 0.5) * 0.22;
      const leanZ = (rand() - 0.5) * 0.22;
      const rotY = rand() * Math.PI * 2;
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      palmTrunks.setMatrixAt(placedPalms, dummy.matrix);

      // Build lightweight frond crown group
      const crown = new THREE.Group();
      crown.position.set(x, y - 0.15, z);
      crown.rotation.set(leanX, rotY, leanZ);
      crown.scale.setScalar(s);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(frondGeo, palmFrondMat);
        frond.position.set(0, 7.5, 0);
        frond.rotation.y = (f / 6) * Math.PI * 2 + rand() * 0.2;
        frond.castShadow = true;
        crown.add(frond);
      }
      group.add(crown);

      obstacles.push({ x, z, radius: 0.78 * s, topY: y - 0.15 + 7.8 * s });
      placedPalms++;
    }
    palmTrunks.count = placedPalms;
    palmTrunks.instanceMatrix.needsUpdate = true;
    palmTrunks.computeBoundingSphere();
    group.add(palmTrunks);
    palmFrondMat.color.setHex(0x4f8a2e);

    // =========================================================================
    // 3. Red Sandstone Boulders & Hoodoo Spires
    // =========================================================================
    const ROCK_COUNT = 440;
    const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.55, 0));
    const rockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.04,
        flatShading: true,
      })
    );
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
    rocks.castShadow = true;
    rocks.receiveShadow = true;

    let placedRocks = 0;
    attempts = 0;
    while (placedRocks < ROCK_COUNT && attempts < 9000) {
      attempts++;
      const angle = rand() * Math.PI * 2;
      const dist = 36 + rand() * (WORLD_RADIUS - 55);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (isNearFeature(x, z, mapId)) continue;

      const y = groundHeightAt(x, z, mapId);
      const s = 0.75 + rand() * 1.45;
      const isSpire = rand() > 0.78;
      const scaleX = s * (0.85 + rand() * 0.45);
      const scaleY = isSpire ? s * (1.8 + rand() * 1.2) : s * (0.55 + rand() * 0.4);
      const scaleZ = s * (0.85 + rand() * 0.45);
      dummy.position.set(x, y + scaleY * 0.35, z);
      dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
      dummy.scale.set(scaleX, scaleY, scaleZ);
      dummy.updateMatrix();
      rocks.setMatrixAt(placedRocks, dummy.matrix);

      const tone = rand();
      colorTmp.setRGB(
        0.66 + tone * 0.2,
        0.28 + tone * 0.16,
        0.18 + tone * 0.1,
        THREE.SRGBColorSpace
      );
      rocks.setColorAt(placedRocks, colorTmp);

      obstacles.push({
        x,
        z,
        radius: Math.max(0.95, 1.42 * Math.max(scaleX, scaleZ)),
        topY: y + scaleY * 1.65,
      });
      placedRocks++;
    }
    rocks.count = placedRocks;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);

    // =========================================================================
    // 4. Giant Natural Sandstone Arch at Sunstone Arch (205, 140)
    // =========================================================================
    const archGroup = new THREE.Group();
    const archX = 205;
    const archZ = 140;
    const archY = groundHeightAt(archX, archZ, mapId);
    archGroup.position.set(archX, archY - 1.2, archZ);
    archGroup.rotation.y = 0.58;

    const archMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2593a,
        roughness: 0.9,
        flatShading: true,
      })
    );
    const archGeo = trackGeo(new THREE.TorusGeometry(16, 3.2, 8, 24, Math.PI));
    const archMesh = new THREE.Mesh(archGeo, archMat);
    archMesh.scale.set(1.15, 0.95, 1.25);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    archGroup.add(archMesh);
    group.add(archGroup);
    // Register collision only for the two arch pillars so players can drive through!
    const cosA = Math.cos(0.58);
    const sinA = Math.sin(0.58);
    [-18, 18].forEach((offset) => {
      obstacles.push({
        x: archX + offset * cosA,
        z: archZ - offset * sinA,
        radius: 4.5,
        topY: archY + 18,
      });
    });

    // =========================================================================
    // 5. Mesa Outpost & Spinning Windmill Tower at (-145, -145)
    // =========================================================================
    const outpost = new THREE.Group();
    const outX = -145;
    const outZ = -145;
    const outY = groundHeightAt(outX, outZ, mapId);
    outpost.position.set(outX, outY, outZ);
    outpost.rotation.y = 0.6;

    const timberMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.woodPlankMap,
        color: 0xb06c3b,
        roughness: 0.84,
      })
    );
    const metalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.42,
        metalness: 0.72,
      })
    );
    const lanternMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xff9f1c,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      })
    );

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.5, 8.2)), timberMat);
    deck.position.set(0, 0.25, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    outpost.add(deck);

    // 4 shade canopy posts + flat corrugated roof
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8));
    [
      [-3.6, -3.2],
      [3.6, -3.2],
      [-3.6, 3.2],
      [3.6, 3.2],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, timberMat);
      p.position.set(px, 2.3, pz);
      p.castShadow = true;
      outpost.add(p);
    });
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.6, 0.28, 7.8)), metalMat);
    canopy.position.set(0, 4.45, 0);
    canopy.rotation.x = 0.08;
    canopy.castShadow = true;
    outpost.add(canopy);

    const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 10, 10)), lanternMat);
    lantern.position.set(0, 3.85, 2.8);
    outpost.add(lantern);

    // Tall spinning desert windmill mast
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.55, 11.5, 8)), metalMat);
    mast.position.set(-5.8, 5.75, -1.8);
    mast.castShadow = true;
    outpost.add(mast);

    windmillBladePivot = new THREE.Group();
    windmillBladePivot.position.set(-5.8, 11.2, -1.05);
    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.55, 4.8, 0.12));
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(bladeGeo, metalMat);
      blade.rotation.z = (b / 6) * Math.PI * 2;
      blade.castShadow = true;
      windmillBladePivot.add(blade);
    }
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12)), lanternMat);
    hub.rotation.x = Math.PI / 2;
    windmillBladePivot.add(hub);
    outpost.add(windmillBladePivot);

    obstacles.push({ x: outX, z: outZ, radius: 5.2, topY: outY + 4.7 });
    obstacles.push({ x: outX - 4.8, z: outZ - 1.5, radius: 1.4, topY: outY + 13.8 });
    group.add(outpost);
  } else {
  // =========================================================================
  // 1. Multi-Tier Pine Trees across expanded valley
  // =========================================================================
  const PINE_COUNT = 1420;
  const pineTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.54, 4.4, 7));
  pineTrunkGeo.translate(0, 2.2, 0);

  const pineTier1Geo = trackGeo(new THREE.ConeGeometry(2.7, 4.6, 8));
  pineTier1Geo.translate(0, 4.8, 0);

  const pineTier2Geo = trackGeo(new THREE.ConeGeometry(2.15, 4.0, 8));
  pineTier2Geo.translate(0, 7.1, 0);

  const pineTier3Geo = trackGeo(new THREE.ConeGeometry(1.5, 3.3, 8));
  pineTier3Geo.translate(0, 9.2, 0);

  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      color: 0x7a563c,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, PINE_COUNT);
  const pineT1 = new THREE.InstancedMesh(pineTier1Geo, foliageMat, PINE_COUNT);
  const pineT2 = new THREE.InstancedMesh(pineTier2Geo, foliageMat, PINE_COUNT);
  const pineT3 = new THREE.InstancedMesh(pineTier3Geo, foliageMat, PINE_COUNT);

  [pineTrunks, pineT1, pineT2, pineT3].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  let placedPines = 0;
  let attempts = 0;

  while (placedPines < PINE_COUNT && attempts < 18000) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const dist = 30 + Math.sqrt(rand()) * (WORLD_RADIUS - 48);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    if (isNearFeature(x, z, mapId)) continue;
    if (creekSignedDistance(x, z, mapId) < 12) continue;
    const y = groundHeightAt(x, z, mapId);
    if (y < WATER_LEVEL + 0.5 || y > 30) continue;

    const scale = 0.8 + rand() * 0.68;
    const scaleY = scale * (0.9 + rand() * 0.25);
    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scaleY, scale);
    dummy.updateMatrix();

    pineTrunks.setMatrixAt(placedPines, dummy.matrix);
    pineT1.setMatrixAt(placedPines, dummy.matrix);
    pineT2.setMatrixAt(placedPines, dummy.matrix);
    pineT3.setMatrixAt(placedPines, dummy.matrix);

    const g = 0.28 + rand() * 0.15;
    colorTmp.setRGB(0.08 + rand() * 0.05, g, 0.12 + rand() * 0.06, THREE.SRGBColorSpace);
    pineT1.setColorAt(placedPines, colorTmp);
    colorTmp.offsetHSL(0, 0.02, 0.025);
    pineT2.setColorAt(placedPines, colorTmp);
    colorTmp.offsetHSL(0, 0.02, 0.03);
    pineT3.setColorAt(placedPines, colorTmp);

    obstacles.push({
      x,
      z,
      radius: Math.max(0.85, 1.05 * scale),
      topY: y - 0.15 + 10.85 * scaleY,
    });
    placedPines++;
  }

  [pineTrunks, pineT1, pineT2, pineT3].forEach((m) => {
    m.count = placedPines;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // =========================================================================
  // 2. Meadow Birch / Aspen Trees along Creek Banks & Clearings
  // =========================================================================
  const BIRCH_COUNT = 260;
  const birchTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 4.8, 7));
  birchTrunkGeo.translate(0, 2.4, 0);
  const birchCrownGeo = trackGeo(new THREE.IcosahedronGeometry(2.35, 1));
  birchCrownGeo.translate(0, 5.5, 0);

  const birchTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6e2d8,
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const birchTrunks = new THREE.InstancedMesh(birchTrunkGeo, birchTrunkMat, BIRCH_COUNT);
  const birchCrowns = new THREE.InstancedMesh(birchCrownGeo, foliageMat, BIRCH_COUNT);
  birchTrunks.castShadow = true;
  birchCrowns.castShadow = true;
  birchCrowns.receiveShadow = true;

  let placedBirch = 0;
  attempts = 0;
  while (placedBirch < BIRCH_COUNT && attempts < 7500) {
    attempts++;
    const x = (rand() - 0.5) * 1020;
    const z = (rand() - 0.5) * 960;
    if (isNearFeature(x, z, mapId)) continue;
    const creekD = creekSignedDistance(x, z, mapId);
    if (creekD < 10 || creekD > 62) continue;
    const y = groundHeightAt(x, z, mapId);
    if (y < WATER_LEVEL + 0.5) continue;

    const scale = 0.85 + rand() * 0.45;
    dummy.position.set(x, y - 0.1, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();

    birchTrunks.setMatrixAt(placedBirch, dummy.matrix);
    birchCrowns.setMatrixAt(placedBirch, dummy.matrix);

    if (rand() > 0.3) {
      colorTmp.setRGB(0.24 + rand() * 0.1, 0.48 + rand() * 0.14, 0.14, THREE.SRGBColorSpace);
    } else {
      colorTmp.setRGB(0.72 + rand() * 0.14, 0.48 + rand() * 0.12, 0.12, THREE.SRGBColorSpace);
    }
    birchCrowns.setColorAt(placedBirch, colorTmp);
    obstacles.push({ x, z, radius: 0.85 * scale, topY: y - 0.1 + 7.85 * scale });
    placedBirch++;
  }

  [birchTrunks, birchCrowns].forEach((m) => {
    m.count = placedBirch;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // =========================================================================
  // 3. Mossy Granite Boulders
  // =========================================================================
  const ROCK_COUNT = 440;
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.45, 0));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.06,
      flatShading: true,
    })
  );
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let placedRocks = 0;
  attempts = 0;
  while (placedRocks < ROCK_COUNT && attempts < 8500) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const dist = 34 + rand() * (WORLD_RADIUS - 55);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (isNearFeature(x, z, mapId)) continue;

    const y = groundHeightAt(x, z, mapId);
    const s = 0.7 + rand() * 1.3;
    const scaleX = s * (0.9 + rand() * 0.4);
    const scaleY = s * (0.6 + rand() * 0.35);
    const scaleZ = s * (0.9 + rand() * 0.4);
    dummy.position.set(x, y + s * 0.32, z);
    dummy.rotation.set(rand() * 1.2, rand() * Math.PI * 2, rand() * 1.2);
    dummy.scale.set(scaleX, scaleY, scaleZ);
    dummy.updateMatrix();
    rocks.setMatrixAt(placedRocks, dummy.matrix);

    const shade = 0.32 + rand() * 0.18;
    colorTmp.setRGB(shade, shade + (rand() > 0.5 ? 0.03 : 0), shade * 0.95, THREE.SRGBColorSpace);
    rocks.setColorAt(placedRocks, colorTmp);

    obstacles.push({
      x,
      z,
      radius: Math.max(0.95, 1.38 * Math.max(scaleX, scaleZ)),
      topY: y + s * 0.32 + scaleY * 1.25,
    });
    placedRocks++;
  }
  rocks.count = placedRocks;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // =========================================================================
  // 4. Scenic Ranger Lookout Cabin on Lookout Peak (-150, -150)
  // =========================================================================
  const cabinGroup = new THREE.Group();
  const cabinX = -150;
  const cabinZ = -150;
  const cabinY = groundHeightAt(cabinX, cabinZ, mapId);
  cabinGroup.position.set(cabinX, cabinY, cabinZ);
  cabinGroup.rotation.y = 0.72;

  const cabinWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      color: 0xb67b4b,
      roughness: 0.82,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d3e,
      roughness: 0.76,
    })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x70757a,
      roughness: 0.9,
      flatShading: true,
    })
  );
  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );

  const deckGeo = trackGeo(new THREE.BoxGeometry(9.6, 0.55, 8.8));
  const deck = new THREE.Mesh(deckGeo, cabinWoodMat);
  deck.position.set(0, 0.27, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  cabinGroup.add(deck);

  const wallGeo = trackGeo(new THREE.BoxGeometry(7.2, 4.2, 5.8));
  const walls = new THREE.Mesh(wallGeo, cabinWoodMat);
  walls.position.set(0, 2.6, -0.5);
  walls.castShadow = true;
  walls.receiveShadow = true;
  cabinGroup.add(walls);

  const roofGeo = trackGeo(new THREE.ConeGeometry(6.4, 3.2, 4));
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 6.2, -0.4);
  roof.castShadow = true;
  cabinGroup.add(roof);

  const chimneyGeo = trackGeo(new THREE.BoxGeometry(1.0, 2.8, 1.0));
  const chimney = new THREE.Mesh(chimneyGeo, stoneMat);
  chimney.position.set(2.1, 6.1, -1.3);
  chimney.castShadow = true;
  cabinGroup.add(chimney);

  const lanternGeo = trackGeo(new THREE.SphereGeometry(0.32, 10, 10));
  const lantern = new THREE.Mesh(lanternGeo, lanternMat);
  lantern.position.set(2.2, 3.2, 2.65);
  cabinGroup.add(lantern);

  const cabinWindowGeo = trackGeo(new THREE.BoxGeometry(1.6, 1.3, 0.16));
  const cabinWin = new THREE.Mesh(cabinWindowGeo, lanternMat);
  cabinWin.position.set(-1.5, 2.7, 2.42);
  cabinGroup.add(cabinWin);

  obstacles.push({ x: cabinX, z: cabinZ, radius: 5.5, topY: cabinY + 7.8 });
  group.add(cabinGroup);
  }

  // =========================================================================
  // 5. Helper to pick clean random locations anywhere in the valley
  // =========================================================================
  const getRandomSafeSpot = (
    minRadius = 24,
    maxRadius = WORLD_RADIUS - 55
  ): { x: number; y: number; z: number; yaw: number } => {
    const bounds = getMapBounds(mapId);
    for (let tries = 0; tries < 240; tries++) {
      let x: number;
      let z: number;
      if (bounds.shape === 'rect') {
        x = (Math.random() * 2 - 1) * (bounds.halfX - 65);
        z = (Math.random() * 2 - 1) * (bounds.halfZ - 65);
        if (Math.hypot(x, z) < minRadius) continue;
      } else {
        const angle = Math.random() * Math.PI * 2;
        const dist = minRadius + Math.sqrt(Math.random()) * (maxRadius - minRadius);
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
      }

      // Avoid deep water & steep high rocks
      const gh = groundHeightAt(x, z, mapId);
      if (gh < WATER_LEVEL + 0.35 || gh > (isGrand ? 30 : 22)) continue;

      let blocked = false;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (Math.hypot(x - o.x, z - o.z) < o.radius + 3.2) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        return {
          x,
          y: surfaceHeightAt(x, z, mapId),
          z,
          yaw: Math.random() * Math.PI * 2,
        };
      }
    }
    return { x: 0, y: surfaceHeightAt(0, 8, mapId), z: 8, yaw: 0 };
  };

  // =========================================================================
  // 6. Collectible Stars (16 on Grand Frontier: 4 per biome! 12 on other maps)
  // =========================================================================
  const STAR_COUNT = isGrand ? 16 : 12;
  const starGeo = trackGeo(new THREE.OctahedronGeometry(1.2, 0));
  const haloGeo = trackGeo(new THREE.TorusGeometry(1.75, 0.08, 8, 28));
  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.85,
    })
  );
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.65,
    })
  );

  const beaconGeo = trackGeo(new THREE.CylinderGeometry(0.42, 1.18, 64, 12, 1, true));
  beaconGeo.translate(0, 32, 0);
  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const stars: CollectibleStar[] = Array.from({ length: STAR_COUNT }, (_, idx) => {
    const sGroup = new THREE.Group();
    const gem = new THREE.Mesh(starGeo, starMat);
    gem.castShadow = true;
    sGroup.add(gem);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    sGroup.add(halo);

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.visible = false;
    sGroup.add(beacon);

    group.add(sGroup);
    return { id: idx, group: sGroup, beacon, x: 0, y: 2, z: 0, collected: false };
  });

  const getQuadrantSafeSpot = (quadX: number, quadZ: number) => {
    for (let tries = 0; tries < 220; tries++) {
      const x = quadX * (90 + Math.random() * (GRAND_HALF_X - 180));
      const z = quadZ * (90 + Math.random() * (GRAND_HALF_Z - 180));
      const gh = groundHeightAt(x, z, 'grand');
      if (gh < WATER_LEVEL + 0.4 || gh > 30) continue;
      if (creekSignedDistance(x, z, 'grand') < 16) continue;
      const blocked = obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + 3.6);
      if (!blocked) {
        return { x, y: surfaceHeightAt(x, z, 'grand'), z, yaw: Math.random() * Math.PI * 2 };
      }
    }
    return getRandomSafeSpot(35);
  };

  const randomizeStars = (): void => {
    const placed: { x: number; z: number }[] = [];
    const quads: [number, number][] = [
      [-1, -1], // Wood NW
      [1, -1],  // Desert NE
      [-1, 1],  // City SW
      [1, 1],   // Ice SE
    ];
    for (let i = 0; i < stars.length; i++) {
      let chosen = isGrand
        ? getQuadrantSafeSpot(quads[i % 4][0], quads[i % 4][1])
        : getRandomSafeSpot(18, WORLD_RADIUS - 48);
      for (let spreadAttempt = 0; spreadAttempt < 25; spreadAttempt++) {
        const minSpread = isGrand ? 95 : 48;
        const tooClose = placed.some((p) => Math.hypot(p.x - chosen.x, p.z - chosen.z) < minSpread);
        if (!tooClose) break;
        chosen = isGrand
          ? getQuadrantSafeSpot(quads[i % 4][0], quads[i % 4][1])
          : getRandomSafeSpot(18, WORLD_RADIUS - 48);
      }
      placed.push({ x: chosen.x, z: chosen.z });

      const sy = chosen.y + 2.1;
      const st = stars[i];
      st.x = chosen.x;
      st.y = sy;
      st.z = chosen.z;
      st.collected = false;
      st.group.position.set(st.x, st.y, st.z);
      st.group.visible = true;
    }
  };

  randomizeStars();

  // =========================================================================
  // 7. Floating Forest Fireflies / Sunbeams / Frost Sparkles (Points)
  // =========================================================================
  const moteCount = isGrand ? 680 : 420;
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const mx = (rand() - 0.5) * (isGrand ? 1850 : 960);
    const mz = (rand() - 0.5) * (isGrand ? 1380 : 960);
    const my = groundHeightAt(mx, mz, mapId) + 1.2 + rand() * 6.5;
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = my;
    motePos[i * 3 + 2] = mz;
    motePhase[i] = rand() * Math.PI * 2;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfef08a,
      map: textures.particleMap,
      size: 0.72,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // =========================================================================
  // 8. Crushable / Smashable Props (Crates, Hay Bales, Traffic Cones)
  // =========================================================================
  const smashables: SmashableProp[] = [];
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      color: 0xe3a857,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const crateTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.85,
    })
  );
  const hayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const twineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.85,
    })
  );
  const coneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
      metalness: 0.05,
    })
  );
  const coneStripeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.32,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
    })
  );
  const coneBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.85,
    })
  );

  const crateBoxGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.15, 1.15));
  crateBoxGeo.translate(0, 0.575, 0);
  const crateBraceGeo = trackGeo(new THREE.BoxGeometry(1.22, 0.16, 1.22));

  const hayCylGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 1.15, 12));
  hayCylGeo.rotateZ(Math.PI / 2);
  hayCylGeo.translate(0, 0.68, 0);
  const hayBandGeo = trackGeo(new THREE.TorusGeometry(0.69, 0.045, 6, 16));
  hayBandGeo.rotateY(Math.PI / 2);
  hayBandGeo.translate(0, 0.68, 0);

  const coneBaseGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.12, 0.92));
  coneBaseGeo.translate(0, 0.06, 0);
  const coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.36, 1.15, 12));
  coneBodyGeo.translate(0, 0.66, 0);
  const coneBandGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.27, 0.24, 12));
  coneBandGeo.translate(0, 0.68, 0);

  const buildSmashableMesh = (kind: SmashableKind): THREE.Group => {
    const g = new THREE.Group();
    if (kind === 'crate') {
      const box = new THREE.Mesh(crateBoxGeo, crateMat);
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);

      const topTrim = new THREE.Mesh(crateBraceGeo, crateTrimMat);
      topTrim.position.y = 1.07;
      g.add(topTrim);

      const botTrim = new THREE.Mesh(crateBraceGeo, crateTrimMat);
      botTrim.position.y = 0.08;
      g.add(botTrim);
    } else if (kind === 'hay') {
      const bale = new THREE.Mesh(hayCylGeo, hayMat);
      bale.castShadow = true;
      bale.receiveShadow = true;
      g.add(bale);

      [-0.3, 0.3].forEach((ox) => {
        const band = new THREE.Mesh(hayBandGeo, twineMat);
        band.position.x = ox;
        g.add(band);
      });
    } else {
      const base = new THREE.Mesh(coneBaseGeo, coneBaseMat);
      base.castShadow = true;
      g.add(base);

      const body = new THREE.Mesh(coneBodyGeo, coneMat);
      body.castShadow = true;
      g.add(body);

      const band = new THREE.Mesh(coneBandGeo, coneStripeMat);
      g.add(band);
    }
    return g;
  };

  // Curated playful starter clusters near spawn + along trails & ramps
  const smashSpots: { x: number; z: number; kind: SmashableKind }[] = [
    { x: -7, z: -6, kind: 'cone' },
    { x: -5, z: -8, kind: 'cone' },
    { x: -3, z: -10, kind: 'cone' },
    { x: 9, z: -8, kind: 'crate' },
    { x: 10.6, z: -8.3, kind: 'crate' },
    { x: 9.8, z: -9.8, kind: 'crate' },
    { x: -16, z: 10, kind: isCity ? 'cone' : 'hay' },
    { x: -18, z: 11.4, kind: isCity ? 'crate' : 'hay' },
    { x: 16, z: -20, kind: 'cone' },
    { x: 20, z: -22, kind: 'crate' },
  ];

  const kinds: SmashableKind[] = isCity ? ['cone', 'crate', 'cone'] : ['crate', 'hay', 'cone'];
  const extraSmash = isGrand ? 44 : 36;
  for (let i = 0; i < extraSmash; i++) {
    for (let tries = 0; tries < 80; tries++) {
      let sx: number;
      let sz: number;
      if (isGrand) {
        sx = (rand() * 2 - 1) * (GRAND_HALF_X - 95);
        sz = (rand() * 2 - 1) * (GRAND_HALF_Z - 95);
        if (Math.hypot(sx, sz) < 30) continue;
      } else {
        const angle = rand() * Math.PI * 2;
        const dist = 24 + rand() * (WORLD_RADIUS - 130);
        sx = Math.cos(angle) * dist;
        sz = Math.sin(angle) * dist;
      }
      if (creekSignedDistance(sx, sz, mapId) < 16) continue;
      const sy = groundHeightAt(sx, sz, mapId);
      if (sy < WATER_LEVEL + 0.5 || sy > (isGrand ? 24 : 16)) continue;
      if (sampleBoostPadAt(sx, sz, mapId)) continue;
      const blocked = obstacles.some((o) => Math.hypot(sx - o.x, sz - o.z) < o.radius + 2.5);
      if (blocked) continue;
      smashSpots.push({ x: sx, z: sz, kind: kinds[i % kinds.length] });
      break;
    }
  }

  smashSpots
    .filter((sp) => !sampleBoostPadAt(sp.x, sp.z, mapId))
    .forEach((sp, idx) => {
    const sy = surfaceHeightAt(sp.x, sp.z);
    const propGroup = buildSmashableMesh(sp.kind);
    propGroup.position.set(sp.x, sy, sp.z);
    propGroup.rotation.y = rand() * Math.PI * 2;
    group.add(propGroup);
    smashables.push({
      id: idx,
      kind: sp.kind,
      group: propGroup,
      homeX: sp.x,
      homeY: sy,
      homeZ: sp.z,
      x: sp.x,
      y: sy,
      z: sp.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotVx: 0,
      rotVy: 0,
      rotVz: 0,
      radius: sp.kind === 'cone' ? 0.65 : 0.85,
      smashed: false,
      respawnTimer: 0,
      popScale: 1,
    });
  });

  const smashProp = (prop: SmashableProp, impactVx: number, impactVz: number): void => {
    if (prop.smashed) return;
    prop.smashed = true;
    prop.respawnTimer = 7.5;
    const speedMag = Math.max(6, Math.hypot(impactVx, impactVz));
    prop.vx = impactVx * 1.15 + (Math.random() - 0.5) * 6;
    prop.vy = Math.min(13, 5.5 + speedMag * 0.28);
    prop.vz = impactVz * 1.15 + (Math.random() - 0.5) * 6;
    prop.rotVx = (Math.random() - 0.5) * 14;
    prop.rotVy = (Math.random() - 0.5) * 14;
    prop.rotVz = (Math.random() - 0.5) * 14;
  };

  // =========================================================================
  // 9. Interactive Forest Animals (Deer, Foxes & Creek Ducks)
  // =========================================================================
  const animals: ForestAnimal[] = [];
  const deerBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb97a4b, roughness: 0.85 }));
  const deerBellyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1dec9, roughness: 0.88 }));
  const antlerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.8 }));
  const foxFurMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe26328, roughness: 0.82 }));
  const darkEyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 }));
  const duckBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
  const duckHeadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55 }));
  const duckBeakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));

  const legGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.72, 6));
  legGeo.translate(0, 0.36, 0);
  const deerTorsoGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.52, 1.15));
  const deerNeckGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.56, 7));
  const deerHeadGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.44));
  const earGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.22, 5));
  const tailPupGeo = trackGeo(new THREE.SphereGeometry(0.14, 7, 7));

  const foxTorsoGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.38, 0.84));
  const foxLegGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.4, 6));
  foxLegGeo.translate(0, 0.2, 0);
  const foxHeadGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.36));
  const foxTailGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.62, 7));

  const duckBodyGeo = trackGeo(new THREE.SphereGeometry(0.34, 10, 8));
  duckBodyGeo.scale(0.88, 0.72, 1.28);
  const duckHeadGeo = trackGeo(new THREE.SphereGeometry(0.2, 9, 8));
  const duckBeakGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.07, 0.22));
  const duckWingGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.42));

  const buildAnimalGroup = (kind: AnimalKind): THREE.Group => {
    const g = new THREE.Group();
    if (kind === 'deer') {
      const torso = new THREE.Mesh(deerTorsoGeo, deerBodyMat);
      torso.position.set(0, 0.9, 0);
      torso.castShadow = true;
      g.add(torso);

      [
        [-0.18, 0.42],
        [0.18, 0.42],
        [-0.18, -0.42],
        [0.18, -0.42],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, deerBodyMat);
        leg.position.set(lx, 0, lz);
        leg.castShadow = true;
        g.add(leg);
      });

      const neck = new THREE.Mesh(deerNeckGeo, deerBodyMat);
      neck.position.set(0, 1.32, -0.46);
      neck.rotation.x = 0.28;
      g.add(neck);

      const head = new THREE.Mesh(deerHeadGeo, deerBodyMat);
      head.position.set(0, 1.56, -0.62);
      head.castShadow = true;
      g.add(head);

      [-0.12, 0.12].forEach((ex) => {
        const ear = new THREE.Mesh(earGeo, deerBodyMat);
        ear.position.set(ex, 1.74, -0.5);
        ear.rotation.z = ex > 0 ? -0.45 : 0.45;
        g.add(ear);

        const ant = new THREE.Mesh(earGeo, antlerMat);
        ant.position.set(ex * 0.7, 1.82, -0.56);
        ant.scale.set(0.8, 1.35, 0.8);
        g.add(ant);
      });

      const tail = new THREE.Mesh(tailPupGeo, deerBellyMat);
      tail.position.set(0, 1.04, 0.62);
      g.add(tail);
    } else if (kind === 'fox') {
      const torso = new THREE.Mesh(foxTorsoGeo, foxFurMat);
      torso.position.set(0, 0.52, 0);
      torso.castShadow = true;
      g.add(torso);

      [
        [-0.13, 0.28],
        [0.13, 0.28],
        [-0.13, -0.28],
        [0.13, -0.28],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(foxLegGeo, darkEyeMat);
        leg.position.set(lx, 0, lz);
        g.add(leg);
      });

      const head = new THREE.Mesh(foxHeadGeo, foxFurMat);
      head.position.set(0, 0.78, -0.45);
      head.castShadow = true;
      g.add(head);

      [-0.11, 0.11].forEach((ex) => {
        const ear = new THREE.Mesh(earGeo, foxFurMat);
        ear.position.set(ex, 0.98, -0.38);
        g.add(ear);
      });

      const tail = new THREE.Mesh(foxTailGeo, foxFurMat);
      tail.position.set(0, 0.62, 0.62);
      tail.rotation.x = -0.95;
      g.add(tail);

      const tailTip = new THREE.Mesh(tailPupGeo, deerBellyMat);
      tailTip.position.set(0, 0.78, 0.84);
      tailTip.scale.setScalar(0.85);
      g.add(tailTip);
    } else {
      const body = new THREE.Mesh(duckBodyGeo, duckBodyMat);
      body.position.set(0, 0.22, 0);
      body.castShadow = true;
      g.add(body);

      const head = new THREE.Mesh(duckHeadGeo, duckHeadMat);
      head.position.set(0, 0.54, -0.26);
      head.castShadow = true;
      g.add(head);

      const beak = new THREE.Mesh(duckBeakGeo, duckBeakMat);
      beak.position.set(0, 0.5, -0.46);
      g.add(beak);

      [-0.28, 0.28].forEach((wx) => {
        const wing = new THREE.Mesh(duckWingGeo, duckBodyMat);
        wing.position.set(wx, 0.26, 0.02);
        g.add(wing);
      });
    }
    return g;
  };

  // Place deer & foxes (in Metro Park when on city map) plus ducks on the water
  const landAnimalSpecs: { kind: AnimalKind; count: number }[] = [
    { kind: 'deer', count: isCity ? 4 : 6 },
    { kind: 'fox', count: isCity ? 3 : 4 },
  ];
  landAnimalSpecs.forEach(({ kind, count }) => {
    for (let i = 0; i < count; i++) {
      let spot = getRandomSafeSpot(22, WORLD_RADIUS - 70);
      if (isCity) {
        for (let tries = 0; tries < 80; tries++) {
          const ang = rand() * Math.PI * 2;
          const rad = 10 + rand() * 52;
          const px = -225 + Math.cos(ang) * rad;
          const pz = -145 + Math.sin(ang) * rad;
          if (groundHeightAt(px, pz) < WATER_LEVEL + 0.5) continue;
          if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < o.radius + 2.8)) continue;
          spot = { x: px, y: surfaceHeightAt(px, pz), z: pz, yaw: rand() * Math.PI * 2 };
          break;
        }
      }
      const aGroup = buildAnimalGroup(kind);
      aGroup.position.set(spot.x, spot.y, spot.z);
      aGroup.rotation.y = spot.yaw;
      group.add(aGroup);
      animals.push({
        id: animals.length,
        kind,
        group: aGroup,
        homeX: spot.x,
        homeZ: spot.z,
        x: spot.x,
        y: spot.y,
        z: spot.z,
        yaw: spot.yaw,
        phase: rand() * Math.PI * 2,
        hopVelY: 0,
        hopOffset: 0,
        excitedTimer: 0,
        fleeVx: 0,
        fleeVz: 0,
        soundCooldown: 0,
      });
    }
  });

  const duckSpots = isGrand
    ? [
        { x: -340, z: -210 }, // Wood pond
        { x: -328, z: -204 },
        { x: 360, z: -210 },  // Desert oasis
        { x: 348, z: -216 },
        { x: 420, z: 360 },   // Ice lagoon
        { x: 432, z: 352 },
        { x: -120, z: 158 },  // Grand Canal
        { x: 180, z: 188 },
      ]
    : isCity
      ? [
          { x: 242, z: 188 },
          { x: 256, z: 204 },
          { x: 232, z: 200 },
          { x: -252, z: -112 },
          { x: -260, z: -120 },
          { x: 35, z: 186 },
        ]
      : isCanyon
        ? [
            { x: 96, z: 86 },
            { x: 108, z: 92 },
            { x: 102, z: 78 },
            { x: -146, z: 40 },
            { x: -156, z: 46 },
            { x: -32, z: 68 },
          ]
        : [
            { x: 60, z: -72 },
            { x: 68, z: -78 },
            { x: 56, z: -80 },
            { x: -142, z: -106 },
            { x: -149, z: -112 },
            { x: -8, z: -90 },
          ];
  duckSpots.forEach((ds) => {
    const aGroup = buildAnimalGroup('duck');
    const dy = WATER_LEVEL - 0.04;
    aGroup.position.set(ds.x, dy, ds.z);
    const yaw = rand() * Math.PI * 2;
    aGroup.rotation.y = yaw;
    group.add(aGroup);
    animals.push({
      id: animals.length,
      kind: 'duck',
      group: aGroup,
      homeX: ds.x,
      homeZ: ds.z,
      x: ds.x,
      y: dy,
      z: ds.z,
      yaw,
      phase: rand() * Math.PI * 2,
      hopVelY: 0,
      hopOffset: 0,
      excitedTimer: 0,
      fleeVx: 0,
      fleeVz: 0,
      soundCooldown: 0,
    });
  });

  const reactAnimalsToTruck = (tx: number, tz: number, isHonking: boolean): AnimalKind | null => {
    const triggerRadius = isHonking ? 34 : 14;
    let reactedKind: AnimalKind | null = null;
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      const dx = a.x - tx;
      const dz = a.z - tz;
      const dist = Math.hypot(dx, dz);
      if (dist < triggerRadius && dist > 0.01) {
        if (isHonking || a.excitedTimer <= 0.1) {
          a.hopVelY = a.kind === 'duck' ? 3.2 : 4.8;
          a.excitedTimer = isHonking ? 2.6 : 1.8;
          const nx = dx / dist;
          const nz = dz / dist;
          const fleeSpeed = a.kind === 'duck' ? 2.5 : 5.2;
          a.fleeVx = nx * fleeSpeed;
          a.fleeVz = nz * fleeSpeed;
          a.yaw = Math.atan2(-nx, -nz);
        }
        if (a.soundCooldown <= 0) {
          a.soundCooldown = isHonking ? 1.1 : 3.2;
          reactedKind = a.kind;
        }
      }
    }
    return reactedKind;
  };

  return {
    group,
    obstacles,
    stars,
    smashables,
    animals,
    smashProp,
    reactAnimalsToTruck,
    randomizeStars,
    getRandomSafeSpot,
    update: (elapsed: number, dt: number, isStarlight: boolean, helperMode: boolean) => {
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (st.collected) {
          st.beacon.visible = false;
          continue;
        }
        st.group.rotation.y += dt * 1.8;
        st.group.position.y = st.y + Math.sin(elapsed * 2.6 + st.id) * 0.35;
        st.beacon.visible = helperMode;
      }
      if (helperMode) {
        beaconMat.opacity = 0.42 + Math.sin(elapsed * 3.8) * 0.1;
      }

      // Animate smashable props flying & respawning
      for (let i = 0; i < smashables.length; i++) {
        const p = smashables[i];
        if (p.smashed) {
          p.respawnTimer -= dt;
          p.vy -= 22.0 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.group.rotation.x += p.rotVx * dt;
          p.group.rotation.y += p.rotVy * dt;
          p.group.rotation.z += p.rotVz * dt;

          const floorY = surfaceHeightAt(p.x, p.z);
          if (p.y < floorY) {
            p.y = floorY;
            p.vy = Math.abs(p.vy) > 2.2 ? -p.vy * 0.38 : 0;
            p.vx *= 0.68;
            p.vz *= 0.68;
            p.rotVx *= 0.65;
            p.rotVz *= 0.65;
          }
          p.group.position.set(p.x, p.y, p.z);

          if (p.respawnTimer <= 0.4) {
            const shrink = Math.max(0.01, p.respawnTimer / 0.4);
            p.group.scale.setScalar(shrink);
          }
          if (p.respawnTimer <= 0) {
            p.smashed = false;
            p.x = p.homeX;
            p.y = p.homeY;
            p.z = p.homeZ;
            p.vx = 0;
            p.vy = 0;
            p.vz = 0;
            p.group.position.set(p.homeX, p.homeY, p.homeZ);
            p.group.rotation.set(0, p.id * 0.9, 0);
            p.popScale = 0.1;
          }
        } else if (p.popScale < 1) {
          p.popScale = Math.min(1, p.popScale + dt * 4.5);
          p.group.scale.setScalar(p.popScale);
        }
      }

      // Animate forest animals (idle grazing / paddling + playful hops)
      for (let i = 0; i < animals.length; i++) {
        const a = animals[i];
        if (a.soundCooldown > 0) a.soundCooldown -= dt;

        if (a.excitedTimer > 0) {
          a.excitedTimer -= dt;
          a.x += a.fleeVx * dt;
          a.z += a.fleeVz * dt;
          a.fleeVx *= Math.exp(-1.5 * dt);
          a.fleeVz *= Math.exp(-1.5 * dt);
        } else if (a.kind === 'duck') {
          const orbitAngle = elapsed * 0.42 + a.phase;
          a.x = a.homeX + Math.cos(orbitAngle) * 3.2;
          a.z = a.homeZ + Math.sin(orbitAngle) * 3.2;
          a.yaw = -orbitAngle;
        } else {
          // Gently pull back toward home clearing if wandered far
          const hx = a.homeX - a.x;
          const hz = a.homeZ - a.z;
          const hd = Math.hypot(hx, hz);
          if (hd > 18) {
            a.x += (hx / hd) * 1.8 * dt;
            a.z += (hz / hd) * 1.8 * dt;
            a.yaw = Math.atan2(-hx, -hz);
          }
        }

        if (a.hopOffset > 0 || a.hopVelY > 0) {
          a.hopVelY -= 18 * dt;
          a.hopOffset += a.hopVelY * dt;
          if (a.hopOffset <= 0) {
            a.hopOffset = 0;
            a.hopVelY = a.excitedTimer > 0.6 ? 3.2 : 0;
          }
        }

        const baseY = a.kind === 'duck' ? WATER_LEVEL - 0.04 + Math.sin(elapsed * 2.8 + a.phase) * 0.04 : groundHeightAt(a.x, a.z);
        a.y = baseY + a.hopOffset;
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw + (a.excitedTimer <= 0 && a.kind !== 'duck' ? Math.sin(elapsed * 0.8 + a.phase) * 0.22 : 0);
      }

      moteMat.opacity = isStarlight ? 0.92 : 0.42;
      moteMat.size = isStarlight ? 1.05 : 0.6;
      const posAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const py = posAttr.getY(i);
        posAttr.setY(i, py + Math.sin(elapsed * 1.6 + motePhase[i]) * dt * 0.35);
      }
      posAttr.needsUpdate = true;

      if (cityBuildingMat) {
        cityBuildingMat.emissiveIntensity = isStarlight ? 1.05 : 0.14;
      }
      if (cityLampHeadMat) {
        cityLampHeadMat.emissiveIntensity = isStarlight ? 1.85 : 0.45;
      }
      if (auroraRingMat) {
        auroraRingMat.emissiveIntensity = isStarlight
          ? 1.9 + Math.sin(elapsed * 2.2) * 0.45
          : 0.95 + Math.sin(elapsed * 2.2) * 0.25;
      }

      if (windmillBladePivot) {
        if (isCity || isGrand) {
          windmillBladePivot.rotation.y += dt * 1.15;
        } else {
          windmillBladePivot.rotation.z -= dt * 1.25;
        }
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
