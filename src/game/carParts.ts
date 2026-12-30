import * as THREE from 'three';

type TrackGeo = <T extends THREE.BufferGeometry>(g: T) => T;
type TrackMat = <T extends THREE.Material>(m: T) => T;
type TrackTex = <T extends THREE.Texture>(t: T) => T;

/**
 * Dark honeycomb mesh texture for front grilles and intercooler intakes.
 */
export function createGrilleMeshTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#333b48';
  ctx.lineWidth = 2.6;
  const step = 16;
  for (let y = -step; y <= size + step; y += step) {
    for (let x = -step; x <= size + step; x += step) {
      const offset = (Math.round(y / step) % 2) * (step * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + offset, y - step * 0.45);
      ctx.lineTo(x + offset + step * 0.46, y);
      ctx.lineTo(x + offset, y + step * 0.45);
      ctx.lineTo(x + offset - step * 0.46, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brushed cross-drilled steel brake rotor texture.
 */
export function createBrakeRotorTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#737c88';
  ctx.fillRect(0, 0, size, size);

  // Brushed concentric rings
  for (let r = 34; r < c - 6; r += 3) {
    const shade = r % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,20,28,0.16)';
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Inner hat ring
  ctx.fillStyle = '#252b34';
  ctx.beginPath();
  ctx.arc(c, c, 46, 0, Math.PI * 2);
  ctx.fill();

  // Cross-drilled ventilation holes & slots
  ctx.fillStyle = '#181c22';
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const dist = 66 + j * 19;
      const a = angle + j * 0.08;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * dist, c + Math.sin(a) * dist, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helical coilover spring geometry standing vertically along Y, centered at origin.
 */
export function createCoilSpringGeo(
  radius: number,
  height: number,
  coils: number,
  wireRadius: number,
  tubularSegments = 36
): THREE.BufferGeometry {
  class HelixCurve extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number): THREE.Vector3 {
      const angle = t * coils * Math.PI * 2;
      return new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * height,
        Math.sin(angle) * radius
      );
    }
  }
  return new THREE.TubeGeometry(new HelixCurve(), tubularSegments, wireRadius, 6, false);
}

/**
 * Curved wheel-arch fender flare extruded in the YZ plane, opening downward.
 */
export function createWheelArchGeo(
  innerRadius: number,
  outerRadius: number,
  width: number,
  arc = Math.PI * 0.92,
  segments = 16
): THREE.BufferGeometry {
  const startAngle = Math.PI * 0.5 - arc * 0.5;
  const endAngle = Math.PI * 0.5 + arc * 0.5;

  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, startAngle, endAngle, false);
  shape.absarc(0, 0, innerRadius, endAngle, startAngle, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: segments,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI * 0.5);
  return geo;
}

/**
 * Realistic rounded-shoulder lathe tire carcass rotating around the X axle.
 */
export function createTireProfileGeo(
  outerRadius: number,
  rimRadius: number,
  width: number,
  radialSegments = 28
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius * 0.96, -hw * 0.92),
    new THREE.Vector2(THREE.MathUtils.lerp(rimRadius, outerRadius, 0.42), -hw),
    new THREE.Vector2(outerRadius * 0.95, -hw * 0.92),
    new THREE.Vector2(outerRadius, -hw * 0.68),
    new THREE.Vector2(outerRadius, hw * 0.68),
    new THREE.Vector2(outerRadius * 0.95, hw * 0.92),
    new THREE.Vector2(THREE.MathUtils.lerp(rimRadius, outerRadius, 0.42), hw),
    new THREE.Vector2(rimRadius * 0.96, hw * 0.92),
    new THREE.Vector2(rimRadius * 0.96, -hw * 0.92),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.rotateZ(Math.PI * 0.5);
  return geo;
}

export interface BrakeAssemblyOptions {
  sideSign: 1 | -1;
  rimR: number;
  tireWidth: number;
}

/**
 * Non-spinning brake rotor and painted caliper mounted inside the wheel pivot.
 */
