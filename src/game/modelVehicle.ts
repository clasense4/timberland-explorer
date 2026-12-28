import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ProceduralTextureSet } from './textures';
import { TRUCK_COLORS, type TruckColorId } from './types';
import { applyFresnelRimLight } from './optics';
import { roundedBox, type TrackGeo } from './vehicleParts';
import type { MonsterTruckRig } from './truck';

/**
 * Rig backed by a preprocessed CC0 GLB model (see public/models/LICENSES.md).
 * Model convention: front = -Z, ground = Y0, nodes `body` and
 * `wheel-fl/fr/rl/rr` with origins at the hub centres, materials named
 * paint/accent/trim/glass/tire/rim/headlight/taillight. Materials are
 * re-created per instance so paint colour and night lights stay per-vehicle
 * (including remote players). A simple placeholder shows until load.
 */

export interface VehicleMaterials {
  paint: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  tire: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
}

export interface ModelVehicleConfig {
  url: string;
  wheelRadius: number;
  /** Pivot positions per corner; y is set from wheelRadius by the engine. */
  wheelPositions: Record<'fl' | 'fr' | 'rl' | 'rr', { x: number; z: number; yOffset?: number }>;
  shadowSize: [number, number];
  buildExtras?: (ctx: {
    chassisGroup: THREE.Group;
    materials: VehicleMaterials;
    trackGeo: TrackGeo;
  }) => MonsterTruckRig['updateExtras'];
}

export function makeVehicleMaterials(
  paintHex: number | string,
  accentHex: number | string,
  accentEmissive = false
): VehicleMaterials {
  return {
    paint: applyFresnelRimLight(
      new THREE.MeshPhysicalMaterial({
        color: paintHex,
        roughness: 0.38,
        metalness: 0.15,
        clearcoat: 0.35,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.5,
      }),
      { color: 0xfff8eb, intensity: 0.2, power: 3.9, skyMix: 0.38, cacheKey: 'veh_paint' }
    ),
    accent: new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.45,
      metalness: 0.1,
      emissive: accentEmissive ? accentHex : 0x000000,
      emissiveIntensity: accentEmissive ? 0.25 : 0,
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.85, metalness: 0.1 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x1a2733,
      roughness: 0.12,
      metalness: 0.4,
      envMapIntensity: 0.9,
    }),
    tire: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.95, metalness: 0.02 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xc7ccd4, roughness: 0.35, metalness: 0.65 }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff3cf,
      emissive: 0xffdf9e,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xdc2626,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    }),
  };
}

export function remapModelMaterials(model: THREE.Object3D, materials: VehicleMaterials): void {
  const byName = new Map<string, THREE.Material>(Object.entries(materials));
  // `painttex` is a livery texture whose main colour was neutralised to
  // near-white in preprocessing; tint it with the paint colour per instance.
  let paintTex: THREE.MeshStandardMaterial | undefined;
  const remap = (m: THREE.Material): THREE.Material => {
    if (m.name === 'painttex') {
      if (!paintTex) {
        paintTex = (m as THREE.MeshStandardMaterial).clone();
        paintTex.color.copy(materials.paint.color);
        const list = (materials.paint.userData.texMats ??= []) as THREE.MeshStandardMaterial[];
        list.push(paintTex);
      }
      return paintTex;
    }
    return byName.get(m.name) ?? m;
  };
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(remap) : remap(mesh.material);
  });
}

const loader = new GLTFLoader();
const modelCache = new Map<string, Promise<THREE.Group>>();

export function loadModel(url: string): Promise<THREE.Group> {
  let pending = modelCache.get(url);
  if (!pending) {
    pending = loader.loadAsync(url).then((gltf) => gltf.scene);
    modelCache.set(url, pending);
  }
  return pending;
}

