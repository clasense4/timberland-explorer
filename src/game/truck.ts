import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import { TRUCK_COLORS, type TruckColorId } from './types';
import { applyFresnelRimLight } from './optics';
import { applyBiomeDirtShader } from './dirtShader';
import { createCockpitRig, type CockpitTelemetry } from './cockpit';
import type { VehicleLightOutput } from './vehicleRealism';
import {
  addBrakeAssembly,
  addDoorHandles,
  addLicensePlates,
  addSideMirrors,
  addWipers,
  createBrakeRotorTexture,
  createCoilSpringGeo,
  createGrilleMeshTexture,
  createTireProfileGeo,
  createWheelArchGeo,
  populateAlloyRim,
} from './carParts';

export interface MonsterTruckRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  wheelPivots: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelSpinners: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelRadius: number;
  halfTrack?: number;
  halfWheelbase?: number;
  setPaintColor: (colorId: TruckColorId) => void;
  setLightsNightMode: (isNight: boolean) => void;
  setLightSignals?: (state: VehicleLightOutput) => void;
  setCockpitVisible?: (visible: boolean) => void;
  cockpitEyeLocal?: THREE.Vector3;
  updateCockpit?: (t: CockpitTelemetry) => void;
  updateExtras?: (elapsed: number, speed: number) => void;
  dispose: () => void;
}

