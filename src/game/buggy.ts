import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import { TRUCK_COLORS, type TruckColorId } from './types';
import { applyFresnelRimLight } from './optics';

/**
 * Builds a composite open-wheel Baja Dune Buggy / Sand Rail matching MonsterTruckRig.
 */
export function createDuneBuggy(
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
        normalScale: new THREE.Vector2(0.15, 0.15),
        roughnessMap: textures.carPaintRoughnessMap,
        aoMap: textures.carPaintAOMap,
        aoMapIntensity: 0.38,
        roughness: 1.0,
        metalness: 0.24,
        clearcoat: 0.34,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.45,
      }),
      { color: 0xfff8eb, intensity: 0.2, power: 3.9, skyMix: 0.38, cacheKey: 'veh_paint' }
    )
  );

  const accentMat = trackMat(
    applyFresnelRimLight(
      new THREE.MeshStandardMaterial({
        color: startColor.accentHex,
        map: textures.carPaintNoiseMap,
        normalMap: textures.chassisNormalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughnessMap: textures.carPaintRoughnessMap,
        aoMap: textures.carPaintAOMap,
        aoMapIntensity: 0.38,
        roughness: 1.0,
        metalness: 0.3,
        envMapIntensity: 0.45,
      }),
      { color: 0xfef3c7, intensity: 0.16, power: 4.0, skyMix: 0.35, cacheKey: 'veh_accent' }
    )
  );

  const cageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x242b34,
      map: textures.chassisNoiseMap,
      normalMap: textures.chassisNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: textures.chassisRoughnessMap,
      aoMap: textures.chassisAOMap,
      aoMapIntensity: 0.65,
      roughness: 1.0,
      metalness: 0.48,
      envMapIntensity: 0.42,
    })
  );

  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      map: textures.chassisNoiseMap,
      normalMap: textures.chassisNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: textures.chassisRoughnessMap,
      aoMap: textures.chassisAOMap,
      aoMapIntensity: 0.65,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.28,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.32,
      metalness: 0.85,
      envMapIntensity: 0.5,
    })
  );

  const rubberMat = trackMat(
    applyFresnelRimLight(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c20,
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
    )
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffe49e,
      emissiveIntensity: 1.0,
      roughness: 0.18,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff2a2a,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    })
  );

  // 1. Low-slung aluminum belly pan & perimeter frame
  const bellyGeo = trackGeo(new THREE.BoxGeometry(1.52, 0.2, 3.85));
  const bellyMesh = new THREE.Mesh(bellyGeo, chromeMat);
  bellyMesh.position.set(0, 0.78, 0.05);
  bellyMesh.castShadow = true;
  bellyMesh.receiveShadow = true;
  chassisGroup.add(bellyMesh);

  const noseSkidGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.95));
  const noseSkid = new THREE.Mesh(noseSkidGeo, chromeMat);
  noseSkid.position.set(0, 0.88, -2.02);
  noseSkid.rotation.x = 0.42;
  chassisGroup.add(noseSkid);

  // 2. Sculpted beveled racing nose hood & side pods (ExtrudeGeometry)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.12, 0.92); // Low nose tip
  sideShape.lineTo(-1.35, 1.38); // Swept front hood
  sideShape.lineTo(-0.55, 1.46); // Cowl base
  sideShape.lineTo(0.85, 1.32); // Low waist along cockpit
  sideShape.lineTo(1.88, 1.56); // Rear engine deck rise
  sideShape.lineTo(2.04, 1.05); // Tail cutout
  sideShape.lineTo(1.42, 0.84);
  sideShape.lineTo(-2.12, 0.92);

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.46,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 2,
    })
  );
  bodyExtrude.translate(0, 0, -0.73);
  bodyExtrude.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Side aero intake pods (distinct dune-buggy silhouette)
  const podGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.42, 1.85));
  [-0.92, 0.92].forEach((px) => {
    const pod = new THREE.Mesh(podGeo, accentMat);
    pod.position.set(px, 1.08, 0.16);
    pod.castShadow = true;
    chassisGroup.add(pod);
  });

  // Racing hood stripe
  const hoodStripeGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.08, 1.38));
  const hoodStripe = new THREE.Mesh(hoodStripeGeo, accentMat);
  hoodStripe.position.set(0, 1.36, -1.32);
  hoodStripe.rotation.x = 0.25;
  chassisGroup.add(hoodStripe);

  // 3. Tubular Open-Cockpit Roll Cage (TubeGeometry)
  const cageRailOffset = 0.72;
  [-cageRailOffset, cageRailOffset].forEach((sx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.75, 1.28, -1.25), // Front shock tower
      new THREE.Vector3(sx, 1.46, -0.58), // A-pillar base
      new THREE.Vector3(sx * 0.9, 2.26, -0.05), // Roof front
      new THREE.Vector3(sx * 0.9, 2.24, 0.78), // Roof rear
      new THREE.Vector3(sx * 0.85, 1.46, 1.56), // Rear engine brace
    ]);
    const railGeo = trackGeo(new THREE.TubeGeometry(curve, 20, 0.068, 8, false));
    const rail = new THREE.Mesh(railGeo, cageMat);
    rail.castShadow = true;
    chassisGroup.add(rail);
  });

  // Cross-braces & roof panel
  const crossBarGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 1.36, 8));
  crossBarGeo.rotateZ(Math.PI / 2);
  [
    [0, 2.25, -0.05],
    [0, 2.24, 0.78],
    [0, 1.52, -0.62],
    [0, 1.62, 1.52],
  ].forEach(([cx, cy, cz]) => {
    const bar = new THREE.Mesh(crossBarGeo, cageMat);
    bar.position.set(cx, cy, cz);
    bar.castShadow = true;
    chassisGroup.add(bar);
  });

  // Sleek painted roof sun-visor scoop
  const roofGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.08, 0.94));
  const roofPanel = new THREE.Mesh(roofGeo, paintMat);
  roofPanel.position.set(0, 2.29, 0.36);
  roofPanel.castShadow = true;
  chassisGroup.add(roofPanel);

  // 4. Open Cockpit Interior: Dual Racing Bucket Seats + Steering Wheel
  const seatBaseGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.48));
  const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.74, 0.14));
  [-0.36, 0.36].forEach((sx) => {
    const base = new THREE.Mesh(seatBaseGeo, seatMat);
    base.position.set(sx, 1.0, 0.16);
    chassisGroup.add(base);

    const back = new THREE.Mesh(seatBackGeo, seatMat);
    back.position.set(sx, 1.38, 0.42);
    back.rotation.x = -0.22;
    back.castShadow = true;
    chassisGroup.add(back);

    const headrest = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.14)),
      accentMat
    );
    headrest.position.set(sx, 1.78, 0.5);
    headrest.rotation.x = -0.22;
    chassisGroup.add(headrest);
  });

  // Steering wheel & column
  const colGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8));
  colGeo.rotateX(Math.PI / 2 - 0.32);
  const col = new THREE.Mesh(colGeo, cageMat);
  col.position.set(-0.36, 1.38, -0.34);
  chassisGroup.add(col);

  const steerGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.028, 8, 16));
  const steerWheel = new THREE.Mesh(steerGeo, seatMat);
  steerWheel.position.set(-0.36, 1.46, -0.14);
  steerWheel.rotation.x = -0.32;
  chassisGroup.add(steerWheel);

  // 5. Exposed Mid-Rear Engine Block, Chrome Exhaust & Rear Wing
  const engineBlockGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.52, 0.88));
  const engineBlock = new THREE.Mesh(engineBlockGeo, cageMat);
  engineBlock.position.set(0, 1.36, 1.36);
  engineBlock.castShadow = true;
  chassisGroup.add(engineBlock);

  const valveGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.72));
  [-0.32, 0.32].forEach((vx) => {
    const valve = new THREE.Mesh(valveGeo, paintMat);
    valve.position.set(vx, 1.56, 1.36);
    valve.rotation.z = vx > 0 ? -0.45 : 0.45;
    chassisGroup.add(valve);
  });

  const filterGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 14));
  const airFilter = new THREE.Mesh(filterGeo, chromeMat);
  airFilter.position.set(0, 1.72, 1.24);
  chassisGroup.add(airFilter);

  // Twin upswept exhaust stingers
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.08, 0.96, 10));
  [-0.44, 0.44].forEach((ex) => {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(ex, 1.58, 1.98);
    pipe.rotation.x = 0.78;
    pipe.castShadow = true;
    chassisGroup.add(pipe);
  });

  // High-mount Rear Wing Spoiler
  const wingStrutGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.78, 0.28));
  [-0.56, 0.56].forEach((wx) => {
    const strut = new THREE.Mesh(wingStrutGeo, cageMat);
    strut.position.set(wx, 1.92, 1.82);
    strut.rotation.x = 0.18;
    strut.castShadow = true;
    chassisGroup.add(strut);
  });

  const wingBladeGeo = trackGeo(new THREE.BoxGeometry(1.98, 0.08, 0.48));
  const wingBlade = new THREE.Mesh(wingBladeGeo, paintMat);
  wingBlade.position.set(0, 2.34, 1.92);
  wingBlade.rotation.x = 0.18;
  wingBlade.castShadow = true;
  chassisGroup.add(wingBlade);

  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.58));
  [-1.0, 1.0].forEach((ex) => {
    const ep = new THREE.Mesh(endplateGeo, accentMat);
    ep.position.set(ex, 2.34, 1.92);
    chassisGroup.add(ep);
  });

  // 6. Long-Travel Suspension A-Arms & Coilover Struts
  const armGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.09, 0.2));
  const strutGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.82, 10));
  const cornerSpecs: [number, number][] = [
    [-1.12, -1.68],
    [1.12, -1.68],
    [-1.12, 1.62],
    [1.12, 1.62],
  ];
  cornerSpecs.forEach(([sx, sz]) => {
    const arm = new THREE.Mesh(armGeo, cageMat);
    arm.position.set(sx, 0.78, sz);
    chassisGroup.add(arm);

    const strut = new THREE.Mesh(strutGeo, accentMat);
    strut.position.set(sx * 0.88, 1.15, sz);
    strut.rotation.z = sx > 0 ? 0.38 : -0.38;
    chassisGroup.add(strut);
  });

  // 7. Desert LED Light Bar, Twin Rally Lamps & Rear Brake Bar
  const lightBarBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.18)),
    cageMat
  );
  lightBarBody.position.set(0, 2.36, -0.14);
  chassisGroup.add(lightBarBody);

  const lightBarLens = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.08, 0.09, 0.06)),
    headlightMat
  );
  lightBarLens.position.set(0, 2.36, -0.23);
  chassisGroup.add(lightBarLens);

  const rallyLampGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12));
  rallyLampGeo.rotateX(Math.PI / 2);
  [-0.48, 0.48].forEach((hx) => {
    const lamp = new THREE.Mesh(rallyLampGeo, headlightMat);
    lamp.position.set(hx, 1.12, -2.06);
    chassisGroup.add(lamp);
  });

  const rearBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.24, 0.12, 0.08)),
    taillightMat
  );
  rearBar.position.set(0, 1.56, 2.02);
  chassisGroup.add(rearBar);

  // 8. Flexible Desert Safety Whip Antenna & Fluttering Pennant
  const whipGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.028, 2.35, 6));
  const whip = new THREE.Mesh(whipGeo, chromeMat);
  whip.position.set(0.76, 2.65, 1.62);
  whip.rotation.x = 0.08;
  chassisGroup.add(whip);

  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0.22);
  flagShape.lineTo(0.68, 0);
  flagShape.lineTo(0, -0.22);
  flagShape.closePath();
  const flagGeo = trackGeo(new THREE.ShapeGeometry(flagShape));
  flagGeo.rotateY(Math.PI / 2);
  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: startColor.accentHex,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.76, 3.6, 1.72);
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagPivot.add(flagMesh);
  chassisGroup.add(flagPivot);

  // 9. Staggered Open-Wheel Baja Beadlock Tires (narrower front, chunky wide rear!)
  const wheelRadius = 0.78;
  const frontTireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.52, 22));
  frontTireGeo.rotateZ(Math.PI / 2);
  const rearTireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.82, 22));
  rearTireGeo.rotateZ(Math.PI / 2);

  const frontRimGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.56, 16));
  frontRimGeo.rotateZ(Math.PI / 2);
  const rearRimGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.86, 16));
  rearRimGeo.rotateZ(Math.PI / 2);

  const beadRingGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.045, 6, 18));
  beadRingGeo.rotateY(Math.PI / 2);

  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 10));
  hubGeo.rotateZ(Math.PI / 2);

  const buildWheel = (
    x: number,
    z: number,
    isRear: boolean
  ): { pivot: THREE.Group; spinner: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius, z);
    root.add(pivot);

    const spinner = new THREE.Group();
    pivot.add(spinner);

    const tire = new THREE.Mesh(isRear ? rearTireGeo : frontTireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinner.add(tire);

    const rim = new THREE.Mesh(isRear ? rearRimGeo : frontRimGeo, cageMat);
    spinner.add(rim);

    const beadOffset = (isRear ? 0.43 : 0.28) * (x > 0 ? 1 : -1);
    const ring = new THREE.Mesh(beadRingGeo, accentMat);
    ring.position.x = beadOffset;
    spinner.add(ring);

    const hub = new THREE.Mesh(hubGeo, chromeMat);
    hub.scale.y = 1;
    hub.scale.z = 1;
    hub.scale.x = isRear ? 1.0 : 0.68;
    spinner.add(hub);

    return { pivot, spinner };
  };

  const fl = buildWheel(-1.56, -1.68, false);
  const fr = buildWheel(1.56, -1.68, false);
  const rl = buildWheel(-1.68, 1.62, true);
  const rr = buildWheel(1.68, 1.62, true);

  // 10. Soft radial contact shadow decal beneath buggy
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(4.8, 5.8));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.05, 0);
  root.add(contactShadow);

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
    halfTrack: 1.62,
    halfWheelbase: 1.65,
    setPaintColor: (colorId: TruckColorId) => {
      const found = TRUCK_COLORS.find((c) => c.id === colorId);
      if (!found) return;
      paintMat.color.set(found.hex);
      accentMat.color.set(found.accentHex);
      flagMat.color.set(found.accentHex);
    },
    setLightsNightMode: (isNight: boolean) => {
      headlightMat.emissiveIntensity = isNight ? 2.8 : 1.0;
      taillightMat.emissiveIntensity = isNight ? 1.8 : 0.85;
    },
    updateExtras: (elapsed: number, speed: number) => {
      // Flutter whip flag faster as buggy speeds up
      const flutter = Math.sin(elapsed * (6 + Math.abs(speed) * 0.45)) * (0.14 + Math.min(0.28, Math.abs(speed) * 0.01));
      flagPivot.rotation.y = flutter;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