export function createModelVehicle(
  textures: ProceduralTextureSet,
  config: ModelVehicleConfig,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo: TrackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  const colorOf = (id: TruckColorId) => TRUCK_COLORS.find((c) => c.id === id) ?? TRUCK_COLORS[0];
  const initial = colorOf(initialColorId);

  const materials = makeVehicleMaterials(initial.hex, initial.accentHex);

  // Wheel pivots/spinners exist immediately; model wheels slot in on load.
  const wheelPivots = {} as MonsterTruckRig['wheelPivots'];
  const wheelSpinners = {} as MonsterTruckRig['wheelSpinners'];
  (Object.keys(config.wheelPositions) as Array<keyof typeof config.wheelPositions>).forEach((corner) => {
    const pos = config.wheelPositions[corner];
    const pivot = new THREE.Group();
    pivot.position.set(pos.x, config.wheelRadius, pos.z);
    root.add(pivot);
    const spinner = new THREE.Group();
    pivot.add(spinner);
    wheelPivots[corner] = pivot;
    wheelSpinners[corner] = spinner;
  });

  // Placeholder until the GLB arrives (also the offline fallback).
  const placeholder = new THREE.Group();
  const placeholderBody = new THREE.Mesh(
    roundedBox(trackGeo, config.shadowSize[0] * 0.55, config.wheelRadius * 1.5, config.shadowSize[1] * 0.78, 0.18),
    materials.paint
  );
  placeholderBody.position.y = config.wheelRadius * 1.35;
  placeholderBody.castShadow = true;
  placeholder.add(placeholderBody);
  chassisGroup.add(placeholder);
  const placeholderWheels: THREE.Mesh[] = [];
  (Object.keys(config.wheelPositions) as Array<keyof typeof config.wheelPositions>).forEach((corner) => {
    const geo = trackGeo(new THREE.CylinderGeometry(config.wheelRadius, config.wheelRadius, 0.5, 20));
    geo.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(geo, materials.tire);
    wheel.castShadow = true;
    wheelSpinners[corner].add(wheel);
    placeholderWheels.push(wheel);
  });

  const updateExtras = config.buildExtras?.({ chassisGroup, materials, trackGeo });

  let disposed = false;
  loadModel(config.url)
    .then((scene) => {
      if (disposed) return;
      const model = scene.clone(true);
      remapModelMaterials(model, materials);
      placeholder.removeFromParent();
      placeholderWheels.forEach((w) => w.removeFromParent());
      for (const child of [...model.children]) {
        const corner = child.name.replace('wheel-', '') as keyof typeof config.wheelPositions;
        if (child.name.startsWith('wheel-') && corner in config.wheelPositions) {
          child.position.set(0, config.wheelPositions[corner].yOffset ?? 0, 0);
          child.rotation.set(0, 0, 0);
          wheelSpinners[corner].add(child);
        } else {
          chassisGroup.add(child);
        }
      }
    })
    .catch((err) => {
      console.warn(`Vehicle model failed to load (${config.url}), keeping placeholder`, err);
    });

  const shadowGeo = trackGeo(new THREE.PlaneGeometry(config.shadowSize[0], config.shadowSize[1]));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.05, 0);
  root.add(contactShadow);

  const positions = Object.values(config.wheelPositions);
  return {
    root,
    chassisGroup,
    contactShadow,
    wheelPivots,
    wheelSpinners,
    wheelRadius: config.wheelRadius,
    halfTrack: Math.max(...positions.map((p) => Math.abs(p.x))),
    halfWheelbase: Math.max(...positions.map((p) => Math.abs(p.z))),
    setPaintColor: (colorId) => {
      const c = colorOf(colorId);
      materials.paint.color.set(c.hex);
      materials.accent.color.set(c.accentHex);
      ((materials.paint.userData.texMats ?? []) as THREE.MeshStandardMaterial[]).forEach((m) =>
        m.color.set(c.hex)
      );
    },
    setLightsNightMode: (isNight) => {
      materials.headlight.emissiveIntensity = isNight ? 2.4 : 0.25;
      materials.taillight.emissiveIntensity = isNight ? 1.8 : 0.35;
    },
    updateExtras,
    dispose: () => {
      disposed = true;
      geometries.forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      shadowMat.dispose();
    },
  };
}
