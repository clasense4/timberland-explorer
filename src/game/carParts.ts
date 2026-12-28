import * as THREE from 'three';

export type GeoTracker = <T extends THREE.BufferGeometry>(g: T) => T;
export type MatTracker = <T extends THREE.Material>(m: T) => T;

/**
 * Generates a realistic automotive tire profile with curved tread crown,
 * bulging sidewalls, and recessed bead lip using LatheGeometry.
 * Axis is aligned along X so it spins around rotation.x directly.
 */
export function createTireProfileGeo(
  outerR: number,
  rimR: number,
  width: number,
  radialSegs = 28
): THREE.LatheGeometry {
  const hw = width * 0.5;
  const bulge = Math.min(0.065, width * 0.085);
  const shoulderR = outerR * 0.965;
  const sidewallMidR = rimR + (outerR - rimR) * 0.52;
  const beadR = rimR * 0.985;

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(beadR, -hw * 0.86),
    new THREE.Vector2(rimR * 1.03, -hw * 0.93),
    new THREE.Vector2(sidewallMidR, -hw - bulge),
    new THREE.Vector2(shoulderR, -hw * 0.98),
    new THREE.Vector2(outerR, -hw * 0.8),
    new THREE.Vector2(outerR * 1.008, -hw * 0.35),
    new THREE.Vector2(outerR * 1.01, 0),
    new THREE.Vector2(outerR * 1.008, hw * 0.35),
    new THREE.Vector2(outerR, hw * 0.8),
    new THREE.Vector2(shoulderR, hw * 0.98),
    new THREE.Vector2(sidewallMidR, hw + bulge),
    new THREE.Vector2(rimR * 1.03, hw * 0.93),
    new THREE.Vector2(beadR, hw * 0.86),
  ];

  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved fender flare arch that wraps cleanly over a wheel well.
 * Arch opens downward; extruded along X width.
 */
export function createWheelArchGeo(
  innerR: number,
  outerR: number,
  flareWidth: number,
  angleSpan = Math.PI * 0.94,
  segs = 18
): THREE.ExtrudeGeometry {
  const startA = (Math.PI - angleSpan) * 0.5;
  const endA = Math.PI - startA;
  const shape = new THREE.Shape();

  for (let i = 0; i <= segs; i++) {
    const a = startA + (i / segs) * (endA - startA);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startA + (i / segs) * (endA - startA);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: flareWidth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.03, flareWidth * 0.14),
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -flareWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Generates a helical coilover spring around the Y axis centered at origin.
 */
export function createCoilSpringGeo(
  coilR: number,
  height: number,
  turns = 5.5,
  wireR = 0.024,
  tubularSegs = 44
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const count = Math.max(24, Math.floor(turns * 10));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const a = t * turns * Math.PI * 2;
    const y = (t - 0.5) * height;
    pts.push(new THREE.Vector3(Math.cos(a) * coilR, y, Math.sin(a) * coilR));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, tubularSegs, wireR, 6, false);
}

/**
 * Generates a crisp procedural license plate canvas texture.
 */
