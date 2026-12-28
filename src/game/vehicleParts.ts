import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Shared detail parts for the player vehicles.
 *
 * The vehicle bodies used to be single extruded slabs with cylinder wheels,
 * which read as plain boxes from the chase camera. These helpers build the
 * pieces that actually sell a car at game distance — treaded tires with
 * dished rims, wheel-arch flares, coil springs and tubular bars — so every
 * vehicle can share one detailed kit instead of reinventing primitives.
 *
 * Geometry ownership stays with the caller: pass a `trackGeo` that registers
 * each geometry for disposal, exactly like the vehicle builders already do.
 */
export type TrackGeo = <T extends THREE.BufferGeometry>(g: T) => T;

export function roundedBox(
  trackGeo: TrackGeo,
  w: number,
  h: number,
  d: number,
  radius = 0.05
): THREE.BufferGeometry {
  const r = Math.min(radius, Math.min(w, h, d) / 2 - 0.001);
  return trackGeo(new RoundedBoxGeometry(w, h, d, 1, Math.max(r, 0.005)));
}

/**
 * Extrude a side profile across the car's width.
 * Shape X is longitudinal (front is negative X, matching -Z forward after
 * the rotation), shape Y is height, `width` is the total body width
 * including bevel.
 */
export function extrudeSideProfile(
  trackGeo: TrackGeo,
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.12,
  bevelSize = 0.08
): THREE.BufferGeometry {
  const depth = Math.max(width - bevelThickness * 2, 0.05);
  const geo = trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 3,
      curveSegments: 24,
    })
  );
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/** A straight tube between two points (roll bars, bull bars, link arms). */
export function tubeBetween(
  trackGeo: TrackGeo,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 10
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const length = dir.length();
  const geo = trackGeo(new THREE.CylinderGeometry(radius, radius, length, radialSegments));
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/** Helical coil spring standing on Y, centred at the origin. */
export function coilSpring(
  trackGeo: TrackGeo,
  radius: number,
  height: number,
  coils: number,
  wireRadius: number,
  material: THREE.Material
): THREE.Mesh {
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number): THREE.Vector3 {
      const a = t * coils * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * radius, (t - 0.5) * height, Math.sin(a) * radius);
    }
  }
  const geo = trackGeo(new THREE.TubeGeometry(new Helix(), coils * 10, wireRadius, 5, false));
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Wheel-arch flare lip: a flattened torus arc in the YZ plane, centred on
 * the wheel centre, opening downward. Position it at the body side.
 */
export function archFlare(
  trackGeo: TrackGeo,
  archRadius: number,
  tube: number,
  material: THREE.Material
): THREE.Mesh {
  const arc = Math.PI + 0.16;
  const geo = trackGeo(new THREE.TorusGeometry(archRadius, tube, 8, 28, arc));
  geo.rotateY(Math.PI / 2); // torus plane XY -> ZY, arc over the top
  geo.rotateX(-(arc - Math.PI) / 2); // centre the arc on vertical
  const mesh = new THREE.Mesh(geo, material);
  mesh.scale.x = 0.62;
  mesh.castShadow = true;
  return mesh;
}

/** Dark half-shell that closes a wheel well so you cannot see through the body. */
export function wheelWellShell(
  trackGeo: TrackGeo,
  archRadius: number,
  width: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = trackGeo(
    new THREE.CylinderGeometry(archRadius, archRadius, width, 28, 1, true, 0, Math.PI)
  );
  geo.rotateZ(Math.PI / 2); // axis -> X, half-shell on top, open side down
  const mesh = new THREE.Mesh(geo, material);
  mesh.material = material;
  return mesh;
}

export interface DetailedWheelOptions {
  radius: number;
  width: number;
  /** +1 for the right side of the car, -1 for the left (rim dish faces out). */
  side: 1 | -1;
  tireMat: THREE.Material;
  rimMat: THREE.Material;
  accentMat: THREE.Material;
  hubMat: THREE.Material;
  /** Tread block count around the tire; 0 for a smooth street tire. */
  treadBlocks?: number;
  /** Rim face style. */
  rimStyle?: 'dish' | 'spoke' | 'beadlock';
  rimRadiusRatio?: number;
}

/**
 * A wheel that reads as a wheel from the chase camera: bulged sidewalls,
 * instanced tread blocks, a recessed rim with spokes/beadlock ring and lug
 * nuts. Axle is X, origin is the hub centre; add it to the spinner group.
 */
