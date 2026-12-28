import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import type { TruckColorId } from './types';
import { createModelVehicle } from './modelVehicle';
import { coilSpring, tubeBetween } from './vehicleParts';

/**
 * Dune Buggy: Kenney Toy Car Kit CC0 drag racer on an open-wheel track,
 * with A-arms, coil springs and a whip flag. See public/models/LICENSES.md.
 * Staggered wheels: front r0.68, rear r0.85 around a 0.78 pivot height.
 */
export function createDuneBuggy(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  return createModelVehicle(
    textures,
    {
      url: '/models/buggy.gltf',
      wheelRadius: 0.78,
      wheelPositions: {
        fl: { x: -1.45, z: -1.476, yOffset: -0.1 },
        fr: { x: 1.45, z: -1.476, yOffset: -0.1 },
        rl: { x: -1.55, z: 1.824, yOffset: 0.07 },
        rr: { x: 1.55, z: 1.824, yOffset: 0.07 },
      },
      shadowSize: [4.6, 6.4],
      buildExtras: ({ chassisGroup, materials, trackGeo }) => {
        // A-arms + coil springs connecting the narrow body to the wheels.
        const corners = [
          { side: -1, z: -1.476, x: 1.45, y: 0.68 },
          { side: 1, z: -1.476, x: 1.45, y: 0.68 },
          { side: -1, z: 1.824, x: 1.55, y: 0.85 },
          { side: 1, z: 1.824, x: 1.55, y: 0.85 },
        ];
        corners.forEach(({ side, z, x, y }) => {
          chassisGroup.add(
            tubeBetween(
              trackGeo,
              new THREE.Vector3(side * 0.55, y + 0.25, z - 0.45),
              new THREE.Vector3(side * (x - 0.15), y, z),
              0.045,
              materials.trim
            )
          );
          chassisGroup.add(
            tubeBetween(
              trackGeo,
              new THREE.Vector3(side * 0.55, y + 0.25, z + 0.45),
              new THREE.Vector3(side * (x - 0.15), y, z),
              0.045,
              materials.trim
            )
          );
          const spring = coilSpring(trackGeo, 0.13, 0.55, 5, 0.032, materials.accent);
          spring.position.set(side * 0.95, y + 0.42, z);
          spring.rotation.z = side > 0 ? 0.5 : -0.5;
          chassisGroup.add(spring);
        });

        // Front light bar.
        const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.09, 0.09)), materials.trim);
        bar.position.set(0, 1.55, -2.35);
        chassisGroup.add(bar);
        [-0.36, 0, 0.36].forEach((lx) => {
          const lampGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14));
          lampGeo.rotateX(Math.PI / 2);
          const lamp = new THREE.Mesh(lampGeo, materials.headlight);
          lamp.position.set(lx, 1.55, -2.42);
          chassisGroup.add(lamp);
        });

        // Whip antenna with a fluttering flag.
        const flagPivot = new THREE.Group();
        flagPivot.position.set(-0.75, 1.7, 2.35);
        chassisGroup.add(flagPivot);
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.035, 1.9, 8)), materials.trim);
        pole.position.y = 0.95;
        flagPivot.add(pole);
        const flag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.34, 0.62)), materials.accent);
        flag.position.set(0, 1.72, 0.33);
        flagPivot.add(flag);

        return (elapsed, speed) => {
          flagPivot.rotation.z = Math.sin(elapsed * 6) * 0.06;
          flagPivot.rotation.x = Math.min(0.35, Math.abs(speed) * 0.012) + Math.sin(elapsed * 9) * 0.04;
        };
      },
    },
    initialColorId
  );
}
