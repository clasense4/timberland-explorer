import type * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { TruckColorId } from './types';
import { createModelVehicle } from './modelVehicle';

export interface MonsterTruckRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  wheelPivots: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelSpinners: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelRadius: number;
  halfTrack?: number;
  halfWheelbase?: number;
  setPaintColor: (colorId: TruckColorId) => void;
  setLightsNightMode: (isNight: boolean) => void;
  updateExtras?: (elapsed: number, speed: number) => void;
  dispose: () => void;
}

/** Monster Truck: RGS_Dev CC0 model, see public/models/LICENSES.md. */
export function createMonsterTruck(
  textures: ProceduralTextureSet,
  initialColorId: TruckColorId = 'crimson'
): MonsterTruckRig {
  return createModelVehicle(
    textures,
    {
      url: '/models/truck.gltf',
      wheelRadius: 1.02,
      wheelPositions: {
        fl: { x: -1.906, z: -1.78 },
        fr: { x: 1.906, z: -1.78 },
        rl: { x: -1.906, z: 1.78 },
        rr: { x: 1.906, z: 1.78 },
      },
      shadowSize: [5.6, 6.8],
    },
    initialColorId
  );
}
