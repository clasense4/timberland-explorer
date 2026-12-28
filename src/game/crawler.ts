import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import type { TruckColorId } from './types';
import { createModelVehicle } from './modelVehicle';
import { coilSpring, detailedWheel, tubeBetween } from './vehicleParts';

/**
 * Rock Crawler: RGS_Dev CC0 SUV, lifted on oversized wheels with visible
 * coil springs, link arms and a rear spare. See public/models/LICENSES.md.
 */
export function createRockCrawler(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  return createModelVehicle(
    textures,
    {
      url: '/models/crawler.gltf',
      wheelRadius: 0.88,
      wheelPositions: {
        fl: { x: -1.54, z: -1.68 },
        fr: { x: 1.54, z: -1.68 },
        rl: { x: -1.54, z: 1.68 },
        rr: { x: 1.54, z: 1.68 },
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
                new THREE.Vector3(side * 1.45, 0.88, wz),
                0.05,
                materials.trim
              )
            );
          });
        });

        // Rear spare wheel matching the road wheels.
        const spare = detailedWheel(trackGeo, {
          radius: 0.8,
          width: 0.55,
          side: 1,
          tireMat: materials.tire,
          rimMat: materials.trim,
          accentMat: materials.accent,
          hubMat: materials.rim,
          treadBlocks: 14,
          rimStyle: 'beadlock',
          rimRadiusRatio: 0.52,
        });
        spare.position.set(0, 1.95, 2.78);
        spare.rotation.y = -Math.PI / 2;
        chassisGroup.add(spare);

        // Snorkel up the right A-pillar.
        chassisGroup.add(
          tubeBetween(
            trackGeo,
            new THREE.Vector3(1.42, 1.5, -1.95),
            new THREE.Vector3(1.42, 2.85, -1.55),
            0.09,
            materials.trim
          )
        );
        const snorkelHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.2, 0.42)), materials.trim);
        snorkelHead.position.set(1.42, 2.92, -1.62);
        chassisGroup.add(snorkelHead);
      },
    },
    initialColorId
  );
}