export function detailedWheel(trackGeo: TrackGeo, opts: DetailedWheelOptions): THREE.Group {
  const { radius: r, width: w, side } = opts;
  const rimR = r * (opts.rimRadiusRatio ?? 0.52);
  const group = new THREE.Group();

  // Tire carcass: lathe profile gives rounded shoulders instead of a
  // sharp-edged cylinder.
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rimR * 0.92, -w / 2),
    new THREE.Vector2(r * 0.8, -w / 2),
    new THREE.Vector2(r * 0.94, -w * 0.42),
    new THREE.Vector2(r * 0.995, -w * 0.2),
    new THREE.Vector2(r * 0.995, w * 0.2),
    new THREE.Vector2(r * 0.94, w * 0.42),
    new THREE.Vector2(r * 0.8, w / 2),
    new THREE.Vector2(rimR * 0.92, w / 2),
  ];
  const tireGeo = trackGeo(new THREE.LatheGeometry(profile, 36));
  tireGeo.rotateZ(Math.PI / 2); // lathe axis Y -> axle X
  const tire = new THREE.Mesh(tireGeo, opts.tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  group.add(tire);

  // Tread blocks, two staggered chevron rows, one InstancedMesh per wheel.
  const treadCount = opts.treadBlocks ?? 18;
  if (treadCount > 0) {
    const blockGeo = trackGeo(
      new THREE.BoxGeometry(w * 0.34, r * 0.08, ((2 * Math.PI * r) / treadCount) * 0.62)
    );
    const tread = new THREE.InstancedMesh(blockGeo, opts.tireMat, treadCount * 2);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3(1, 1, 1);
    let idx = 0;
    for (let row = 0; row < 2; row++) {
      const rowX = (row === 0 ? -1 : 1) * w * 0.21;
      const chevron = (row === 0 ? 1 : -1) * side * 0.42;
      for (let i = 0; i < treadCount; i++) {
        const a = ((i + row * 0.5) / treadCount) * Math.PI * 2;
        p.set(rowX, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
        e.set(a, chevron, 0, 'YXZ');
        // Rotate the block so its height points radially outward.
        q.setFromEuler(new THREE.Euler(-a, 0, 0));
        const qYaw = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, chevron, 0));
        q.multiply(qYaw);
        m.compose(p, q, s);
        tread.setMatrixAt(idx++, m);
      }
    }
    tread.castShadow = true;
    group.add(tread);
  }

  // Rim barrel (recessed) + outer lip ring.
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(rimR, rimR, w * 0.86, 28, 1, true));
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, opts.rimMat);
  group.add(barrel);

  const faceX = side * (w / 2 - 0.015);
  const lipGeo = trackGeo(new THREE.TorusGeometry(rimR * 0.97, r * 0.045, 7, 30));
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, opts.rimMat);
  lip.position.x = faceX;
  group.add(lip);

  // Dished face plate set into the barrel so the rim has depth.
  const dishGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.8, w * 0.16, 28));
  dishGeo.rotateZ(Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, opts.rimStyle === 'dish' ? opts.rimMat : opts.tireMat);
  dish.position.x = side * (w / 2 - w * 0.3);
  group.add(dish);

  if (opts.rimStyle === 'spoke' || opts.rimStyle === 'beadlock') {
    const spokeCount = 5;
    const spokeGeo = trackGeo(
      new RoundedBoxGeometry(w * 0.1, rimR * 0.92, rimR * 0.34, 1, 0.025)
    );
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, opts.rimMat);
      spoke.position.set(
        side * (w / 2 - w * 0.055),
        Math.cos(a) * rimR * 0.44,
        Math.sin(a) * rimR * 0.44
      );
      spoke.rotation.x = -a;
      group.add(spoke);
    }
    // Dark windows between spokes read as real rim openings.
    const windowGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.88, rimR * 0.88, 0.02, 28));
    windowGeo.rotateZ(Math.PI / 2);
    const windows = new THREE.Mesh(windowGeo, opts.tireMat);
    windows.position.x = side * (w / 2 - w * 0.09);
    group.add(windows);
  }

  // Hub + lug nuts.
  const hubGeo = trackGeo(new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, w * 0.2, 16));
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, opts.hubMat);
  hub.position.x = side * (w / 2 - w * 0.05);
  group.add(hub);

  const lugGeo = trackGeo(new THREE.CylinderGeometry(r * 0.035, r * 0.035, w * 0.12, 6));
  lugGeo.rotateZ(Math.PI / 2);
  const lugs = new THREE.InstancedMesh(lugGeo, opts.hubMat, 6);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    m.makeTranslation(
      side * (w / 2 - w * 0.04),
      Math.cos(a) * rimR * 0.55,
      Math.sin(a) * rimR * 0.55
    );
    lugs.setMatrixAt(i, m);
  }
  group.add(lugs);

  // Accent pinstripe ring tying the wheel to the paint colour.
  const ringGeo = trackGeo(new THREE.TorusGeometry(rimR * 1.04, r * 0.022, 5, 32));
  ringGeo.rotateY(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, opts.accentMat);
  ring.position.x = side * (w / 2 + 0.004);
  group.add(ring);

  mergeStaticMeshes(group, trackGeo);
  return group;
}

/**
 * Merge a group's direct static meshes by material into one mesh per
 * material. Detailed bodies are built from 100+ small parts; without this
 * each part is a draw call, multiplied by every remote player in the room.
 * InstancedMesh children and nested groups are left alone. Materials are
 * shared, so paint/light changes through material references still work.
 */
export function mergeStaticMeshes(
  group: THREE.Group,
  trackGeo: TrackGeo,
  exclude?: ReadonlySet<THREE.Material>
): void {
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of [...group.children]) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) continue;
    if (Array.isArray(mesh.material) || exclude?.has(mesh.material)) continue;
    const list = byMaterial.get(mesh.material) ?? [];
    list.push(mesh);
    byMaterial.set(mesh.material, list);
  }

  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    let castShadow = false;
    let receiveShadow = false;
    for (const mesh of meshes) {
      mesh.updateMatrix();
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      // Keep only the attributes every part shares, so merging cannot fail
      // on a stray attribute from one geometry type.
      for (const name of Object.keys(geo.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
      }
      if (!geo.attributes.uv) {
        const count = geo.attributes.position.count;
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      geo.applyMatrix4(mesh.matrix);
      parts.push(geo);
      castShadow = castShadow || mesh.castShadow;
      receiveShadow = receiveShadow || mesh.receiveShadow;
    }
    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    if (!merged) continue;
    trackGeo(merged);
    const mergedMesh = new THREE.Mesh(merged, material);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    for (const mesh of meshes) group.remove(mesh);
    group.add(mergedMesh);
  }
}