export function createMonsterTruck(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    localTextures.push(t);
    return t;
  };

  // Materials with balanced natural roughness/metalness contrast
  const initialColor = TRUCK_COLORS.find((c) => c.id === initialColorId) ?? TRUCK_COLORS[0];
  const paintMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshPhysicalMaterial({
          color: initialColor.hex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.carPaintNormalMap,
          normalScale: new THREE.Vector2(0.16, 0.16),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.22,
          clearcoat: 0.32,
          clearcoatRoughness: 0.32,
          envMapIntensity: 0.45,
        }),
        { color: 0xfff8eb, intensity: 0.2, power: 3.9, skyMix: 0.38, cacheKey: 'veh_paint' }
      ),
      { heightStart: 1.15, heightEnd: 2.55, maxStrength: 0.78, cacheKey: 'trk_paint' }
    )
  );

  const accentMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: initialColor.accentHex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.chassisNormalMap,
          normalScale: new THREE.Vector2(0.14, 0.14),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.28,
          envMapIntensity: 0.45,
        }),
        { color: 0xfef3c7, intensity: 0.16, power: 4.0, skyMix: 0.35, cacheKey: 'veh_accent' }
      ),
      { heightStart: 1.15, heightEnd: 2.5, maxStrength: 0.72, cacheKey: 'trk_accent' }
    )
  );

  const frameMat = trackMat(
    applyBiomeDirtShader(
      new THREE.MeshStandardMaterial({
        color: 0x20262f,
        map: textures.chassisNoiseMap,
        normalMap: textures.chassisNormalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: textures.chassisRoughnessMap,
        aoMap: textures.chassisAOMap,
        aoMapIntensity: 0.65,
        roughness: 1.0,
        metalness: 0.22,
        envMapIntensity: 0.4,
      }),
      { heightStart: 0.9, heightEnd: 2.2, maxStrength: 0.68, cacheKey: 'trk_frame' }
    )
  );

  const trimDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.68,
      metalness: 0.12,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9e1e8,
      roughness: 0.3,
      metalness: 0.85,
      envMapIntensity: 0.5,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1620,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.34,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.36,
      opacity: 0.84,
      transparent: true,
    })
  );

  const mirrorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.12,
      metalness: 0.92,
      envMapIntensity: 0.65,
    })
  );

  const rubberMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: 0x1b1d22,
          map: textures.tireTreadMap,
          normalMap: textures.tireTreadNormalMap,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: textures.tireTreadRoughnessMap,
          aoMap: textures.tireTreadAOMap,
          aoMapIntensity: 0.85,
          roughness: 1.0,
          metalness: 0.02,
          envMapIntensity: 0.3,
        }),
        { color: 0xe2e8f0, intensity: 0.08, power: 4.2, skyMix: 0.65, cacheKey: 'veh_tire' }
      ),
      { fullHeight: true, maxStrength: 0.82, cacheKey: 'trk_tire' }
    )
  );

  const grilleTex = trackTex(createGrilleMeshTexture());
  grilleTex.repeat.set(3, 1.5);
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.52,
      metalness: 0.45,
    })
  );

  const rotorTex = trackTex(createBrakeRotorTexture());
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rotorTex,
      roughness: 0.38,
      metalness: 0.78,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.38,
      metalness: 0.32,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe49e,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );

  const amberLeftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    })
  );
  const amberRightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );

  const reverseLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.15,
      roughness: 0.25,
    })
  );

  // 1. Heavy-duty ladder chassis rails, crossmembers & belly skid plate
  const railGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 4.45));
  [-0.64, 0.64].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, frameMat);
    rail.position.set(rx, 1.38, 0);
    rail.castShadow = true;
    chassisGroup.add(rail);
  });

  const crossGeo = trackGeo(new THREE.BoxGeometry(1.52, 0.24, 0.24));
  [-1.78, -0.45, 0.65, 1.78].forEach((cz) => {
    const cross = new THREE.Mesh(crossGeo, frameMat);
    cross.position.set(0, 1.34, cz);
    chassisGroup.add(cross);
  });

  const skidGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.12, 3.2));
  const skidMesh = new THREE.Mesh(skidGeo, chromeMat);
  skidMesh.position.set(0, 1.15, -0.15);
  chassisGroup.add(skidMesh);

  // Front angled skid guard
  const frontSkid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.1, 0.86)), chromeMat);
  frontSkid.position.set(0, 1.24, -2.02);
  frontSkid.rotation.x = 0.45;
  chassisGroup.add(frontSkid);

  // Driveshaft tubes + transfer case
  const tCase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.32, 0.62)), frameMat);
  tCase.position.set(0, 1.22, 0);
  chassisGroup.add(tCase);
  const driveShaftGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 1.72, 10));
  driveShaftGeo.rotateX(Math.PI / 2);
  [-0.92, 0.92].forEach((dz) => {
    const shaft = new THREE.Mesh(driveShaftGeo, chromeMat);
    shaft.position.set(0, 1.12, dz);
    shaft.rotation.x = dz < 0 ? 0.08 : -0.08;
    chassisGroup.add(shaft);
  });

  // Front & rear solid monster axles + finned differentials + 4-link trailing arms
  const axleGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 3.12, 14));
  axleGeo.rotateZ(Math.PI / 2);
  const linkGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.38, 8));
  linkGeo.rotateX(Math.PI / 2);
  [-1.78, 1.78].forEach((az) => {
    const axle = new THREE.Mesh(axleGeo, frameMat);
    axle.position.set(0, 1.04, az);
    axle.castShadow = true;
    chassisGroup.add(axle);

    const diff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 14, 12)), chromeMat);
    diff.position.set(0, 1.04, az);
    chassisGroup.add(diff);

    [-0.74, 0.74].forEach((lx) => {
      const link = new THREE.Mesh(linkGeo, trimDarkMat);
      link.position.set(lx, 1.16, az > 0 ? az - 0.68 : az + 0.68);
      link.rotation.x = az > 0 ? -0.22 : 0.22;
      chassisGroup.add(link);
    });
  });

  // 4 Real Helical Coilover Struts
  const shockShaftGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.84, 10));
  const coilSpringGeo = trackGeo(createCoilSpringGeo(0.105, 0.62, 5.5, 0.022, 36));
  const shockCapGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.06, 10));
  [
    [-0.96, 1.76],
    [0.96, 1.76],
    [-0.96, -1.76],
    [0.96, -1.76],
  ].forEach(([sx, sz]) => {
    const strutG = new THREE.Group();
    strutG.position.set(sx, 1.44, sz);
    strutG.rotation.z = sx > 0 ? 0.2 : -0.2;
    strutG.add(new THREE.Mesh(shockShaftGeo, chromeMat));
    strutG.add(new THREE.Mesh(coilSpringGeo, accentMat));
    const topCap = new THREE.Mesh(shockCapGeo, frameMat);
    topCap.position.y = 0.34;
    strutG.add(topCap);
    const botCap = new THREE.Mesh(shockCapGeo, frameMat);
    botCap.position.y = -0.32;
    strutG.add(botCap);
    chassisGroup.add(strutG);
  });

  // 2. Sculpted Pickup Body & Cab (ExtrudeGeometry)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.34, 1.54);
  bodyShape.lineTo(-2.34, 2.16);
  bodyShape.quadraticCurveTo(-2.26, 2.34, -1.9, 2.36);
  bodyShape.lineTo(-0.84, 2.42);
  bodyShape.lineTo(-0.24, 3.18);
  bodyShape.lineTo(0.8, 3.18);
  bodyShape.lineTo(0.96, 2.38);
  bodyShape.lineTo(2.38, 2.36);
  bodyShape.lineTo(2.42, 1.6);
  bodyShape.lineTo(1.9, 1.54);
  bodyShape.closePath();

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 2.14,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.09,
      bevelSegments: 3,
    })
  );
  bodyExtrude.translate(0, 0, -1.07);
  bodyExtrude.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Hood power dome & heat extractor vents
  const hoodDome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.1, 1.24)), paintMat);
  hoodDome.position.set(0, 2.46, -1.52);
  hoodDome.rotation.x = 0.04;
  hoodDome.castShadow = true;
  chassisGroup.add(hoodDome);
  const hoodVentGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.06, 0.36));
  [-0.3, 0.3].forEach((vx) => {
    const v = new THREE.Mesh(hoodVentGeo, trimDarkMat);
    v.position.set(vx, 2.49, -1.54);
    v.rotation.x = 0.04;
    chassisGroup.add(v);
  });

  // Recessed Dark Bed Liner inside truck bed + ribbed bed rails
  const bedLiner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.08, 1.32)), trimDarkMat);
  bedLiner.position.set(0, 2.42, 1.68);
  chassisGroup.add(bedLiner);
  const bedRailGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.09, 1.44));
  [-1.08, 1.08].forEach((bx) => {
    const rail = new THREE.Mesh(bedRailGeo, trimDarkMat);
    rail.position.set(bx, 2.47, 1.68);
    chassisGroup.add(rail);
  });

  // Curved Fender Arch Flares wrapping over all 4 wheels
  const archGeo = trackGeo(createWheelArchGeo(0.76, 1.0, 0.32, Math.PI * 0.92, 16));
  [
    [-1.18, 1.42, -1.78],
    [1.18, 1.42, -1.78],
    [-1.18, 1.42, 1.78],
    [1.18, 1.42, 1.78],
  ].forEach(([fx, fy, fz]) => {
    const arch = new THREE.Mesh(archGeo, trimDarkMat);
    arch.position.set(fx, fy, fz);
    arch.castShadow = true;
    chassisGroup.add(arch);
  });

  // Heavy side running board steps
  const stepGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.09, 1.88));
  [-1.24, 1.24].forEach((sx) => {
    const step = new THREE.Mesh(stepGeo, trimDarkMat);
    step.position.set(sx, 1.38, 0.0);
    step.castShadow = true;
    chassisGroup.add(step);
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.04, 1.68)), chromeMat);
    grip.position.set(sx, 1.43, 0.0);
    chassisGroup.add(grip);
  });

  // Subtle racing side stripe accent + rocker molding
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.44, 0.14, 3.85)), accentMat);
  stripe.position.set(0, 1.98, 0.08);
  chassisGroup.add(stripe);

  const lowerMolding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 0.12, 1.95)), trimDarkMat);
  lowerMolding.position.set(0, 1.62, 0.0);
  chassisGroup.add(lowerMolding);

  // Rear mud flaps
  const flapGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.56, 0.05));
  [-1.56, 1.56].forEach((mx) => {
    const flap = new THREE.Mesh(flapGeo, trimDarkMat);
    flap.position.set(mx, 0.88, 2.52);
    chassisGroup.add(flap);
  });

  // 3. Flush Glazing + A/B/C Pillars + Subtle Interior Silhouette
  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.72, 0.08)), glassMat);
  windshield.position.set(0, 2.8, -0.59);
  windshield.rotation.x = -0.66;
  chassisGroup.add(windshield);

  const sideWinGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.54, 1.06));
  [-1.19, 1.19].forEach((wx) => {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(wx, 2.78, 0.24);
    chassisGroup.add(sw);
    // B-pillar divider bar
    const bPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.09)), trimDarkMat);
    bPillar.position.set(wx, 2.78, 0.22);
    chassisGroup.add(bPillar);
  });

  const rearGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.52, 0.08)), glassMat);
  rearGlass.position.set(0, 2.79, 0.92);
  rearGlass.rotation.x = 0.22;
  chassisGroup.add(rearGlass);

  // Visible subtle dashboard & seat backs inside tinted cab
  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.28, 0.42)), trimDarkMat);
  dash.position.set(0, 2.5, -0.32);
  chassisGroup.add(dash);
  [-0.44, 0.44].forEach((sx) => {
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.2)), trimDarkMat);
    seat.position.set(sx, 2.66, 0.46);
    chassisGroup.add(seat);
  });

  // Side mirrors, door handles, wipers & license plates
  addSideMirrors(chassisGroup, trackGeo, paintMat, trimDarkMat, mirrorGlassMat, {
    x: 1.22,
    y: 2.58,
    z: -0.36,
    scale: 1.05,
  });
  addDoorHandles(chassisGroup, trackGeo, chromeMat, {
    x: 1.22,
    y: 2.26,
    zPositions: [0.06, 0.68],
    length: 0.24,
  });
  addWipers(chassisGroup, trackGeo, trimDarkMat, {
    y: 2.48,
    z: -0.82,
    rotX: -0.66,
    width: 0.68,
  });
  addLicensePlates(
    chassisGroup,
    trackGeo,
    trackMat,
    trimDarkMat,
    'TRK-4X4',
    {
      frontZ: -2.69,
      frontY: 1.52,
      rearZ: 2.62,
      rearY: 1.56,
      width: 0.58,
      height: 0.24,
      stripeHex: '#d97706',
    },
    trackTex
  );

  // 4. Front Recessed Honeycomb Grille, Heavy Winch Bumper, Bull Bar & Projector Headlights
  const grilleRecess = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.5, 0.1)), grilleMat);
  grilleRecess.position.set(0, 1.96, -2.44);
  chassisGroup.add(grilleRecess);

  const grilleFrameGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.06, 0.14));
  [2.21, 1.71].forEach((gy) => {
    const gf = new THREE.Mesh(grilleFrameGeo, chromeMat);
    gf.position.set(0, gy, -2.46);
    chassisGroup.add(gf);
  });
  [1.96, 1.84, 2.08].forEach((gy, idx) => {
    const bar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, idx === 0 ? 0.06 : 0.032, 0.14)),
      chromeMat
    );
    bar.position.set(0, gy, -2.47);
    chassisGroup.add(bar);
  });
  const badge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12)), accentMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 1.96, -2.52);
  chassisGroup.add(badge);

  // Projector headlight housings with dark bezel, lens, and amber DRL corner
  [-0.9, 0.9].forEach((hx) => {
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.12)), trimDarkMat);
    housing.position.set(hx, 2.0, -2.44);
    chassisGroup.add(housing);

    const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 14)).rotateX(Math.PI / 2), headlightMat);
    lens.position.set(hx + (hx > 0 ? -0.04 : 0.04), 2.02, -2.46);
    chassisGroup.add(lens);

    const drl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.045, 0.13)), headlightMat);
    drl.position.set(hx, 1.88, -2.47);
    chassisGroup.add(drl);

    const turn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.13)),
      hx < 0 ? amberLeftMat : amberRightMat
    );
    turn.position.set(hx + (hx > 0 ? 0.14 : -0.14), 2.03, -2.46);
    chassisGroup.add(turn);
  });

  // Front steel bumper + tow shackles + bull bar
  const bumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.48, 0.32, 0.38)), frameMat);
  bumper.position.set(0, 1.52, -2.5);
  bumper.castShadow = true;
  chassisGroup.add(bumper);

  const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.44, 0.28, 0.32)), frameMat);
  rearBumper.position.set(0, 1.54, 2.46);
  rearBumper.castShadow = true;
  chassisGroup.add(rearBumper);

  const shackleGeo = trackGeo(new THREE.TorusGeometry(0.095, 0.028, 6, 12));
  [-0.72, 0.72].forEach((tx) => {
    const shackle = new THREE.Mesh(shackleGeo, accentMat);
    shackle.position.set(tx, 1.44, -2.7);
    chassisGroup.add(shackle);
  });

  const bullBar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.68, 0.058, 10, 22, Math.PI)), chromeMat);
  bullBar.position.set(0, 1.62, -2.62);
  bullBar.castShadow = true;
  chassisGroup.add(bullBar);

  // Rear multi-element taillight clusters (red brake + blinking amber + white reverse)
  [-0.98, 0.98].forEach((tx) => {
    const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.48, 0.1)), trimDarkMat);
    bezel.position.set(tx, 2.02, 2.47);
    chassisGroup.add(bezel);
    const brake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.12)), taillightMat);
    brake.position.set(tx, 2.12, 2.48);
    chassisGroup.add(brake);
    const rTurn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.2, 0.075, 0.12)),
      tx < 0 ? amberLeftMat : amberRightMat
    );
    rTurn.position.set(tx, 1.96, 2.48);
    chassisGroup.add(rTurn);
    const rev = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.085, 0.12)), reverseLampMat);
    rev.position.set(tx, 1.86, 2.48);
    chassisGroup.add(rev);
  });

  // 5. Tubular Roll Bar + 4 Off-Road Light Pods + Twin Exhaust Stacks with Tips
  const rollBar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.075, 10, 22, Math.PI)), frameMat);
  rollBar.position.set(0, 2.48, 1.02);
  rollBar.castShadow = true;
  chassisGroup.add(rollBar);

  const rollBraceGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 1.05, 8));
  [-0.78, 0.78].forEach((rx) => {
    const brace = new THREE.Mesh(rollBraceGeo, frameMat);
    brace.position.set(rx, 2.84, 1.48);
    brace.rotation.x = 0.78;
    brace.castShadow = true;
    chassisGroup.add(brace);
  });

  const podHousingGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.18, 14)).rotateX(Math.PI / 2);
  const podLensGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 14)).rotateX(Math.PI / 2);
  [-0.62, -0.21, 0.21, 0.62].forEach((lx) => {
    const pod = new THREE.Mesh(podHousingGeo, trimDarkMat);
    pod.position.set(lx, 3.48, 0.96);
    chassisGroup.add(pod);
    const lens = new THREE.Mesh(podLensGeo, headlightMat);
    lens.position.set(lx, 3.48, 0.86);
    chassisGroup.add(lens);
  });

  const stackGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 1.38, 12));
  [-0.98, 0.98].forEach((ex) => {
    const stack = new THREE.Mesh(stackGeo, chromeMat);
    stack.position.set(ex, 2.82, 1.18);
    stack.rotation.x = 0.12;
    stack.castShadow = true;
    chassisGroup.add(stack);
  });

  // 6. Oversized Realistic Lathe Monster Wheels + Multi-Spoke Alloy Rims + Brake Discs
  const wheelRadius = 1.02;
  const tireWidth = 0.88;
  const rimR = 0.54;
  const tireGeo = trackGeo(createTireProfileGeo(wheelRadius, rimR, tireWidth, 28));

  const buildWheel = (x: number, z: number): { pivot: THREE.Group; spinner: THREE.Group } => {
    const sideSign: 1 | -1 = x >= 0 ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius, z);
    root.add(pivot);

    addBrakeAssembly(pivot, trackGeo, rotorMat, caliperMat, { sideSign, rimR, tireWidth });

    const spinner = new THREE.Group();
    pivot.add(spinner);

    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinner.add(tire);

    populateAlloyRim(spinner, trackGeo, {
      sideSign,
      rimR,
      tireWidth,
      spokeCount: 6,
      barrelMat: frameMat,
      spokeMat: accentMat,
      lipMat: chromeMat,
      hubMat: chromeMat,
      lugMat: chromeMat,
      beadlockRing: true,
    });

    return { pivot, spinner };
  };

  const fl = buildWheel(-1.62, -1.78);
  const fr = buildWheel(1.62, -1.78);
  const rl = buildWheel(-1.62, 1.78);
  const rr = buildWheel(1.62, 1.78);

  // 7. Soft radial contact shadow decal beneath truck
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(5.2, 6.4));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.05, 0);
  root.add(contactShadow);

  // 8. Interactive first-person cockpit interior (visible in hood camera)
  const cockpit = createCockpitRig('truck', initialColor.accentHex, initialColor.hex);
  chassisGroup.add(cockpit.group);

  return {
    root,
    chassisGroup,
    contactShadow,
    wheelPivots: {
      fl: fl.pivot,
      fr: fr.pivot,
      rl: rl.pivot,
      rr: rr.pivot,
    },
    wheelSpinners: {
      fl: fl.spinner,
      fr: fr.spinner,
      rl: rl.spinner,
      rr: rr.spinner,
    },
    wheelRadius,
    cockpitEyeLocal: cockpit.eyeLocalOffset,
    setPaintColor: (colorId: TruckColorId) => {
      const found = TRUCK_COLORS.find((c) => c.id === colorId);
      if (!found) return;
      paintMat.color.set(found.hex);
      accentMat.color.set(found.accentHex);
      cockpit.setAccentColor(found.accentHex);
      cockpit.setPaintColor(found.hex);
    },
    setLightsNightMode: (isNight: boolean) => {
      headlightMat.emissiveIntensity = isNight ? 2.4 : 0.9;
      taillightMat.emissiveIntensity = isNight ? 1.4 : 0.65;
      amberLeftMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      amberRightMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      reverseLampMat.emissiveIntensity = isNight ? 0.3 : 0.1;
    },
    setLightSignals: (state: VehicleLightOutput) => {
      headlightMat.emissiveIntensity = state.headlightIntensity;
      taillightMat.emissiveIntensity = state.taillightIntensity;
      amberLeftMat.emissiveIntensity = state.leftSignalIntensity;
      amberRightMat.emissiveIntensity = state.rightSignalIntensity;
      reverseLampMat.emissiveIntensity = state.reverseIntensity;
    },
    setCockpitVisible: (visible: boolean) => {
      cockpit.setVisible(visible);
      chassisGroup.children.forEach((child) => {
        if (child !== cockpit.group) child.visible = !visible;
      });
    },
    updateCockpit: (t: CockpitTelemetry) => {
      cockpit.update(t);
    },
    dispose: () => {
      cockpit.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}