export function addBrakeAssembly(
  pivot: THREE.Group,
  trackGeo: TrackGeo,
  rotorMat: THREE.Material,
  caliperMat: THREE.Material,
  opts: BrakeAssemblyOptions
): void {
  const { sideSign, rimR, tireWidth } = opts;
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.68, rimR * 0.68, 0.06, 20));
  rotorGeo.rotateZ(Math.PI * 0.5);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = sideSign * (tireWidth * 0.06);
  pivot.add(rotor);

  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.11, rimR * 0.42, rimR * 0.28));
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(sideSign * (tireWidth * 0.1), rimR * 0.22, rimR * 0.44);
  caliper.rotation.x = 0.35;
  pivot.add(caliper);
}

export interface AlloyRimOptions {
  sideSign: 1 | -1;
  rimR: number;
  tireWidth: number;
  spokeCount: number;
  spokeThickness?: number;
  barrelMat: THREE.Material;
  spokeMat: THREE.Material;
  lipMat: THREE.Material;
  hubMat: THREE.Material;
  lugMat: THREE.Material;
  beadlockRing?: boolean;
}

/**
 * Deep-dish alloy rim with spokes, outer lip, hub cap, lug nuts, and optional beadlock ring.
 */
export function populateAlloyRim(
  spinner: THREE.Group,
  trackGeo: TrackGeo,
  opts: AlloyRimOptions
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
    beadlockRing = false,
  } = opts;
  const faceX = sideSign * (tireWidth * 0.44);
  const innerX = sideSign * (tireWidth * 0.26);

  // Recessed outer barrel
  const barrelGeo = trackGeo(
    new THREE.CylinderGeometry(rimR * 0.99, rimR * 0.99, tireWidth * 0.84, 24, 1, true)
  );
  barrelGeo.rotateZ(Math.PI * 0.5);
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  spinner.add(barrel);

  // Inner backing disc so opposite wheel edge doesn't show empty void
  const backGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, 0.04, 20));
  backGeo.rotateZ(Math.PI * 0.5);
  const back = new THREE.Mesh(backGeo, barrelMat);
  back.position.x = -sideSign * (tireWidth * 0.14);
  spinner.add(back);

  // Outer machined lip ring
  const lipGeo = trackGeo(new THREE.TorusGeometry(rimR * 0.96, rimR * 0.065, 8, 28));
  lipGeo.rotateY(Math.PI * 0.5);
  const lip = new THREE.Mesh(lipGeo, lipMat);
  lip.position.x = faceX;
  spinner.add(lip);

  // Spokes
  const spokeThick = opts.spokeThickness ?? rimR * 0.14;
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.065, rimR * 0.9, spokeThick));
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.position.set(
      THREE.MathUtils.lerp(innerX, faceX, 0.65),
      Math.cos(a) * rimR * 0.46,
      Math.sin(a) * rimR * 0.46
    );
    spoke.rotation.x = -a;
    spinner.add(spoke);
  }

  // Center hub cap
  const hubGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.27, 0.12, 14));
  hubGeo.rotateZ(Math.PI * 0.5);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  hub.position.x = faceX - sideSign * 0.03;
  spinner.add(hub);

  // Lug nuts
  const lugGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.042, rimR * 0.042, 0.06, 6));
  lugGeo.rotateZ(Math.PI * 0.5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const lug = new THREE.Mesh(lugGeo, lugMat);
    lug.position.set(
      faceX - sideSign * 0.03,
      Math.cos(a) * rimR * 0.34,
      Math.sin(a) * rimR * 0.34
    );
    spinner.add(lug);
  }

  // Optional off-road beadlock ring bolts
  if (beadlockRing) {
    const boltGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.028, rimR * 0.028, 0.04, 6));
    boltGeo.rotateZ(Math.PI * 0.5);
    const boltCount = 12;
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, lugMat);
      bolt.position.set(
        faceX + sideSign * 0.025,
        Math.cos(a) * rimR * 0.94,
        Math.sin(a) * rimR * 0.94
      );
      spinner.add(bolt);
    }
  }
}