export function createLicensePlateTexture(
  text: string,
  bgHex = '#f8fafc',
  borderHex = '#1e293b',
  textHex = '#0f172a',
  stripeHex = '#2563eb'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);

  // Top state/region bar
  ctx.fillStyle = stripeHex;
  ctx.fillRect(8, 8, 240, 22);

  // Outer border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  // Corner bolt dots
  ctx.fillStyle = '#64748b';
  [
    [22, 20],
    [234, 20],
    [22, 108],
    [234, 108],
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Main embossed plate letters
  ctx.fillStyle = textHex;
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a dark recessed honeycomb radiator grille texture.
 */
export function createGrilleMeshTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090c10';
  ctx.fillRect(0, 0, 128, 64);

  ctx.strokeStyle = '#2b3440';
  ctx.lineWidth = 2;
  const stepX = 12;
  const stepY = 10;
  for (let row = 0; row <= 8; row++) {
    const y = row * stepY;
    const offset = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let col = -1; col <= 12; col++) {
      const x = col * stepX + offset;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a perforated brushed brake rotor texture.
 */
export function createBrakeRotorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 128, 128);

  // Concentric brushed grooves
  for (let r = 20; r < 62; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? '#717f92' : '#aeb9c7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled cooling holes
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    [34, 46].forEach((rr, j) => {
      const ang = a + j * 0.14;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(ang) * rr, 64 + Math.sin(ang) * rr, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Adds a pair of sculpted aerodynamic side-view mirrors with stalk, housing, and mirror face.
 */
export function addSideMirrors(
  parent: THREE.Group,
  trackGeo: GeoTracker,
  housingMat: THREE.Material,
  stalkMat: THREE.Material,
  mirrorGlassMat: THREE.Material,
  opts: { x: number; y: number; z: number; scale?: number }
): void {
  const sc = opts.scale ?? 1.0;
  const stalkGeo = trackGeo(new THREE.BoxGeometry(0.16 * sc, 0.06 * sc, 0.08 * sc));
  const headGeo = trackGeo(new THREE.BoxGeometry(0.24 * sc, 0.15 * sc, 0.12 * sc));
  const capGeo = trackGeo(new THREE.BoxGeometry(0.22 * sc, 0.04 * sc, 0.1 * sc));
  const faceGeo = trackGeo(new THREE.PlaneGeometry(0.18 * sc, 0.1 * sc));

  [-1, 1].forEach((side) => {
    const mg = new THREE.Group();
    mg.position.set(side * opts.x, opts.y, opts.z);

    const stalk = new THREE.Mesh(stalkGeo, stalkMat);
    stalk.position.set(side * 0.07 * sc, -0.02 * sc, 0);
    stalk.rotation.z = side * 0.18;
    mg.add(stalk);

    const head = new THREE.Mesh(headGeo, housingMat);
    head.position.set(side * 0.18 * sc, 0.03 * sc, 0.02 * sc);
    head.castShadow = true;
    mg.add(head);

    const cap = new THREE.Mesh(capGeo, stalkMat);
    cap.position.set(side * 0.18 * sc, -0.04 * sc, 0.02 * sc);
    mg.add(cap);

    const glass = new THREE.Mesh(faceGeo, mirrorGlassMat);
    glass.position.set(side * 0.18 * sc, 0.03 * sc, 0.082 * sc);
    mg.add(glass);

    parent.add(mg);
  });
}

/**
 * Adds a pair of windshield wipers seated along the lower edge of a windshield.
 */
export function addWipers(
  parent: THREE.Group,
  trackGeo: GeoTracker,
  mat: THREE.Material,
  opts: { y: number; z: number; rotX: number; width?: number }
): void {
  const w = opts.width ?? 0.62;
  const armGeo = trackGeo(new THREE.BoxGeometry(w, 0.024, 0.025));
  const pivotGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.04, 8));
  [-w * 0.56, w * 0.42].forEach((wx) => {
    const wg = new THREE.Group();
    wg.position.set(wx, opts.y, opts.z);
    wg.rotation.x = opts.rotX;
    wg.rotation.z = -0.14;
    const arm = new THREE.Mesh(armGeo, mat);
    arm.position.set(w * 0.42, 0.02, 0.03);
    wg.add(arm);
    const pivot = new THREE.Mesh(pivotGeo, mat);
    pivot.rotation.x = Math.PI / 2;
    wg.add(pivot);
    parent.add(wg);
  });
}

/**
 * Adds front & rear license plate assemblies with crisp embossed textures.
 */
export function addLicensePlates(
  parent: THREE.Group,
  trackGeo: GeoTracker,
  trackMat: MatTracker,
  frameMat: THREE.Material,
  plateText: string,
  opts: {
    frontZ: number;
    frontY: number;
    rearZ: number;
    rearY: number;
    width?: number;
    height?: number;
    stripeHex?: string;
  },
  onTexture?: (tex: THREE.CanvasTexture) => void
): void {
  const w = opts.width ?? 0.56;
  const h = opts.height ?? 0.24;
  const plateTex = createLicensePlateTexture(plateText, '#f8fafc', '#1e293b', '#0f172a', opts.stripeHex ?? '#2563eb');
  onTexture?.(plateTex);
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.46,
      metalness: 0.12,
    })
  );
  const backGeo = trackGeo(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.03));
  const faceGeo = trackGeo(new THREE.PlaneGeometry(w, h));

  // Front plate faces -Z
  const fg = new THREE.Group();
  fg.position.set(0, opts.frontY, opts.frontZ);
  fg.rotation.y = Math.PI;
  fg.add(new THREE.Mesh(backGeo, frameMat));
  const fFace = new THREE.Mesh(faceGeo, plateMat);
  fFace.position.z = 0.017;
  fg.add(fFace);
  parent.add(fg);

  // Rear plate faces +Z
  const rg = new THREE.Group();
  rg.position.set(0, opts.rearY, opts.rearZ);
  rg.add(new THREE.Mesh(backGeo, frameMat));
  const rFace = new THREE.Mesh(faceGeo, plateMat);
  rFace.position.z = 0.017;
  rg.add(rFace);
  parent.add(rg);
}

/**
 * Adds a pair of realistic recessed door handles + optional lower mud flaps.
 */
