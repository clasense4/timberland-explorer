import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import { TRUCK_COLORS, type TruckColorId } from './types';
import { applyFresnelRimLight } from './optics';

/**
 * Builds a low-slung widebody Rally GT coupe with hood intake scoop, roof vent,
 * quad rally fog lamps, carbon twin-plane GT rear wing, rear diffuser, and multi-spoke wheels.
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
    )
  );

  const accentMat = trackMat(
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
    )
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      map: textures.chassisNoiseMap,
      normalMap: textures.chassisNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: textures.chassisRoughnessMap,
      aoMap: textures.chassisAOMap,
      aoMapIntensity: 0.65,
      roughness: 1.0,
      metalness: 0.25,
      envMapIntensity: 0.38,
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

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x09131c,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.35,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.38,
      opacity: 0.92,
      transparent: true,
    })
  );

  const rubberMat = trackMat(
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
    )
  );

  const goldRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.26,
      metalness: 0.82,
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

  // 1. Carbon underbody aero tray & low side skirts
  const floorTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.16, 4.46)), carbonMat);
  floorTray.position.set(0, 0.62, 0.02);
  floorTray.castShadow = true;
  floorTray.receiveShadow = true;
  chassisGroup.add(floorTray);

  const splitter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.22, 0.09, 0.62)), carbonMat);
  splitter.position.set(0, 0.6, -2.26);
  chassisGroup.add(splitter);

  const skirtGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.16, 2.24));
  [-1.08, 1.08].forEach((sx) => {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(sx, 0.64, -0.02);
    chassisGroup.add(skirt);
  });

  // 2. Low-slung sculpted WRC Rally Coupe body (ExtrudeGeometry)
  const coupeShape = new THREE.Shape();
  coupeShape.moveTo(-2.34, 0.66); // Aggressive front nose
  coupeShape.lineTo(-2.32, 1.06); // Front fascia
  coupeShape.quadraticCurveTo(-2.12, 1.24, -1.65, 1.28); // Sloped aero hood
  coupeShape.lineTo(-0.92, 1.34); // Cowl base
  coupeShape.lineTo(-0.18, 1.96); // Fastback windshield
  coupeShape.lineTo(0.84, 1.94); // Low coupe roof
  coupeShape.lineTo(1.78, 1.38); // Swept fastback rear glass
  coupeShape.lineTo(2.3, 1.32); // Short rally trunk deck
  coupeShape.lineTo(2.34, 0.72); // Rear bumper/diffuser
  coupeShape.lineTo(1.75, 0.64);
  coupeShape.lineTo(-2.34, 0.66);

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

  // Boxed widebody fender flares (rally homologation stance)
  const flareGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.44, 1.28));
  [
    [-1.12, 0.94, -1.48],
    [1.12, 0.94, -1.48],
    [-1.14, 0.96, 1.48],
    [1.14, 0.96, 1.48],
  ].forEach(([fx, fy, fz]) => {
    const flare = new THREE.Mesh(flareGeo, paintMat);
    flare.position.set(fx, fy, fz);
    flare.castShadow = true;
    chassisGroup.add(flare);
  });

  // Livery stripes across hood, roof & flanks
  const centerStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.06, 1.56)), accentMat);
  centerStripe.position.set(0, 1.34, -1.52);
  centerStripe.rotation.x = 0.08;
  chassisGroup.add(centerStripe);

  const flankStripeGeo = trackGeo(new THREE.BoxGeometry(2.26, 0.18, 2.38));
  const flankStripe = new THREE.Mesh(flankStripeGeo, accentMat);
  flankStripe.position.set(0, 0.96, 0.02);
  chassisGroup.add(flankStripe);

  // 3. Carbon Hood Intake Scoop & Roof Rally Air Vent
  const hoodScoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.18, 0.72)), carbonMat);
  hoodScoop.position.set(0, 1.39, -1.36);
  hoodScoop.castShadow = true;
  chassisGroup.add(hoodScoop);

  const hoodSlot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.08, 0.08)), chromeMat);
  hoodSlot.position.set(0, 1.41, -1.72);
  chassisGroup.add(hoodSlot);

  const roofScoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.56)), carbonMat);
  roofScoop.position.set(0, 2.09, 0.14);
  chassisGroup.add(roofScoop);

  // 4. Sleek wrap-around coupe glazing
  const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.64, 0.09)), glassMat);
  ws.position.set(0, 1.66, -0.58);
  ws.rotation.x = -0.82;
  chassisGroup.add(ws);

  const sideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.42, 1.42)), glassMat);
  sideWin.position.set(0, 1.66, 0.34);
  chassisGroup.add(sideWin);

  const rearGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.62, 0.09)), glassMat);
  rearGlass.position.set(0, 1.66, 1.32);
  rearGlass.rotation.x = 1.02;
  chassisGroup.add(rearGlass);

  // 5. Sharp headlights, quad rally hood fog pod lamps & full-width rear LED light bar
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.28, 0.12)), carbonMat);
  grille.position.set(0, 0.86, -2.38);
  chassisGroup.add(grille);

  const headGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.14, 0.12));
  [-0.78, 0.78].forEach((hx) => {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(hx, 1.04, -2.36);
    chassisGroup.add(hl);
  });

  // Signature WRC quad rally pod lamp cluster on nose
  const podBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.12, 0.18)), carbonMat);
  podBar.position.set(0, 1.18, -2.26);
  chassisGroup.add(podBar);

  const podGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12));
  podGeo.rotateX(Math.PI / 2);
  [-0.44, -0.15, 0.15, 0.44].forEach((px) => {
    const pod = new THREE.Mesh(podGeo, rallyPodMat);
    pod.position.set(px, 1.24, -2.32);
    chassisGroup.add(pod);
  });

  // Rear diffuser, twin titanium exhaust tips & wide LED taillight strip
  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.24, 0.28)), carbonMat);
  diffuser.position.set(0, 0.74, 2.34);
  chassisGroup.add(diffuser);

  const tailTipGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.095, 0.34, 12));
  tailTipGeo.rotateX(Math.PI / 2);
  [-0.56, 0.56].forEach((ex) => {
    const tip = new THREE.Mesh(tailTipGeo, chromeMat);
    tip.position.set(ex, 0.72, 2.48);
    chassisGroup.add(tip);
  });

  const rearLedBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.13, 0.09)), taillightMat);
  rearLedBar.position.set(0, 1.16, 2.38);
  chassisGroup.add(rearLedBar);

  // 6. Dual-Plane Carbon GT Rear Wing
  const wingStrutGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.66, 0.34));
  [-0.66, 0.66].forEach((wx) => {
    const strut = new THREE.Mesh(wingStrutGeo, carbonMat);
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

  const endplateGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.64));
  [-1.08, 1.08].forEach((ex) => {
    const ep = new THREE.Mesh(endplateGeo, accentMat);
    ep.position.set(ex, 1.96, 2.18);
    chassisGroup.add(ep);
  });

  // 7. Side-view aero mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.16));
  [-1.12, 1.12].forEach((mx) => {
    const mirror = new THREE.Mesh(mirrorGeo, carbonMat);
    mirror.position.set(mx, 1.44, -0.58);
    chassisGroup.add(mirror);
  });

  // 8. Low-Profile Wide Rally Wheels with Gold Multi-Spoke Rims
  const wheelRadius = 0.62;
  const tireWidth = 0.56;
  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, 24));
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, tireWidth + 0.03, 18));
  rimGeo.rotateZ(Math.PI / 2);

  const spokeGeo = trackGeo(new THREE.BoxGeometry(tireWidth + 0.06, 0.06, 0.72));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.12, tireWidth + 0.09, 10));
  hubGeo.rotateZ(Math.PI / 2);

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

    const rim = new THREE.Mesh(rimGeo, goldRimMat);
    spinner.add(rim);

    // 4 crossed spoke blades
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(spokeGeo, goldRimMat);
      sp.rotation.x = (i / 4) * Math.PI;
      spinner.add(sp);
    }

    const hub = new THREE.Mesh(hubGeo, chromeMat);
    spinner.add(hub);

    return { pivot, spinner };
  };

  const fl = buildWheel(-1.14, -1.48);
  const fr = buildWheel(1.14, -1.48);
  const rl = buildWheel(-1.16, 1.48);
  const rr = buildWheel(1.16, 1.48);

  // Subtle boost flame cones hidden inside twin exhaust tips
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    })
  );
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.56, 8));
  flameGeo.rotateX(Math.PI / 2);
  const flames: THREE.Mesh[] = [];
  [-0.56, 0.56].forEach((ex) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.72, 2.86);
    chassisGroup.add(flame);
    flames.push(flame);
  });

  // 9. Soft radial contact shadow decal beneath rally car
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
    setPaintColor: (colorId: TruckColorId) => {
      const found = TRUCK_COLORS.find((c) => c.id === colorId);
      if (!found) return;
      paintMat.color.set(found.hex);
      accentMat.color.set(found.accentHex);
    },
    setLightsNightMode: (isNight: boolean) => {
      headlightMat.emissiveIntensity = isNight ? 2.8 : 1.15;
      rallyPodMat.emissiveIntensity = isNight ? 2.6 : 1.05;
      taillightMat.emissiveIntensity = isNight ? 1.9 : 0.95;
    },
    updateExtras: (elapsed: number, speed: number) => {
      // Twin exhaust afterburner flicker at high speed
      const absSpeed = Math.abs(speed);
      const active = absSpeed > 26 ? Math.min(0.88, (absSpeed - 26) * 0.08) : 0;
      flameMat.opacity = active * (0.65 + Math.sin(elapsed * 42) * 0.35);
      const len = 0.75 + Math.sin(elapsed * 55) * 0.25 + (active > 0 ? 0.35 : 0);
      flames.forEach((f) => f.scale.set(1, 1, len));
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
