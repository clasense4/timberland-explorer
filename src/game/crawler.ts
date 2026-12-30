import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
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

/**
 * Builds a realistic boxy expedition Rock Crawler SUV with snorkel, winch bumper,
 * safari roof rack, rear ladder, spare tire, amber roof beacons, helical coilovers,
 * curved fender arches, and beadlock trail wheels.
 */
export function createRockCrawler(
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

  const startColor = TRUCK_COLORS.find((c) => c.id === initialColorId) ?? TRUCK_COLORS[0];

  const paintMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshPhysicalMaterial({
          color: startColor.hex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.carPaintNormalMap,
          normalScale: new THREE.Vector2(0.24, 0.24),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.18,
          clearcoat: 0.25,
          clearcoatRoughness: 0.36,
          envMapIntensity: 0.42,
        }),
        { color: 0xfff8eb, intensity: 0.18, power: 3.9, skyMix: 0.38, cacheKey: 'veh_paint' }
      ),
      { heightStart: 1.15, heightEnd: 2.7, maxStrength: 0.84, cacheKey: 'crw_paint' }
    )
  );

  const accentMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: startColor.accentHex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.chassisNormalMap,
          normalScale: new THREE.Vector2(0.2, 0.2),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.26,
          envMapIntensity: 0.42,
        }),
        { color: 0xfef3c7, intensity: 0.15, power: 4.0, skyMix: 0.35, cacheKey: 'veh_accent' }
      ),
      { heightStart: 1.15, heightEnd: 2.6, maxStrength: 0.78, cacheKey: 'crw_accent' }
    )
  );

  const armorMat = trackMat(
    applyBiomeDirtShader(
      new THREE.MeshStandardMaterial({
        color: 0x20252c,
        map: textures.chassisNoiseMap,
        normalMap: textures.chassisNormalMap,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughnessMap: textures.chassisRoughnessMap,
        aoMap: textures.chassisAOMap,
        aoMapIntensity: 0.65,
        roughness: 1.0,
        metalness: 0.18,
        envMapIntensity: 0.36,
      }),
      { heightStart: 0.95, heightEnd: 2.35, maxStrength: 0.76, cacheKey: 'crw_armor' }
    )
  );

  const trimDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15181d,
      roughness: 0.72,
      metalness: 0.1,
    })
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.32,
      metalness: 0.82,
      envMapIntensity: 0.48,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1b26,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.32,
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
          color: 0x1b1d21,
          map: textures.tireTreadMap,
          normalMap: textures.tireTreadNormalMap,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: textures.tireTreadRoughnessMap,
          aoMap: textures.tireTreadAOMap,
          aoMapIntensity: 0.85,
          roughness: 1.0,
          metalness: 0.02,
          envMapIntensity: 0.28,
        }),
        { color: 0xe2e8f0, intensity: 0.08, power: 4.2, skyMix: 0.65, cacheKey: 'veh_tire' }
      ),
      { fullHeight: true, maxStrength: 0.86, cacheKey: 'crw_tire' }
    )
  );

  const grilleTex = trackTex(createGrilleMeshTexture());
  grilleTex.repeat.set(3, 1.5);
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.56,
      metalness: 0.4,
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
      color: 0xeab308,
      roughness: 0.38,
      metalness: 0.35,
    })
  );

  const jerryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.48,
      metalness: 0.16,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe6a3,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    })
  );

  const amberLeftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.24,
    })
  );
  const amberRightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.24,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.72,
      roughness: 0.24,
    })
  );

  const reverseLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.14,
      roughness: 0.22,
    })
  );

  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    })
  );

  // 1. Box-section ladder frame rails, heavy portal axles, 4-link arms & rock sliders
  const railGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.32, 4.45));
  [-0.58, 0.58].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, armorMat);
    rail.position.set(rx, 1.24, 0);
    rail.castShadow = true;
    chassisGroup.add(rail);
  });

  const skidMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.12, 3.8)), steelMat);
  skidMesh.position.set(0, 1.04, -0.05);
  chassisGroup.add(skidMesh);

  const axleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 3.06, 14));
  axleGeo.rotateZ(Math.PI / 2);
  const linkGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.32, 8)).rotateX(Math.PI / 2);
  [-1.68, 1.68].forEach((az) => {
    const axle = new THREE.Mesh(axleGeo, armorMat);
    axle.position.set(0, 0.96, az);
    axle.castShadow = true;
    chassisGroup.add(axle);

    const diff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 12, 10)), steelMat);
    diff.position.set(0, 0.96, az);
    chassisGroup.add(diff);

    [-0.68, 0.68].forEach((lx) => {
      const link = new THREE.Mesh(linkGeo, trimDarkMat);
      link.position.set(lx, 1.08, az > 0 ? az - 0.64 : az + 0.64);
      link.rotation.x = az > 0 ? -0.18 : 0.18;
      chassisGroup.add(link);
    });
  });

  // 4 Helical Coilover Struts
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.86, 10));
  const springGeo = trackGeo(createCoilSpringGeo(0.095, 0.62, 5.5, 0.02, 36));
  [
    [-0.92, 1.68],
    [0.92, 1.68],
    [-0.92, -1.68],
    [0.92, -1.68],
  ].forEach(([sx, sz]) => {
    const cg = new THREE.Group();
    cg.position.set(sx, 1.38, sz);
    cg.rotation.z = sx > 0 ? 0.18 : -0.18;
    cg.add(new THREE.Mesh(shaftGeo, steelMat));
    cg.add(new THREE.Mesh(springGeo, accentMat));
    chassisGroup.add(cg);
  });

  // Armored side rock sliders with tubular outer rail
  [-1.18, 1.18].forEach((sx) => {
    const slider = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.12, 2.38)), armorMat);
    slider.position.set(sx, 1.28, 0);
    slider.castShadow = true;
    chassisGroup.add(slider);
  });

  // 2. Iconic boxy overland SUV silhouette (ExtrudeGeometry)
  const suvShape = new THREE.Shape();
  suvShape.moveTo(-2.24, 1.38);
  suvShape.lineTo(-2.24, 2.22);
  suvShape.lineTo(-2.06, 2.36);
  suvShape.lineTo(-0.82, 2.38);
  suvShape.lineTo(-0.56, 3.36);
  suvShape.lineTo(1.94, 3.36);
  suvShape.lineTo(2.18, 2.32);
  suvShape.lineTo(2.22, 1.44);
  suvShape.lineTo(1.65, 1.38);
  suvShape.closePath();

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(suvShape, {
      depth: 2.02,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    })
  );
  bodyExtrude.translate(0, 0, -1.01);
  bodyExtrude.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Lower body cladding & curved fender arch flares
  const cladding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.28, 4.18)), armorMat);
  cladding.position.set(0, 1.54, 0.0);
  chassisGroup.add(cladding);

  const archGeo = trackGeo(createWheelArchGeo(0.72, 0.94, 0.28, Math.PI * 0.92, 16));
  [
    [-1.12, 1.36, -1.68],
    [1.12, 1.36, -1.68],
    [-1.12, 1.36, 1.68],
    [1.12, 1.36, 1.68],
  ].forEach(([fx, fy, fz]) => {
    const arch = new THREE.Mesh(archGeo, armorMat);
    arch.position.set(fx, fy, fz);
    arch.castShadow = true;
    chassisGroup.add(arch);
  });

  // Side accent trim stripe & hood blackout anti-glare decal
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.12, 4.16)), accentMat);
  stripe.position.set(0, 2.02, 0.0);
  chassisGroup.add(stripe);

  const hoodPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.05, 1.06)), trimDarkMat);
  hoodPad.position.set(0, 2.46, -1.48);
  chassisGroup.add(hoodPad);

  // Hood vents
  [-0.52, 0.52].forEach((vx) => {
    const vent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.05, 0.42)), armorMat);
    vent.position.set(vx, 2.47, -1.24);
    chassisGroup.add(vent);
  });

  // 3. Flush Glazing + A/B/C Pillars + Subtle Interior Silhouette
  const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.82, 0.08)), glassMat);
  ws.position.set(0, 2.86, -0.71);
  ws.rotation.x = -0.26;
  chassisGroup.add(ws);

  const fswGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.62, 1.04));
  const rswGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.62, 0.94));
  [-1.12, 1.12].forEach((wx) => {
    const fsw = new THREE.Mesh(fswGeo, glassMat);
    fsw.position.set(wx, 2.86, 0.18);
    chassisGroup.add(fsw);

    const rsw = new THREE.Mesh(rswGeo, glassMat);
    rsw.position.set(wx, 2.86, 1.38);
    chassisGroup.add(rsw);

    // B-pillar and C-pillar trim bars
    [0.78, -0.34].forEach((pz) => {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.66, 0.11)), trimDarkMat);
      pillar.position.set(wx, 2.86, pz);
      chassisGroup.add(pillar);
    });
  });

  const rearWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.72, 0.08)), glassMat);
  rearWin.position.set(0, 2.86, 2.11);
  rearWin.rotation.x = 0.22;
  chassisGroup.add(rearWin);

  // Subtle interior dash & seats
  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.28, 0.36)), trimDarkMat);
  dash.position.set(0, 2.52, -0.45);
  chassisGroup.add(dash);
  [-0.42, 0.42].forEach((sx) => {
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.62, 0.2)), trimDarkMat);
    seat.position.set(sx, 2.68, 0.36);
    chassisGroup.add(seat);
  });

  // Side mirrors, door handles, wipers, rear ladder & license plates
  addSideMirrors(chassisGroup, trackGeo, armorMat, trimDarkMat, mirrorGlassMat, {
    x: 1.13,
    y: 2.62,
    z: -0.46,
    scale: 1.0,
  });
  addDoorHandles(chassisGroup, trackGeo, trimDarkMat, {
    x: 1.14,
    y: 2.24,
    zPositions: [0.22, 1.12],
    length: 0.22,
  });
  addWipers(chassisGroup, trackGeo, trimDarkMat, {
    y: 2.5,
    z: -0.82,
    rotX: -0.26,
    width: 0.62,
  });
  addLicensePlates(
    chassisGroup,
    trackGeo,
    trackMat,
    trimDarkMat,
    'EXP-4X4',
    {
      frontZ: -2.65,
      frontY: 1.44,
      rearZ: 2.52,
      rearY: 1.48,
      width: 0.56,
      height: 0.24,
      stripeHex: '#15803d',
    },
    trackTex
  );

  // Rear tailgate expedition ladder (offset right of spare tire)
  const ladSideGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.48, 8));
  [0.72, 1.0].forEach((lx) => {
    const rail = new THREE.Mesh(ladSideGeo, trimDarkMat);
    rail.position.set(lx, 2.74, 2.26);
    rail.rotation.x = 0.08;
    chassisGroup.add(rail);
  });
  const rungGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6)).rotateZ(Math.PI / 2);
  [2.24, 2.54, 2.84, 3.14].forEach((ry) => {
    const rung = new THREE.Mesh(rungGeo, steelMat);
    rung.position.set(0.86, ry, 2.26);
    chassisGroup.add(rung);
  });

  // 4. Armored Front Winch Bumper, Red Recovery Hooks, Slatted Mesh Grille & Projector Round Lamps
  const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 0.34, 0.44)), armorMat);
  frontBumper.position.set(0, 1.48, -2.42);
  frontBumper.castShadow = true;
  chassisGroup.add(frontBumper);

  const winchDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 12)).rotateZ(Math.PI / 2),
    steelMat
  );
  winchDrum.position.set(0, 1.68, -2.44);
  chassisGroup.add(winchDrum);

  const hookGeo = trackGeo(new THREE.TorusGeometry(0.105, 0.03, 6, 12));
  [-0.64, 0.64].forEach((hx) => {
    const hook = new THREE.Mesh(hookGeo, jerryMat);
    hook.position.set(hx, 1.4, -2.64);
    chassisGroup.add(hook);
  });

  const stinger = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.56, 0.055, 8, 18, Math.PI)), armorMat);
  stinger.position.set(0, 1.62, -2.56);
  stinger.rotation.x = 0.28;
  chassisGroup.add(stinger);

  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.56, 0.12)), grilleMat);
  grille.position.set(0, 2.04, -2.32);
  chassisGroup.add(grille);

  const barGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.46, 0.16));
  [-0.42, -0.21, 0, 0.21, 0.42].forEach((gx) => {
    const bar = new THREE.Mesh(barGeo, steelMat);
    bar.position.set(gx, 2.04, -2.34);
    chassisGroup.add(bar);
  });

  const bezelGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.14, 16)).rotateX(Math.PI / 2);
  const headGeo = trackGeo(new THREE.CylinderGeometry(0.165, 0.165, 0.14, 16)).rotateX(Math.PI / 2);
  [-0.78, 0.78].forEach((hx) => {
    const bezel = new THREE.Mesh(bezelGeo, trimDarkMat);
    bezel.position.set(hx, 2.06, -2.32);
    chassisGroup.add(bezel);
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(hx, 2.06, -2.36);
    chassisGroup.add(hl);
    const marker = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.12)),
      hx < 0 ? amberLeftMat : amberRightMat
    );
    marker.position.set(hx + (hx > 0 ? 0.22 : -0.22), 1.9, -2.33);
    chassisGroup.add(marker);
  });

  // Rear bumper & multi-element taillights (brake + blinking amber + white reverse)
  const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.36, 0.3, 0.34)), armorMat);
  rearBumper.position.set(0, 1.46, 2.34);
  rearBumper.castShadow = true;
  chassisGroup.add(rearBumper);

  [-0.94, 0.94].forEach((tx) => {
    const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.48, 0.1)), trimDarkMat);
    bezel.position.set(tx, 2.04, 2.3);
    chassisGroup.add(bezel);
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.22, 0.12)), taillightMat);
    tl.position.set(tx, 2.12, 2.32);
    chassisGroup.add(tl);
    const amb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.2, 0.075, 0.12)),
      tx < 0 ? amberLeftMat : amberRightMat
    );
    amb.position.set(tx, 1.96, 2.32);
    chassisGroup.add(amb);
    const rev = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.08, 0.12)), reverseLampMat);
    rev.position.set(tx, 1.86, 2.32);
    chassisGroup.add(rev);
  });

  // 5. Raised Air Intake Snorkel
  const snorkelVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 1.32, 0.18)), trimDarkMat);
  snorkelVert.position.set(1.14, 2.94, -0.68);
  snorkelVert.rotation.x = -0.18;
  snorkelVert.castShadow = true;
  chassisGroup.add(snorkelVert);
  const snorkelHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.26)), trimDarkMat);
  snorkelHead.position.set(1.14, 3.62, -0.56);
  chassisGroup.add(snorkelHead);

  // 6. Safari Roof Rack, Cargo Box, Jerry Can, Amber Beacon Bar & Whip Antenna
  const rackBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.08, 2.28)), armorMat);
  rackBase.position.set(0, 3.48, 0.66);
  rackBase.castShadow = true;
  chassisGroup.add(rackBase);
  [-0.92, 0.92].forEach((rx) => {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.18, 2.28)), armorMat);
    rail.position.set(rx, 3.6, 0.66);
    chassisGroup.add(rail);
  });
  [-0.48, 1.8].forEach((rz) => {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.18, 0.08)), armorMat);
    rail.position.set(0, 3.6, rz);
    chassisGroup.add(rail);
  });

  const caseMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.28, 1.12)), accentMat);
  caseMesh.position.set(-0.36, 3.66, 0.98);
  caseMesh.castShadow = true;
  chassisGroup.add(caseMesh);

  const jerryCan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.42, 0.22)), jerryMat);
  jerryCan.position.set(0.54, 3.72, 1.38);
  jerryCan.castShadow = true;
  chassisGroup.add(jerryCan);

  const beaconBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.14, 0.18)), armorMat);
  beaconBar.position.set(0, 3.66, -0.46);
  chassisGroup.add(beaconBar);
  [-0.46, 0.46].forEach((bx) => {
    const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.08)), beaconMat);
    lens.position.set(bx, 3.66, -0.55);
    chassisGroup.add(lens);
  });
  const centerFlood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.09, 0.08)), headlightMat);
  centerFlood.position.set(0, 3.66, -0.55);
  chassisGroup.add(centerFlood);

  const whipPivot = new THREE.Group();
  whipPivot.position.set(-0.96, 3.48, 1.72);
  const whipRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.025, 1.45, 6)), steelMat);
  whipRod.position.y = 0.72;
  whipPivot.add(whipRod);
  const whipTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 6)), beaconMat);
  whipTip.position.y = 1.45;
  whipPivot.add(whipTip);
  chassisGroup.add(whipPivot);

  // 7. Chunky Lathe-Profile Trail Beadlock Wheels + Tailgate Spare Tire + Brakes
  const wheelRadius = 0.96;
  const tireWidth = 0.78;
  const rimR = 0.5;
  const tireGeo = trackGeo(createTireProfileGeo(wheelRadius, rimR, tireWidth, 26));

  // Rear mounted full-size spare tire
  const spareGroup = new THREE.Group();
  spareGroup.position.set(-0.14, 2.28, 2.5);
  spareGroup.rotation.y = Math.PI / 2;
  spareGroup.scale.setScalar(0.74);
  const spareTire = new THREE.Mesh(tireGeo, rubberMat);
  spareTire.castShadow = true;
  spareGroup.add(spareTire);
  populateAlloyRim(spareGroup, trackGeo, {
    sideSign: 1,
    rimR,
    tireWidth,
    spokeCount: 6,
    barrelMat: armorMat,
    spokeMat: armorMat,
    lipMat: accentMat,
    hubMat: steelMat,
    lugMat: steelMat,
    beadlockRing: true,
  });
  chassisGroup.add(spareGroup);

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
      barrelMat: armorMat,
      spokeMat: armorMat,
      lipMat: accentMat,
      hubMat: steelMat,
      lugMat: steelMat,
      beadlockRing: true,
    });

    return { pivot, spinner };
  };

  const fl = buildWheel(-1.54, -1.68);
  const fr = buildWheel(1.54, -1.68);
  const rl = buildWheel(-1.54, 1.68);
  const rr = buildWheel(1.54, 1.68);

  // 8. Soft radial contact shadow decal beneath crawler
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(5.0, 6.2));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.05, 0);
  root.add(contactShadow);

  const cockpit = createCockpitRig('crawler', startColor.accentHex, startColor.hex);
  chassisGroup.add(cockpit.group);

  let nightMode = false;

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
    halfTrack: 1.54,
    halfWheelbase: 1.68,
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
      nightMode = isNight;
      headlightMat.emissiveIntensity = isNight ? 2.6 : 0.95;
      taillightMat.emissiveIntensity = isNight ? 1.6 : 0.72;
      beaconMat.emissiveIntensity = isNight ? 2.2 : 1.0;
      amberLeftMat.emissiveIntensity = isNight ? 0.55 : 0.22;
      amberRightMat.emissiveIntensity = isNight ? 0.55 : 0.22;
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
    updateExtras: (elapsed: number, speed: number) => {
      whipPivot.rotation.x = Math.min(0.45, Math.abs(speed) * 0.015) + Math.sin(elapsed * 5.2) * 0.05;
      whipPivot.rotation.z = Math.sin(elapsed * 3.8) * 0.04;
      const base = nightMode ? 1.45 : 0.75;
      const amp = nightMode ? 1.25 : 0.85;
      beaconMat.emissiveIntensity = base + Math.max(0, Math.sin(elapsed * 4.5)) * amp;
    },
    dispose: () => {
      cockpit.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}
