import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { MonsterTruckRig } from './truck';
import type { TruckColorId } from './types';
import { createModelVehicle } from './modelVehicle';
import { roundedBox } from './vehicleParts';

/**
 * Rally GT: Kayque Rotondo CC0 Faisca RS rally hatch with a rear LED bar
 * and boost flames. See public/models/LICENSES.md.
 */
export function createRallyCar(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  return createModelVehicle(
    textures,
    {
      url: '/models/rally.gltf',
      wheelRadius: 0.62,
      wheelPositions: {
        fl: { x: -1.26, z: -1.48 },
        fr: { x: 1.26, z: -1.48 },
        rl: { x: -1.26, z: 1.48 },
        rr: { x: 1.26, z: 1.48 },
      },
      shadowSize: [4.2, 6.0],
      buildExtras: ({ chassisGroup, materials, trackGeo }) => {

        // Rear LED light bar.
        const ledBar = new THREE.Mesh(roundedBox(trackGeo, 1.7, 0.16, 0.08, 0.04), materials.taillight);
        ledBar.position.set(0, 1.62, 2.58);
        chassisGroup.add(ledBar);

        // Boost flame cones at the exhausts.
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const flames: THREE.Mesh[] = [];
        [-0.5, 0.5].forEach((fx) => {
          const geo = trackGeo(new THREE.ConeGeometry(0.16, 0.9, 12));
          geo.rotateX(-Math.PI / 2);
          const flame = new THREE.Mesh(geo, flameMat);
          flame.position.set(fx, 0.62, 2.72);
          chassisGroup.add(flame);
          flames.push(flame);
        });

        return (elapsed, speed) => {
          const boost = THREE.MathUtils.clamp((Math.abs(speed) - 24) / 18, 0, 1);
          flameMat.opacity = boost * (0.55 + Math.sin(elapsed * 40) * 0.2);
          flames.forEach((flame, i) => {
            const s = boost * (1 + Math.sin(elapsed * 34 + i * 2) * 0.25);
            flame.scale.set(Math.max(s, 0.001), Math.max(s, 0.001), Math.max(s, 0.001));
          });
        };
      },
    },
    initialColorId
  );
}
