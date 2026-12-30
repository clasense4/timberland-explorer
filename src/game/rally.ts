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
  createGrilleMeshTexture,
  createTireProfileGeo,
  createWheelArchGeo,
  populateAlloyRim,
} from './carParts';

/**
 * Builds a realistic low-slung widebody Rally GT coupe with curved wheel arches,
 * front splitter & canards, intercooler grille, quad rally fog lamps, carbon twin-plane GT rear wing,
 * finned diffuser, shark-fin antenna, wipers, brake calipers, and multi-spoke gold wheels.
 */
export function createRallyCar(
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
          normalScale: new THREE.Vector2(0.12, 0.12),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.28,
          clearcoat: 0.36,
          clearcoatRoughness: 0.28,
          envMapIntensity: 0.46,
        }),
        { color: 0xfff8eb, intensity: 0.22, power: 3.8, skyMix: 0.36, cacheKey: 'veh_paint' }
      ),
      { heightStart: 0.68, heightEnd: 1.68, maxStrength: 0.72, cacheKey: 'ral_paint' }
    )
  );

  const accentMat = trackMat(
    applyBiomeDirtShader(
      applyFresnelRimLight(
        new THREE.MeshStandardMaterial({
          color: startColor.accentHex,
          map: textures.carPaintNoiseMap,
          normalMap: textures.carPaintNormalMap,
          normalScale: new THREE.Vector2(0.12, 0.12),
          roughnessMap: textures.carPaintRoughnessMap,
          aoMap: textures.carPaintAOMap,
          aoMapIntensity: 0.38,
          roughness: 1.0,
          metalness: 0.32,
          envMapIntensity: 0.45,
        }),
        { color: 0xfef3c7, intensity: 0.16, power: 4.0, skyMix: 0.35, cacheKey: 'veh_accent' }
      ),
      { heightStart: 0.68, heightEnd: 1.68, maxStrength: 0.68, cacheKey: 'ral_accent' }
    )
  );

  const carbonMat = trackMat(
    applyBiomeDirtShader(
      new THREE.MeshStandardMaterial({
        color: 0x1a1e24,
        map: textures.chassisNoiseMap,
        normalMap: textures.chassisNormalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: textures.chassisRoughnessMap,
        aoMap: textures.chassisAOMap,
        aoMapIntensity: 0.65,
        roughness: 1.0,
        metalness: 0.25,
        envMapIntensity: 0.38,
      }),
      { heightStart: 0.56, heightEnd: 1.4, maxStrength: 0.66, cacheKey: 'ral_carbon' }
    )
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.85,
      envMapIntensity: 0.5,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x09131c,
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 0.35,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.38,
      opacity: 0.85,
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
          color: 0x16181c,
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
      { fullHeight: true, maxStrength: 0.78, cacheKey: 'ral_tire' }
    )
  );

  const goldRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.28,
      metalness: 0.8,
      envMapIntensity: 0.5,
    })
  );

  const grilleTex = trackTex(createGrilleMeshTexture());
  grilleTex.repeat.set(3, 1);
  const grilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.5,
      metalness: 0.48,
    })
  );

  const rotorTex = trackTex(createBrakeRotorTexture());
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rotorTex,
      roughness: 0.36,
      metalness: 0.8,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.34,
      metalness: 0.35,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.15,
      roughness: 0.15,
    })
  );

  const rallyPodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.05,
      roughness: 0.15,
    })
  );

  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff1f1f,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const amberLeftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.22,
    })
  );
  const amberRightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.22,
    })
  );
  const reverseLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.12,
      roughness: 0.2,
    })
  );

  // 1. Carbon underbody aero tray, splitter w/ struts & side canards
  const floorTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.14, 4.46)), carbonMat);
  floorTray.position.set(0, 0.62, 0.02);
  floorTray.castShadow = true;
  floorTray.receiveShadow = true;
  chassisGroup.add(floorTray);

  const splitter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 0.075, 0.66)), carbonMat);
  splitter.position.set(0, 0.6, -2.28);
  chassisGroup.add(splitter);

  // Splitter tie rods & bumper dive canards
  const rodGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6));
  [-0.52, 0.52].forEach((rx) => {
    const rod = new THREE.Mesh(rodGeo, chromeMat);
    rod.position.set(rx, 0.72, -2.42);
    rod.rotation.x = 0.22;
    chassisGroup.add(rod);
  });
  [-1.08, 1.08].forEach((cx) => {
    const canard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.04, 0.28)), carbonMat);
    canard.position.set(cx, 0.84, -2.24);
    canard.rotation.z = cx > 0 ? -0.22 : 0.22;
    chassisGroup.add(canard);
    const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.14, 2.24)), carbonMat);
    skirt.position.set(cx, 0.64, -0.02);
    chassisGroup.add(skirt);
  });

  // 2. Low-slung sculpted WRC Rally Coupe body (ExtrudeGeometry)
  const coupeShape = new THREE.Shape();
  coupeShape.moveTo(-2.34, 0.66);
  coupeShape.lineTo(-2.32, 1.06);
  coupeShape.quadraticCurveTo(-2.12, 1.24, -1.65, 1.28);
  coupeShape.lineTo(-0.92, 1.34);
  coupeShape.lineTo(-0.18, 1.96);
  coupeShape.lineTo(0.84, 1.94);
  coupeShape.lineTo(1.78, 1.38);
  coupeShape.lineTo(2.3, 1.32);
  coupeShape.lineTo(2.34, 0.72);
  coupeShape.lineTo(1.75, 0.64);
  coupeShape.closePath();

  const bodyExtrude = trackGeo(
    new THREE.ExtrudeGeometry(coupeShape, {
      depth: 1.94,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.08,
      bevelSegments: 3,
    })
  );
  bodyExtrude.translate(0, 0, -0.97);
  bodyExtrude.rotateY(-Math.PI / 2);

  const bodyMesh = new THREE.Mesh(bodyExtrude, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Curved widebody fender arch flares
  const archGeo = trackGeo(createWheelArchGeo(0.56, 0.74, 0.24, Math.PI * 0.96, 18));
  [
    [-1.08, 0.72, -1.48],
    [1.08, 0.72, -1.48],
    [-1.1, 0.72, 1.48],
    [1.1, 0.72, 1.48],
  ].forEach(([fx, fy, fz]) => {
    const arch = new THREE.Mesh(archGeo, paintMat);
    arch.position.set(fx, fy, fz);
    arch.castShadow = true;
    chassisGroup.add(arch);
  });

  // Livery stripes
  const centerStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.05, 1.56)), accentMat);
  centerStripe.position.set(0, 1.34, -1.52);
  centerStripe.rotation.x = 0.08;
  chassisGroup.add(centerStripe);
  const flankStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 0.14, 1.88)), accentMat);
  flankStripe.position.set(0, 0.94, 0.0);
  chassisGroup.add(flankStripe);

  // 3. Carbon Hood Intake Scoop, Hood Louvers, Pins & Roof Vent + Shark Fin Antenna
  const hoodScoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.16, 0.72)), carbonMat);
  hoodScoop.position.set(0, 1.39, -1.36);
  hoodScoop.castShadow = true;
  chassisGroup.add(hoodScoop);
  const hoodSlot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.07, 0.08)), grilleMat);
  hoodSlot.position.set(0, 1.4, -1.72);
  chassisGroup.add(hoodSlot);

  // Side hood heat extractors & quick-release pins
  [-0.58, 0.58].forEach((vx) => {
    const louver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.42)), carbonMat);
    louver.position.set(vx, 1.36, -1.34);
    louver.rotation.x = 0.07;
    chassisGroup.add(louver);
    const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10)), chromeMat);
    pin.position.set(vx, 1.3, -1.96);
    chassisGroup.add(pin);
  });

  const roofScoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.13, 0.56)), carbonMat);
  roofScoop.position.set(0, 2.08, 0.14);
  chassisGroup.add(roofScoop);

  const sharkFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.16, 0.34)), carbonMat);
  sharkFin.position.set(0, 2.08, 0.68);
  sharkFin.rotation.x = -0.25;
  chassisGroup.add(sharkFin);

  // 4. Flush wrap-around coupe glazing + B-pillars + subtle interior roll cage/seats
  const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.64, 0.08)), glassMat);
  ws.position.set(0, 1.66, -0.58);
  ws.rotation.x = -0.82;
  chassisGroup.add(ws);

  const sideWinGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.4, 1.38));
  [-1.06, 1.06].forEach((wx) => {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(wx, 1.66, 0.34);
    chassisGroup.add(sw);
    const bPillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.44, 0.09)), carbonMat);
    bPillar.position.set(wx, 1.66, 0.38);
    chassisGroup.add(bPillar);
  });

  const rearGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.62, 0.08)), glassMat);
  rearGlass.position.set(0, 1.66, 1.32);
  rearGlass.rotation.x = 1.02;
  chassisGroup.add(rearGlass);

  // Subtle bucket seat headrests visible through glass
  [-0.38, 0.38].forEach((sx) => {
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.44, 0.18)), carbonMat);
    seat.position.set(sx, 1.56, 0.36);
    chassisGroup.add(seat);
  });

  // Side mirrors, door handles, wipers & license plates
  addSideMirrors(chassisGroup, trackGeo, carbonMat, carbonMat, mirrorGlassMat, {
    x: 1.04,
    y: 1.44,
    z: -0.58,
    scale: 0.9,
  });
  addDoorHandles(chassisGroup, trackGeo, carbonMat, {
    x: 1.08,
    y: 1.18,
    zPositions: [0.38],
    length: 0.22,
  });
  addWipers(chassisGroup, trackGeo, carbonMat, {
    y: 1.42,
    z: -0.82,
    rotX: -0.82,
    width: 0.58,
  });
  addLicensePlates(
    chassisGroup,
    trackGeo,
    trackMat,
    carbonMat,
    'WRC-GT1',
    {
      frontZ: -2.41,
      frontY: 0.84,
      rearZ: 2.38,
      rearY: 0.96,
      width: 0.54,
      height: 0.22,
      stripeHex: '#2563eb',
    },
    trackTex
  );

  // 5. Intercooler Honeycomb Grille, Sharp LED Headlights, Quad Rally Pods & Finned Diffuser
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.28, 0.1)), grilleMat);
  grille.position.set(0, 0.86, -2.36);
  chassisGroup.add(grille);

  const intercooler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.18, 0.06)), chromeMat);
  intercooler.position.set(0, 0.85, -2.38);
  chassisGroup.add(intercooler);

  [-0.78, 0.78].forEach((hx) => {
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.17, 0.12)), carbonMat);
    housing.position.set(hx, 1.04, -2.34);
    chassisGroup.add(housing);
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.12)), headlightMat);
    hl.position.set(hx, 1.04, -2.37);
    chassisGroup.add(hl);
    const fTurn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.065, 0.125)),
      hx < 0 ? amberLeftMat : amberRightMat
    );
    fTurn.position.set(hx + (hx > 0 ? 0.19 : -0.19), 0.98, -2.37);
    chassisGroup.add(fTurn);
  });

  // WRC quad rally fog pod lamps with dark bezels
  const podBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.12, 0.18)), carbonMat);
  podBar.position.set(0, 1.18, -2.26);
  chassisGroup.add(podBar);
  const podBezelGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.12, 0.14, 14)).rotateX(Math.PI / 2);
  const podGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 14)).rotateX(Math.PI / 2);
  [-0.44, -0.15, 0.15, 0.44].forEach((px) => {
    const bez = new THREE.Mesh(podBezelGeo, carbonMat);
    bez.position.set(px, 1.24, -2.3);
    chassisGroup.add(bez);
    const pod = new THREE.Mesh(podGeo, rallyPodMat);
    pod.position.set(px, 1.24, -2.34);
    chassisGroup.add(pod);
  });

  // Rear diffuser with vertical aero strakes + twin titanium exhaust tips + wide LED blade
  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.24, 0.28)), carbonMat);
  diffuser.position.set(0, 0.74, 2.34);
  chassisGroup.add(diffuser);
  [-0.78, -0.26, 0.26, 0.78].forEach((fx) => {
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.2, 0.34)), carbonMat);
    fin.position.set(fx, 0.7, 2.36);
    chassisGroup.add(fin);
  });

  const tailTipGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.095, 0.36, 14)).rotateX(Math.PI / 2);
  [-0.56, 0.56].forEach((ex) => {
    const tip = new THREE.Mesh(tailTipGeo, chromeMat);
    tip.position.set(ex, 0.72, 2.48);
    chassisGroup.add(tip);
  });

  const rearBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.17, 0.08)), carbonMat);
  rearBezel.position.set(0, 1.16, 2.36);
  chassisGroup.add(rearBezel);
  const rearLedBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.1, 0.09)), taillightMat);
  rearLedBar.position.set(0, 1.16, 2.38);
  chassisGroup.add(rearLedBar);
  [-0.86, 0.86].forEach((tx) => {
    const rTurn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.085, 0.095)),
      tx < 0 ? amberLeftMat : amberRightMat
    );
    rTurn.position.set(tx, 1.16, 2.385);
    chassisGroup.add(rTurn);
    const rev = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.055, 0.095)), reverseLampMat);
    rev.position.set(tx * 0.42, 1.06, 2.385);
    chassisGroup.add(rev);
  });

  // 6. Dual-Plane Carbon GT Rear Wing
  [-0.66, 0.66].forEach((wx) => {
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.66, 0.34)), carbonMat);
    strut.position.set(wx, 1.66, 2.08);
    strut.rotation.x = 0.12;
    strut.castShadow = true;
    chassisGroup.add(strut);
  });
  const lowerBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.07, 0.44)), carbonMat);
  lowerBlade.position.set(0, 1.88, 2.16);
  lowerBlade.rotation.x = 0.12;
  lowerBlade.castShadow = true;
  chassisGroup.add(lowerBlade);
  const upperBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.18, 0.07, 0.48)), paintMat);
  upperBlade.position.set(0, 2.06, 2.22);
  upperBlade.rotation.x = 0.18;
  upperBlade.castShadow = true;
  chassisGroup.add(upperBlade);
  [-1.08, 1.08].forEach((ex) => {
    const ep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.42, 0.64)), accentMat);
    ep.position.set(ex, 1.96, 2.18);
    chassisGroup.add(ep);
  });

  // 7. Low-Profile Lathe-Profile Wide Rally Wheels + Gold 10-Spoke Rims + Brake Calipers
  const wheelRadius = 0.62;
  const tireWidth = 0.56;
  const rimR = 0.42;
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
      spokeCount: 10,
      spokeThickness: rimR * 0.095,
      barrelMat: carbonMat,
      spokeMat: goldRimMat,
      lipMat: goldRimMat,
      hubMat: chromeMat,
      lugMat: chromeMat,
    });

    return { pivot, spinner };
  };

  const fl = buildWheel(-1.14, -1.48);
  const fr = buildWheel(1.14, -1.48);
  const rl = buildWheel(-1.16, 1.48);
  const rr = buildWheel(1.16, 1.48);

  // Boost flame cones hidden inside twin exhaust tips
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    })
  );
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.56, 8)).rotateX(Math.PI / 2);
  const flames: THREE.Mesh[] = [];
  [-0.56, 0.56].forEach((ex) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.72, 2.86);
    chassisGroup.add(flame);
    flames.push(flame);
  });

  // 8. Soft radial contact shadow decal beneath rally car
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(4.4, 5.8));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.04, 0);
  root.add(contactShadow);

  const cockpit = createCockpitRig('rally', startColor.accentHex, startColor.hex);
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
    halfTrack: 1.15,
    halfWheelbase: 1.48,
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
      headlightMat.emissiveIntensity = isNight ? 2.8 : 1.15;
      rallyPodMat.emissiveIntensity = isNight ? 2.6 : 1.05;
      taillightMat.emissiveIntensity = isNight ? 1.9 : 0.95;
      amberLeftMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      amberRightMat.emissiveIntensity = isNight ? 0.52 : 0.2;
      reverseLampMat.emissiveIntensity = isNight ? 0.3 : 0.1;
    },
    setLightSignals: (state: VehicleLightOutput) => {
      headlightMat.emissiveIntensity = state.headlightIntensity;
      rallyPodMat.emissiveIntensity = state.highBeam ? state.headlightIntensity * 0.92 : state.headlightsOn ? 1.05 : 0.14;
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
      const absSpeed = Math.abs(speed);
      const active = absSpeed > 26 ? Math.min(0.88, (absSpeed - 26) * 0.08) : 0;
      flameMat.opacity = active * (0.65 + Math.sin(elapsed * 42) * 0.35);
      const len = 0.75 + Math.sin(elapsed * 55) * 0.25 + (active > 0 ? 0.35 : 0);
      flames.forEach((f) => f.scale.set(1, 1, len));
    },
    dispose: () => {
      cockpit.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}
