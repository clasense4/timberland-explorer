import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import type { TruckColorId } from './types';
import { createModelVehicle } from './modelVehicle';
import { coilSpring, tubeBetween } from './vehicleParts';

/**
 * Rock Crawler: Kayque Rotondo CC0 Caatinga cross-country SUV, lifted on
 * oversized wheels with visible coil springs and link arms. See public/models/LICENSES.md.
 */
export function createRockCrawler(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  return createModelVehicle(
    textures,
    {
      url: '/models/crawler.gltf',
      wheelRadius: 0.8,
      wheelPositions: {
        fl: { x: -1.5, z: -1.68 },
        fr: { x: 1.5, z: -1.68 },
        rl: { x: -1.5, z: 1.68 },
        rr: { x: 1.5, z: 1.68 },
      },
      shadowSize: [4.6, 6.2],
      buildExtras: ({ chassisGroup, materials, trackGeo }) => {
        // Coil-over suspension + link arms reaching the outboard wheels.
        [-1, 1].forEach((side) => {
          [-1.68, 1.68].forEach((wz) => {
            const spring = coilSpring(trackGeo, 0.16, 0.72, 5, 0.04, materials.accent);
            spring.position.set(side * 1.18, 1.15, wz);
            spring.rotation.z = side > 0 ? 0.35 : -0.35;
            chassisGroup.add(spring);
            chassisGroup.add(
              tubeBetween(
                trackGeo,
                new THREE.Vector3(side * 0.7, 0.85, wz * 0.72),
                new THREE.Vector3(side * 1.42, 0.8, wz),
                0.05,
                materials.trim
              )
            );
          });
        });

      },
    },
    initialColorId
  );
}