export function addDoorHandles(
  parent: THREE.Group,
  trackGeo: GeoTracker,
  mat: THREE.Material,
  opts: { x: number; y: number; zPositions: number[]; length?: number }
): void {
  const len = opts.length ?? 0.24;
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.045, len));
  [-1, 1].forEach((side) => {
    opts.zPositions.forEach((hz) => {
      const h = new THREE.Mesh(handleGeo, mat);
      h.position.set(side * opts.x, opts.y, hz);
      parent.add(h);
    });
  });
}

/**
 * Builds an alloy wheel face with outer machined rim barrel, recessed spokes,
 * center hub cap, and lug bolts inside a `spinner` group.
 */
export function populateAlloyRim(
  spinner: THREE.Group,
  trackGeo: GeoTracker,
  opts: {
    sideSign: 1 | -1;
    rimR: number;
    tireWidth: number;
    spokeCount: number;
    spokeThickness?: number;
    barrelMat: THREE.Material;
    spokeMat: THREE.Material;
    lipMat?: THREE.Material;
    hubMat: THREE.Material;
    lugMat: THREE.Material;
    beadlockRing?: boolean;
  }
): void {
  const {
    sideSign,
    rimR,
    tireWidth,
    spokeCount,
    barrelMat,
    spokeMat,
    lipMat,
    hubMat,
    lugMat,
  } = opts;
  const hw = tireWidth * 0.5;
  const faceX = sideSign * (hw * 0.72);
  const spokeT = opts.spokeThickness ?? rimR * 0.16;

  // Inner rim barrel (solid dark cylinder inset slightly)
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, tireWidth * 0.86, 20));
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  spinner.add(barrel);

  // Outer machined rim lip ring (both sides so it reads cleanly from under/inside angles too)
  const lipGeo = trackGeo(new THREE.TorusGeometry(rimR * 0.94, rimR * 0.085, 8, 24));
  lipGeo.rotateY(Math.PI / 2);
  [-1, 1].forEach((s) => {
    const lip = new THREE.Mesh(lipGeo, lipMat ?? spokeMat);
    lip.position.x = s * (hw * 0.86);
    spinner.add(lip);
  });

  // Sculpted radial spokes on the outer face
  const spokeLen = rimR * 0.74;
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.065, spokeLen, spokeT));
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, spokeMat);
    sp.position.set(faceX + sideSign * 0.03, Math.cos(a) * (rimR * 0.52), Math.sin(a) * (rimR * 0.52));
    sp.rotation.x = -a;
    spinner.add(sp);
  }

  // Optional beadlock ring with perimeter hex bolts
  if (opts.beadlockRing) {
    const boltGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6));
    boltGeo.rotateZ(Math.PI / 2);
    const boltCount = 12;
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const b = new THREE.Mesh(boltGeo, lugMat);
      b.position.set(
        sideSign * (hw * 0.92),
        Math.cos(a) * (rimR * 0.94),
        Math.sin(a) * (rimR * 0.94)
      );
      spinner.add(b);
    }
  }

  // Center hub cap
  const hubGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.28, 0.14, 12));
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  hub.position.x = faceX + sideSign * 0.05;
  spinner.add(hub);

  // Lug nuts around hub
  const lugGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.055, rimR * 0.055, 0.1, 6));
  lugGeo.rotateZ(Math.PI / 2);
  const lugCount = Math.min(6, Math.max(5, spokeCount));
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, lugMat);
    lug.position.set(
      faceX + sideSign * 0.07,
      Math.cos(a) * (rimR * 0.34),
      Math.sin(a) * (rimR * 0.34)
    );
    spinner.add(lug);
  }
}

/**
 * Adds a non-spinning ventilated brake rotor + painted caliper inside the wheel pivot.
 */
export function addBrakeAssembly(
  pivot: THREE.Group,
  trackGeo: GeoTracker,
  rotorMat: THREE.Material,
  caliperMat: THREE.Material,
  opts: { sideSign: 1 | -1; rimR: number; tireWidth: number }
): void {
  const rotorR = opts.rimR * 0.7;
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(rotorR, rotorR, 0.05, 18));
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = -opts.sideSign * (opts.tireWidth * 0.06);
  pivot.add(rotor);

  const calGeo = trackGeo(new THREE.BoxGeometry(0.11, rotorR * 0.56, rotorR * 0.36));
  const caliper = new THREE.Mesh(calGeo, caliperMat);
  caliper.position.set(-opts.sideSign * (opts.tireWidth * 0.04), rotorR * 0.16, -rotorR * 0.74);
  pivot.add(caliper);
}
