export type TruckColorId = 'crimson' | 'tangerine' | 'emerald' | 'cobalt' | 'sunburst';

export interface TruckColorOption {
  id: TruckColorId;
  label: string;
  hex: string;
  accentHex: string;
}

export const TRUCK_COLORS: TruckColorOption[] = [
  { id: 'crimson', label: 'Trail Red', hex: '#d93829', accentHex: '#f59e0b' },
  { id: 'tangerine', label: 'Timber Orange', hex: '#ea580c', accentHex: '#fde047' },
  { id: 'emerald', label: 'Pine Green', hex: '#16a34a', accentHex: '#a3e635' },
  { id: 'cobalt', label: 'Alpine Blue', hex: '#2563eb', accentHex: '#38bdf8' },
  { id: 'sunburst', label: 'Sunburst Gold', hex: '#eab308', accentHex: '#f97316' },
];

export type MapId = 'timberland' | 'canyon' | 'city' | 'grand';

export interface MapOption {
  id: MapId;
  label: string;
  title: string;
  shortLabel: string;
}

export const MAP_OPTIONS: MapOption[] = [
  {
    id: 'timberland',
    label: 'Timberland Valley',
    title: 'Timberland Explorer',
    shortLabel: 'Forest',
  },
  {
    id: 'canyon',
    label: 'Red Rock Canyon',
    title: 'Red Rock Canyon',
    shortLabel: 'Canyon',
  },
  {
    id: 'city',
    label: 'Metro Skyline',
    title: 'Metro Skyline',
    shortLabel: 'City',
  },
  {
    id: 'grand',
    label: 'Grand Frontier (4 Biomes)',
    title: 'Grand Frontier',
    shortLabel: 'All 4',
  },
];

export type VehicleType = 'truck' | 'buggy';

export interface VehicleOption {
  id: VehicleType;
  label: string;
  shortLabel: string;
}

export const VEHICLE_OPTIONS: VehicleOption[] = [
  { id: 'truck', label: 'Monster Truck', shortLabel: 'Truck' },
  { id: 'buggy', label: 'Dune Buggy', shortLabel: 'Buggy' },
];

export type TimeOfDay = 'morning' | 'sunset' | 'starlight';

export type CameraMode = 'chase' | 'wide' | 'hood';

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  jump: boolean;
}

export interface NpcMarker {
  x: number;
  z: number;
  yaw: number;
  role: 'traffic' | 'friend';
  following: boolean;
}

export type PhotoFilter = 'none' | 'warm' | 'cool' | 'noir';

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number;
  starsCollected: number;
  totalStars: number;
  zoneName: string;
  inWater: boolean;
  airborne: boolean;
  webglLost: boolean;
  truckX: number;
  truckZ: number;
  truckYaw: number;
  uncollectedStars: { x: number; z: number }[];
  npcMarkers: NpcMarker[];
  celebrating: boolean;
  helperMode: boolean;
  photoMode: boolean;
  mapId: MapId;
  vehicleType: VehicleType;
}

export interface RampSpec {
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  height: number;
}

export interface BridgeSpec {
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  deckHeight: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
  topY?: number;
}

export interface ZoneLabel {
  name: string;
  x: number;
  z: number;
}
