import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import { TRUCK_COLORS, type TruckColorId } from './types';
import { applyFresnelRimLight } from './optics';

/**
 * Builds a boxy expedition Rock Crawler SUV with snorkel, winch bumper,
 * safari roof rack, rear spare tire, amber roof beacons, and beadlock trail wheels.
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

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const startColor = TRUCK_COLORS.find((c) => c.id === initialColorId) ?? TRUCK_COLORS[0];

  const paintMat = trackMat(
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
    )
  );

  const accentMat = trackMat(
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
    )
  );

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22272e,
      map: textures.chassisNoiseMap,
      normalMap: textures.chassisNormalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: textures.chassisRoughnessMap,
      aoMap: textures.chassisAOMap,
      aoMapIntensity: 0.65,
      roughness: 1.0,
      metalness: 0.18,
      envMapIntensity: 0.36,
    })
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.34,
      metalness: 0.8,
      envMapIntensity: 0.48,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f1d28,
      roughness: 0.24,
      metalness: 0.1,
      clearcoat: 0.32,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.36,
      opacity: 0.9,
      transparent: true,
    })
  );

  const rubberMat = trackMat(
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
    )
  );

  const jerryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.45,
      metalness: 0.18,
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

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.72,
      roughness: 0.24,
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

  // 1. Box-section ladder frame, heavy differential axles & rock sliders
  const frameGeo = trackGeo(new THREE.BoxGeometry(1.62, 0.34, 4.45));
  const frameMesh = new THREE.Mesh(frameGeo, armorMat);
  frameMesh.position.set(0, 1.24, 0);
  frameMesh.castShadow = true;
  chassisGroup.add(frameMesh);

  const skidGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.14, 3.8));
  const skidMesh = new THREE.Mesh(skidGeo, steelMat);
  skidMesh.position.set(0, 1.04, -0.05);
  chassisGroup.add(skidMesh);

  // Heavy solid portal axles + diffs
  const axleGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 3.12, 12));
  axleGeo.rotateZ(Math.PI / 2);
  [-1.72, 1.72].forEach((az) => {
    const axle = new THREE.Mesh(axleGeo, armorMat);
    axle.position.set(0, 0.98, az);
    axle.castShadow = true;
    chassisGroup.add(axle);

    const diff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.27, 10, 8)), steelMat);
    diff.position.set(0, 0.98, az);
    chassisGroup.add(diff);
  });

  // High-clearance angled coilover shocks
  const coilGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.84, 10));
  [
    [-0.92, 1.68],
    [0.92, 1.68],
    [-0.92, -1.68],
    [0.92, -1.68],
  ].forEach(([sx, sz]) => {
    const coil = new THREE.Mesh(coilGeo, accentMat);
    coil.position.set(sx, 1.38, sz);
    coil.rotation.z = sx > 0 ? 0.18 : -0.18;
    chassisGroup.add(coil);
  });

  // Armored side rock sliders
  const sliderGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.14, 2.38));
  [-1.18, 1.18].forEach((sx) => {
    const slider = new THREE.Mesh(sliderGeo, armorMat);
    slider.position.set(sx, 1.28, 0);
    slider.castShadow = true;
    chassisGroup.add(slider);
  });

  // 2. Iconic boxy overland SUV silhouette (ExtrudeGeometry)
  const suvShape = new THREE.Shape();
  suvShape.moveTo(-2.24, 1.38);
  suvShape.lineTo(-2.24, 2.22); // Vertical utilitarian nose
  suvShape.lineTo(-2.06, 2.36); // Flat hood edge
  suvShape.lineTo(-0.82, 2.38); // Long hood
  suvShape.lineTo(-0.56, 3.36); // Steep windshield
  suvShape.lineTo(1.94, 3.36); // Flat expedition roofline
  suvShape.lineTo(2.18, 2.32); // Slightly sloped rear pillar
  suvShape.lineTo(2.22, 1.44);
  suvShape.lineTo(1.65, 1.38);
  suvShape.lineTo(-2.24, 1.38);

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(suvShape, {
      depth: 2.02,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 2,
    })
  );
  bodyExtrude.translate(0, 0, -1.01);
  bodyExtrude.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Contrasting black expedition lower body cladding & flared fenders
  const claddingGeo = trackGeo(new THREE.BoxGeometry(2.26, 0.3, 4.18));
  const cladding = new THREE.Mesh(claddingGeo, armorMat);
  cladding.position.set(0, 1.54, 0.0);
  chassisGroup.add(cladding);

  const flareGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.34, 1.38));
  [
    [-1.16, 1.72, -1.68],
    [1.16, 1.72, -1.68],
    [-1.16, 1.72, 1.68],
    [1.16, 1.72, 1.68],
  ].forEach(([fx, fy, fz]) => {
    const flare = new THREE.Mesh(flareGeo, armorMat);
    flare.position.set(fx, fy, fz);
    flare.castShadow = true;
    chassisGroup.add(flare);
  });

  // Side accent trim stripe
  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.14, 4.16)), accentMat);
  stripe.position.set(0, 2.02, 0.0);
  chassisGroup.add(stripe);

  // Matte black hood blackout decal
  const hoodPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.05, 1.06)), armorMat);
  hoodPad.position.set(0, 2.46, -1.48);
  chassisGroup.add(hoodPad);

  // 3. Tinted SUV windows (windshield, side cabin panes, rear glass)
  const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.82, 0.1)), glassMat);
  ws.position.set(0, 2.86, -0.72);
  ws.rotation.x = -0.26;
  chassisGroup.add(ws);

  const frontSideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.64, 1.04)), glassMat);
  frontSideWin.position.set(0, 2.86, 0.18);
  chassisGroup.add(frontSideWin);

  const rearSideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.64, 0.96)), glassMat);
  rearSideWin.position.set(0, 2.86, 1.38);
  chassisGroup.add(rearSideWin);

  const rearWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.72, 0.1)), glassMat);
  rearWin.position.set(0, 2.86, 2.12);
  rearWin.rotation.x = 0.22;
  chassisGroup.add(rearWin);

  // 4. Armored Front Winch Bumper, Red Recovery Hooks, Grille & Round Trail Lamps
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

  const hookGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.032, 6, 12));
  [-0.64, 0.64].forEach((hx) => {
    const hook = new THREE.Mesh(hookGeo, jerryMat);
    hook.position.set(hx, 1.4, -2.64);
    chassisGroup.add(hook);
  });

  const stinger = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.56, 0.055, 8, 18, Math.PI)),
    armorMat
  );
  stinger.position.set(0, 1.62, -2.56);
  stinger.rotation.x = 0.28;
  chassisGroup.add(stinger);

  // Slatted front grille + classic round headlights
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.56, 0.14)), armorMat);
  grille.position.set(0, 2.04, -2.32);
  chassisGroup.add(grille);

  const barGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.44, 0.18));
  [-0.42, -0.21, 0, 0.21, 0.42].forEach((gx) => {
    const bar = new THREE.Mesh(barGeo, steelMat);
    bar.position.set(gx, 2.04, -2.34);
    chassisGroup.add(bar);
  });

  const headGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14));
  headGeo.rotateX(Math.PI / 2);
  [-0.78, 0.78].forEach((hx) => {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(hx, 2.06, -2.34);
    chassisGroup.add(hl);
  });

  // Rear bumper & blocky tail lights
  const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.36, 0.3, 0.34)), armorMat);
  rearBumper.position.set(0, 1.46, 2.34);
  rearBumper.castShadow = true;
  chassisGroup.add(rearBumper);

  const tailGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.42, 0.12));
  [-0.94, 0.94].forEach((tx) => {
    const tl = new THREE.Mesh(tailGeo, taillightMat);
    tl.position.set(tx, 2.04, 2.31);
    chassisGroup.add(tl);
  });

  // 5. Raised Air Intake Snorkel (passenger side)
  const snorkelVert = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.32, 0.18)), armorMat);
  snorkelVert.position.set(1.14, 2.94, -0.68);
  snorkelVert.rotation.x = -0.18;
  snorkelVert.castShadow = true;
  chassisGroup.add(snorkelVert);

  const snorkelHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.26)), armorMat);
  snorkelHead.position.set(1.14, 3.62, -0.56);
  chassisGroup.add(snorkelHead);

  // 6. Safari Roof Rack, Cargo Box, Jerry Can, Amber Beacon Bar & Whip Antenna
  const rackBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.08, 2.28)), armorMat);
  rackBase.position.set(0, 3.48, 0.66);
  rackBase.castShadow = true;
  chassisGroup.add(rackBase);

  const rackSideGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.18, 2.28));
  [-0.92, 0.92].forEach((rx) => {
    const rail = new THREE.Mesh(rackSideGeo, armorMat);
    rail.position.set(rx, 3.6, 0.66);
    chassisGroup.add(rail);
  });

  const rackEndGeo = trackGeo(new THREE.BoxGeometry(1.88, 0.18, 0.08));
  [-0.48, 1.8].forEach((rz) => {
    const rail = new THREE.Mesh(rackEndGeo, armorMat);
    rail.position.set(0, 3.6, rz);
    chassisGroup.add(rail);
  });

  // Roof expedition gear: Pelican storage case + red fuel jerry can
  const caseMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.28, 1.12)), accentMat);
  caseMesh.position.set(-0.36, 3.66, 0.98);
  caseMesh.castShadow = true;
  chassisGroup.add(caseMesh);

  const jerryCan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.42, 0.22)), jerryMat);
  jerryCan.position.set(0.54, 3.72, 1.38);
  jerryCan.castShadow = true;
  chassisGroup.add(jerryCan);

  // Amber front safari light / beacon bar
  const beaconBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.14, 0.18)), armorMat);
  beaconBar.position.set(0, 3.66, -0.46);
  chassisGroup.add(beaconBar);

  const beaconLensL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.08)), beaconMat);
  beaconLensL.position.set(-0.46, 3.66, -0.55);
  chassisGroup.add(beaconLensL);

  const beaconLensR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.08)), beaconMat);
  beaconLensR.position.set(0.46, 3.66, -0.55);
  chassisGroup.add(beaconLensR);

  const centerFlood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.09, 0.08)), headlightMat);
  centerFlood.position.set(0, 3.66, -0.55);
  chassisGroup.add(centerFlood);

  // Flexible radio whip antenna
  const whipPivot = new THREE.Group();
  whipPivot.position.set(-0.96, 3.48, 1.72);
  const whipRod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.015, 0.025, 1.45, 6)),
    steelMat
  );
  whipRod.position.y = 0.72;
  whipPivot.add(whipRod);
  const whipTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 6)), beaconMat);
  whipTip.position.y = 1.45;
  whipPivot.add(whipTip);
  chassisGroup.add(whipPivot);

  // 7. Chunky Deep-Tread Rock Crawler Beadlock Wheels + Rear Tailgate Spare Tire
  const wheelRadius = 0.96;
  const tireWidth = 0.78;
  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, 24));
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, tireWidth + 0.04, 16));
  rimGeo.rotateZ(Math.PI / 2);

  const beadRingGeo = trackGeo(new THREE.TorusGeometry(0.5, 0.055, 6, 18));
  beadRingGeo.rotateY(Math.PI / 2);

  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.2, tireWidth + 0.12, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const lugGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, tireWidth + 0.1, 6));
  lugGeo.rotateZ(Math.PI / 2);

  // Rear mounted full-size spare tire
  const spareGroup = new THREE.Group();
  spareGroup.position.set(0, 2.28, 2.52);
  spareGroup.rotation.y = Math.PI / 2;
  const spareTire = new THREE.Mesh(tireGeo, rubberMat);
  spareTire.scale.setScalar(0.76);
  spareTire.castShadow = true;
  spareGroup.add(spareTire);
  const spareRim = new THREE.Mesh(rimGeo, armorMat);
  spareRim.scale.setScalar(0.76);
  spareGroup.add(spareRim);
  const spareRing = new THREE.Mesh(beadRingGeo, accentMat);
  spareRing.scale.setScalar(0.76);
  spareRing.position.x = 0.31;
  spareGroup.add(spareRing);
  chassisGroup.add(spareGroup);

  const buildWheel = (x: number, z: number): { pivot: THREE.Group; spinner: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius, z);
    root.add(pivot);

    const spinner = new THREE.Group();
    pivot.add(spinner);

    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinner.add(tire);

    const rim = new THREE.Mesh(rimGeo, armorMat);
    spinner.add(rim);

    const ring = new THREE.Mesh(beadRingGeo, accentMat);
    ring.position.x = (tireWidth * 0.52) * (x > 0 ? 1 : -1);
    spinner.add(ring);

    const hub = new THREE.Mesh(hubGeo, steelMat);
    spinner.add(hub);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, steelMat);
      lug.position.set(0, Math.cos(a) * 0.34, Math.sin(a) * 0.34);
      spinner.add(lug);
    }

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
    setPaintColor: (colorId: TruckColorId) => {
      const found = TRUCK_COLORS.find((c) => c.id === colorId);
      if (!found) return;
      paintMat.color.set(found.hex);
      accentMat.color.set(found.accentHex);
    },
    setLightsNightMode: (isNight: boolean) => {
      nightMode = isNight;
      headlightMat.emissiveIntensity = isNight ? 2.6 : 0.95;
      taillightMat.emissiveIntensity = isNight ? 1.6 : 0.72;
      beaconMat.emissiveIntensity = isNight ? 2.2 : 1.0;
    },
    updateExtras: (elapsed: number, speed: number) => {
      // Gentle radio whip sway proportional to speed
      whipPivot.rotation.x = Math.min(0.45, Math.abs(speed) * 0.015) + Math.sin(elapsed * 5.2) * 0.05;
      whipPivot.rotation.z = Math.sin(elapsed * 3.8) * 0.04;
      // Subtle alternating amber roof beacon pulse
      const base = nightMode ? 1.45 : 0.75;
      const amp = nightMode ? 1.25 : 0.85;
      beaconMat.emissiveIntensity = base + Math.max(0, Math.sin(elapsed * 4.5)) * amp;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
