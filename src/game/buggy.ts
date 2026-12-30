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
  addLicensePlates,
  addSideMirrors,
  createBrakeRotorTexture,
  createCoilSpringGeo,
  createTireProfileGeo,
  populateAlloyRim,
} from './carParts';

/**
 * Builds a realistic composite open-wheel Baja Dune Buggy / Sand Rail matching MonsterTruckRig.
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
      ),
      { heightStart: 0.72, heightEnd: 1.85, maxStrength: 0.8, cacheKey: 'bug_paint' }
    )
  );

  const accentMat = trackMat(
    applyBiomeDirtShader(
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
      ),
      { heightStart: 0.72, heightEnd: 1.85, maxStrength: 0.72, cacheKey: 'bug_accent' }
    )
  );

  const cageMat = trackMat(
    applyBiomeDirtShader(
      new THREE.MeshStandardMaterial({
        color: 0x222933,
        map: textures.chassisNoiseMap,
        normalMap: textures.chassisNormalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: textures.chassisRoughnessMap,
        aoMap: textures.chassisAOMap,
        aoMapIntensity: 0.65,
        roughness: 1.0,
        metalness: 0.48,
        envMapIntensity: 0.42,
      }),
      { heightStart: 0.7, heightEnd: 2.0, maxStrength: 0.55, cacheKey: 'bug_cage' }
    )
  );

  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d22,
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
      roughness: 0.3,
      metalness: 0.85,
      envMapIntensity: 0.5,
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
      ),
      { fullHeight: true, maxStrength: 0.84, cacheKey: 'bug_tire' }
    )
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
      color: 0xf97316,
      roughness: 0.36,
      metalness: 0.32,
    })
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
  const reverseLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.12,
      roughness: 0.22,
    })
  );

  const dashScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.5,
      roughness: 0.22,
    })
  );

  // 1. Low-slung aluminum belly pan & perimeter frame
  const bellyMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.18, 3.85)), chromeMat);
  bellyMesh.position.set(0, 0.78, 0.05);
  bellyMesh.castShadow = true;
  bellyMesh.receiveShadow = true;
  chassisGroup.add(bellyMesh);

  const noseSkid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.12, 0.96)), chromeMat);
  noseSkid.position.set(0, 0.88, -2.02);
  noseSkid.rotation.x = 0.42;
  chassisGroup.add(noseSkid);

  // 2. Sculpted beveled racing nose hood & side pods (ExtrudeGeometry)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-2.12, 0.92);
  sideShape.lineTo(-1.35, 1.38);
  sideShape.lineTo(-0.55, 1.46);
  sideShape.lineTo(0.85, 1.32);
  sideShape.lineTo(1.88, 1.56);
  sideShape.lineTo(2.04, 1.05);
  sideShape.lineTo(1.42, 0.84);
  sideShape.closePath();

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(sideShape, {
      depth: 1.44,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 3,
    })
  );
  bodyExtrude.translate(0, 0, -0.72);
  bodyExtrude.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Sculpted side aero intake pods with dark mesh vents
  [-0.92, 0.92].forEach((px) => {
    const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.4, 1.85)), accentMat);
    pod.position.set(px, 1.08, 0.16);
    pod.castShadow = true;
    chassisGroup.add(pod);
    const intake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.12)), seatMat);
    intake.position.set(px, 1.08, -0.76);
    chassisGroup.add(intake);
  });

  // Hood stripe + recessed scoop louver
  const hoodStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.06, 1.38)), accentMat);
  hoodStripe.position.set(0, 1.36, -1.32);
  hoodStripe.rotation.x = 0.25;
  chassisGroup.add(hoodStripe);

  // 3. Tubular Open-Cockpit Roll Cage (TubeGeometry) + side nerf bars
  [-0.72, 0.72].forEach((sx) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.74, 1.24, -1.28),
      new THREE.Vector3(sx, 1.46, -0.58),
      new THREE.Vector3(sx * 0.9, 2.26, -0.05),
      new THREE.Vector3(sx * 0.9, 2.24, 0.78),
      new THREE.Vector3(sx * 0.85, 1.46, 1.56),
    ]);
    const rail = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 22, 0.064, 8, false)), cageMat);
    rail.castShadow = true;
    chassisGroup.add(rail);

    // Diagonal side door intrusion bar
    const doorBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.15, 8)), cageMat);
    doorBar.position.set(sx * 0.98, 1.36, 0.16);
    doorBar.rotation.x = Math.PI / 2 - 0.18;
    chassisGroup.add(doorBar);
  });

  const crossBarGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.36, 8));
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

  // Painted roof panel with aero ridges
  const roofPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.075, 0.94)), paintMat);
  roofPanel.position.set(0, 2.29, 0.36);
  roofPanel.castShadow = true;
  chassisGroup.add(roofPanel);

  // Side aero mirrors & license plate
  addSideMirrors(chassisGroup, trackGeo, cageMat, cageMat, mirrorGlassMat, {
    x: 0.76,
    y: 1.58,
    z: -0.44,
    scale: 0.85,
  });
  addLicensePlates(
    chassisGroup,
    trackGeo,
    trackMat,
    cageMat,
    'BAJA-07',
    {
      frontZ: -2.18,
      frontY: 0.96,
      rearZ: 2.08,
      rearY: 1.38,
      width: 0.46,
      height: 0.2,
      stripeHex: '#ea580c',
    },
    trackTex
  );

  // 4. Detailed Open Cockpit: Bucket Seats w/ Bolsters & Harness, Dash Console, Steering Wheel, Shifter
  const seatBaseGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.48));
  const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.74, 0.12));
  const harnessGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.62, 0.04));
  [-0.36, 0.36].forEach((sx) => {
    const base = new THREE.Mesh(seatBaseGeo, seatMat);
    base.position.set(sx, 1.0, 0.16);
    chassisGroup.add(base);

    const back = new THREE.Mesh(seatBackGeo, seatMat);
    back.position.set(sx, 1.38, 0.42);
    back.rotation.x = -0.22;
    back.castShadow = true;
    chassisGroup.add(back);

    const headrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.13)), accentMat);
    headrest.position.set(sx, 1.78, 0.5);
    headrest.rotation.x = -0.22;
    chassisGroup.add(headrest);

    [-0.1, 0.1].forEach((hx) => {
      const strap = new THREE.Mesh(harnessGeo, accentMat);
      strap.position.set(sx + hx, 1.42, 0.35);
      strap.rotation.x = -0.22;
      chassisGroup.add(strap);
    });
  });

  // Dashboard cowl + glowing telemetry screen + center shifter
  const dash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.2, 0.34)), seatMat);
  dash.position.set(0, 1.44, -0.5);
  chassisGroup.add(dash);
  const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.04)), dashScreenMat);
  screen.position.set(-0.36, 1.48, -0.32);
  screen.rotation.x = -0.28;
  chassisGroup.add(screen);

  const shifterRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8)), chromeMat);
  shifterRod.position.set(0, 1.24, -0.02);
  chassisGroup.add(shifterRod);
  const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 8)), accentMat);
  knob.position.set(0, 1.44, -0.02);
  chassisGroup.add(knob);

  const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.44, 8)).rotateX(Math.PI / 2 - 0.32), cageMat);
  col.position.set(-0.36, 1.38, -0.34);
  chassisGroup.add(col);
  const steerWheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.155, 0.026, 8, 18)), seatMat);
  steerWheel.position.set(-0.36, 1.46, -0.14);
  steerWheel.rotation.x = -0.32;
  chassisGroup.add(steerWheel);

  // 5. Exposed Mid-Rear V-Engine with Finned Heads, Velocity Stacks, Exhaust Headers & Wing
  const engineBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.5, 0.9)), cageMat);
  engineBlock.position.set(0, 1.36, 1.36);
  engineBlock.castShadow = true;
  chassisGroup.add(engineBlock);

  [-0.32, 0.32].forEach((vx) => {
    const valve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.74)), paintMat);
    valve.position.set(vx, 1.56, 1.36);
    valve.rotation.z = vx > 0 ? -0.45 : 0.45;
    chassisGroup.add(valve);
  });

  // Twin velocity-stack intakes on top of engine
  const stackGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.06, 0.22, 12));
  [-0.18, 0.18].forEach((ix) => {
    [-0.14, 0.14].forEach((iz) => {
      const s = new THREE.Mesh(stackGeo, chromeMat);
      s.position.set(ix, 1.72, 1.3 + iz);
      chassisGroup.add(s);
    });
  });

  // Rear cooling radiator screen
  const rad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.42, 0.12)), seatMat);
  rad.position.set(0, 1.72, 0.9);
  rad.rotation.x = -0.25;
  chassisGroup.add(rad);

  // Twin upswept exhaust stingers
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.078, 0.98, 12));
  [-0.44, 0.44].forEach((ex) => {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(ex, 1.58, 1.98);
    pipe.rotation.x = 0.78;
    pipe.castShadow = true;
    chassisGroup.add(pipe);
  });

  // High-mount Rear Wing Spoiler
  [-0.56, 0.56].forEach((wx) => {
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.78, 0.28)), cageMat);
    strut.position.set(wx, 1.92, 1.82);
    strut.rotation.x = 0.18;
    strut.castShadow = true;
    chassisGroup.add(strut);
  });
  const wingBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.075, 0.48)), paintMat);
  wingBlade.position.set(0, 2.34, 1.92);
  wingBlade.rotation.x = 0.18;
  wingBlade.castShadow = true;
  chassisGroup.add(wingBlade);
  [-1.0, 1.0].forEach((ex) => {
    const ep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.34, 0.58)), accentMat);
    ep.position.set(ex, 2.34, 1.92);
    chassisGroup.add(ep);
  });

  // 6. Double-Wishbone Suspension A-Arms + Helical Coilover Struts + Reservoirs
  const armGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.07, 0.14));
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.88, 10));
  const springGeo = trackGeo(createCoilSpringGeo(0.09, 0.64, 6, 0.02, 38));
  const cornerSpecs: [number, number][] = [
    [-1.12, -1.68],
    [1.12, -1.68],
    [-1.12, 1.62],
    [1.12, 1.62],
  ];
  cornerSpecs.forEach(([sx, sz]) => {
    const lowerArm = new THREE.Mesh(armGeo, cageMat);
    lowerArm.position.set(sx, 0.72, sz);
    chassisGroup.add(lowerArm);

    const upperArm = new THREE.Mesh(armGeo, cageMat);
    upperArm.position.set(sx * 0.9, 1.02, sz);
    upperArm.scale.set(0.84, 0.85, 0.82);
    chassisGroup.add(upperArm);

    const cg = new THREE.Group();
    cg.position.set(sx * 0.86, 1.18, sz);
    cg.rotation.z = sx > 0 ? 0.36 : -0.36;
    cg.add(new THREE.Mesh(shaftGeo, chromeMat));
    cg.add(new THREE.Mesh(springGeo, accentMat));
    chassisGroup.add(cg);
  });

  // 7. Desert LED Light Bar (segmented diodes), Bezel Rally Lamps & Rear Brake Bar
  const lightBarBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.18)), cageMat);
  lightBarBody.position.set(0, 2.36, -0.14);
  chassisGroup.add(lightBarBody);
  const diodeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.06));
  [-0.44, -0.22, 0, 0.22, 0.44].forEach((dx) => {
    const diode = new THREE.Mesh(diodeGeo, headlightMat);
    diode.position.set(dx, 2.36, -0.23);
    chassisGroup.add(diode);
  });

  const bezelGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.17, 0.16, 14)).rotateX(Math.PI / 2);
  const rallyLampGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14)).rotateX(Math.PI / 2);
  [-0.48, 0.48].forEach((hx) => {
    const bezel = new THREE.Mesh(bezelGeo, cageMat);
    bezel.position.set(hx, 1.14, -2.02);
    chassisGroup.add(bezel);
    const lamp = new THREE.Mesh(rallyLampGeo, headlightMat);
    lamp.position.set(hx, 1.14, -2.08);
    chassisGroup.add(lamp);
  });

  const rearBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.11, 0.08)), taillightMat);
  rearBar.position.set(0, 1.56, 2.02);
  chassisGroup.add(rearBar);
  [-0.72, 0.72].forEach((tx) => {
    const rTurn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.11, 0.09)),
      tx < 0 ? amberLeftMat : amberRightMat
    );
    rTurn.position.set(tx, 1.56, 2.02);
    chassisGroup.add(rTurn);
    const rev = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.075, 0.09)), reverseLampMat);
    rev.position.set(tx * 0.65, 1.42, 2.02);
    chassisGroup.add(rev);
    const fTurn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.1, 0.07, 0.12)),
      tx < 0 ? amberLeftMat : amberRightMat
    );
    fTurn.position.set(tx * 0.94, 1.14, -2.04);
    chassisGroup.add(fTurn);
  });

  // 8. Safety Whip Antenna & Fluttering Pennant
  const whip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.028, 2.35, 6)), chromeMat);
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
  flagPivot.add(new THREE.Mesh(flagGeo, flagMat));
  chassisGroup.add(flagPivot);

  // 9. Staggered Lathe-Profile Baja Beadlock Wheels + Ventilated Brake Discs
  const wheelRadius = 0.78;
  const frontW = 0.52;
  const rearW = 0.82;
  const rimR = 0.45;
  const frontTireGeo = trackGeo(createTireProfileGeo(wheelRadius, rimR, frontW, 26));
  const rearTireGeo = trackGeo(createTireProfileGeo(wheelRadius, rimR, rearW, 26));

  const buildWheel = (
    x: number,
    z: number,
    isRear: boolean
  ): { pivot: THREE.Group; spinner: THREE.Group } => {
    const sideSign: 1 | -1 = x >= 0 ? 1 : -1;
    const width = isRear ? rearW : frontW;
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius, z);
    root.add(pivot);

    addBrakeAssembly(pivot, trackGeo, rotorMat, caliperMat, { sideSign, rimR, tireWidth: width });

    const spinner = new THREE.Group();
    pivot.add(spinner);

    const tire = new THREE.Mesh(isRear ? rearTireGeo : frontTireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinner.add(tire);

    populateAlloyRim(spinner, trackGeo, {
      sideSign,
      rimR,
      tireWidth: width,
      spokeCount: 6,
      barrelMat: cageMat,
      spokeMat: cageMat,
      lipMat: accentMat,
      hubMat: chromeMat,
      lugMat: chromeMat,
      beadlockRing: true,
    });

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

  const cockpit = createCockpitRig('buggy', startColor.accentHex, startColor.hex);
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
    halfTrack: 1.62,
    halfWheelbase: 1.65,
    cockpitEyeLocal: cockpit.eyeLocalOffset,
    setPaintColor: (colorId: TruckColorId) => {
      const found = TRUCK_COLORS.find((c) => c.id === colorId);
      if (!found) return;
      paintMat.color.set(found.hex);
      accentMat.color.set(found.accentHex);
      flagMat.color.set(found.accentHex);
      cockpit.setAccentColor(found.accentHex);
      cockpit.setPaintColor(found.hex);
    },
    setLightsNightMode: (isNight: boolean) => {
      headlightMat.emissiveIntensity = isNight ? 2.8 : 1.0;
      taillightMat.emissiveIntensity = isNight ? 1.8 : 0.85;
      dashScreenMat.emissiveIntensity = isNight ? 1.15 : 0.5;
      amberLeftMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      amberRightMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      reverseLampMat.emissiveIntensity = isNight ? 0.3 : 0.1;
    },
    setLightSignals: (state: VehicleLightOutput) => {
      headlightMat.emissiveIntensity = state.headlightIntensity;
      taillightMat.emissiveIntensity = state.taillightIntensity;
      dashScreenMat.emissiveIntensity = state.headlightsOn ? 1.15 : 0.5;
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
      const flutter = Math.sin(elapsed * (6 + Math.abs(speed) * 0.45)) * (0.14 + Math.min(0.28, Math.abs(speed) * 0.01));
      flagPivot.rotation.y = flutter;
    },
    dispose: () => {
      cockpit.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}