export function addSideMirrors(
  chassisGroup: THREE.Group,
  trackGeo: TrackGeo,
  housingMat: THREE.Material,
  stalkMat: THREE.Material,
  glassMat: THREE.Material,
  opts: { x: number; y: number; z: number; scale?: number }
): void {
  const s = opts.scale ?? 1;
  const stalkGeo = trackGeo(new THREE.BoxGeometry(0.18 * s, 0.045 * s, 0.05 * s));
  const housingGeo = trackGeo(new THREE.BoxGeometry(0.2 * s, 0.14 * s, 0.095 * s));
  const glassGeo = trackGeo(new THREE.PlaneGeometry(0.16 * s, 0.105 * s));

  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(stalkGeo, stalkMat);
    stalk.position.set(side * (opts.x + 0.06 * s), opts.y - 0.02 * s, opts.z);
    stalk.rotation.z = side * 0.22;
    chassisGroup.add(stalk);

    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.set(side * (opts.x + 0.16 * s), opts.y + 0.02 * s, opts.z + 0.01 * s);
    housing.castShadow = true;
    chassisGroup.add(housing);

    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(side * (opts.x + 0.16 * s), opts.y + 0.02 * s, opts.z + 0.06 * s);
    chassisGroup.add(glass);
  });
}

export function addDoorHandles(
  chassisGroup: THREE.Group,
  trackGeo: TrackGeo,
  mat: THREE.Material,
  opts: { x: number; y: number; zPositions: number[]; length?: number }
): void {
  const len = opts.length ?? 0.22;
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.045, len));
  [-1, 1].forEach((side) => {
    for (const z of opts.zPositions) {
      const handle = new THREE.Mesh(handleGeo, mat);
      handle.position.set(side * opts.x, opts.y, z);
      chassisGroup.add(handle);
    }
  });
}

export function addWipers(
  chassisGroup: THREE.Group,
  trackGeo: TrackGeo,
  mat: THREE.Material,
  opts: { y: number; z: number; rotX: number; width: number }
): void {
  const bladeGeo = trackGeo(new THREE.BoxGeometry(opts.width, 0.022, 0.024));
  [-opts.width * 0.56, opts.width * 0.52].forEach((ox) => {
    const wiper = new THREE.Mesh(bladeGeo, mat);
    wiper.position.set(ox, opts.y, opts.z);
    wiper.rotation.set(opts.rotX, 0, -0.14);
    chassisGroup.add(wiper);
  });
}

export function addLicensePlates(
  chassisGroup: THREE.Group,
  trackGeo: TrackGeo,
  trackMat: TrackMat,
  frameMat: THREE.Material,
  text: string,
  opts: {
    frontZ: number;
    frontY: number;
    rearZ: number;
    rearY: number;
    width: number;
    height: number;
    stripeHex?: string;
  },
  trackTex?: TrackTex
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, 256, 112);

  ctx.fillStyle = opts.stripeHex ?? '#d97706';
  ctx.fillRect(0, 0, 256, 22);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 104);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);

  const rawTex = new THREE.CanvasTexture(canvas);
  rawTex.colorSpace = THREE.SRGBColorSpace;
  rawTex.needsUpdate = true;
  const tex = trackTex ? trackTex(rawTex) : rawTex;

  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.45,
      metalness: 0.1,
    })
  );

  const frameGeo = trackGeo(new THREE.BoxGeometry(opts.width + 0.04, opts.height + 0.04, 0.025));
  const faceGeo = trackGeo(new THREE.PlaneGeometry(opts.width, opts.height));

  // Front plate (-Z facing forward)
  const frontFrame = new THREE.Mesh(frameGeo, frameMat);
  frontFrame.position.set(0, opts.frontY, opts.frontZ);
  chassisGroup.add(frontFrame);

  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.set(0, opts.frontY, opts.frontZ - 0.015);
  frontFace.rotation.y = Math.PI;
  chassisGroup.add(frontFace);

  // Rear plate (+Z facing backward)
  const rearFrame = new THREE.Mesh(frameGeo, frameMat);
  rearFrame.position.set(0, opts.rearY, opts.rearZ);
  chassisGroup.add(rearFrame);

  const rearFace = new THREE.Mesh(faceGeo, faceMat);
  rearFace.position.set(0, opts.rearY, opts.rearZ + 0.015);
  chassisGroup.add(rearFace);
}
