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

export type RoofTopperId = 'none' | 'crown' | 'flag' | 'siren';

export interface RoofTopperOption {
  id: RoofTopperId;
  label: string;
}

export const ROOF_TOPPERS: RoofTopperOption[] = [
  { id: 'none', label: 'None' },
  { id: 'crown', label: 'Crown' },
  { id: 'flag', label: 'Flag' },
  { id: 'siren', label: 'Siren' },
];

export type EmoteId = 'wave' | 'laugh' | 'heart' | 'star';

export interface EmoteOption {
  id: EmoteId;
  emoji: string;
  label: string;
}

export const EMOTE_OPTIONS: EmoteOption[] = [
  { id: 'wave', emoji: '👋', label: 'Wave' },
  { id: 'laugh', emoji: '😂', label: 'Laugh' },
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'star', emoji: '⭐', label: 'Star' },
];

export type MapId = 'timberland' | 'canyon' | 'city' | 'ice' | 'village' | 'grand';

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
    id: 'village',
    label: 'Maplebrook Village',
    title: 'Maplebrook Village',
    shortLabel: 'Village',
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
    id: 'ice',
    label: 'Frostbite Glacier',
    title: 'Frostbite Glacier',
    shortLabel: 'Ice',
  },
  {
    id: 'grand',
    label: 'Grand Frontier (4 Biomes)',
    title: 'Grand Frontier',
    shortLabel: 'All',
  },
];

export type MusicTrackId = 'off' | 'meadow' | 'desert' | 'synth';

export interface MusicTrackOption {
  id: MusicTrackId;
  label: string;
  shortLabel: string;
}

export const MUSIC_TRACKS: MusicTrackOption[] = [
  { id: 'meadow', label: 'Sunny Cruise', shortLabel: 'Sunny' },
  { id: 'desert', label: 'Sunset Groove', shortLabel: 'Groove' },
  { id: 'synth', label: 'Aurora Synth', shortLabel: 'Synth' },
  { id: 'off', label: 'Music Off', shortLabel: 'Off' },
];

export type VehicleType = 'truck' | 'buggy' | 'crawler' | 'rally';

export interface VehicleOption {
  id: VehicleType;
  label: string;
  shortLabel: string;
  role: string;
  speedRating: number;
  climbRating: number;
  jumpRating: number;
}

export const VEHICLE_OPTIONS: VehicleOption[] = [
  {
    id: 'truck',
    label: 'Monster Truck',
    shortLabel: 'Truck',
    role: 'Heavy all-rounder',
    speedRating: 66,
    climbRating: 80,
    jumpRating: 78,
  },
  {
    id: 'buggy',
    label: 'Dune Buggy',
    shortLabel: 'Buggy',
    role: 'Agile sand rail',
    speedRating: 86,
    climbRating: 64,
    jumpRating: 95,
  },
  {
    id: 'crawler',
    label: 'Rock Crawler',
    shortLabel: 'Crawler',
    role: 'High-torque climber',
    speedRating: 58,
    climbRating: 98,
    jumpRating: 68,
  },
  {
    id: 'rally',
    label: 'Rally GT',
    shortLabel: 'Rally',
    role: 'Turbo road rocket',
    speedRating: 98,
    climbRating: 55,
    jumpRating: 84,
  },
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

export type MultiplayerStatus = 'offline' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  mapId: MapId;
  vehicleType: VehicleType;
  colorId: TruckColorId;
  topperId?: RoofTopperId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steer: number;
  airborne: boolean;
  inWater: boolean;
}

export interface RemotePlayerMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
}

export interface BoostPadSpec {
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
}

export interface PlayerRecords {
  bestAirTime: number;
  bestJumpDist: number;
  totalStarsLifetime: number;
}

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number;
  starsCollected: number;
  totalStars: number;
  zoneName: string;
  inWater: boolean;
  airborne: boolean;
  boostPadActive: boolean;
  webglLost: boolean;
  truckX: number;
  truckZ: number;
  truckYaw: number;
  uncollectedStars: { x: number; z: number }[];
  npcMarkers: NpcMarker[];
  remotePlayers: RemotePlayerMarker[];
  celebrating: boolean;
  helperMode: boolean;
  photoMode: boolean;
  mapId: MapId;
  vehicleType: VehicleType;
  records: PlayerRecords;
  recordToast?: string;
  fps: number;
  dirtLevel: number;
  dirtLabel: string;
  dirtCssHex: string;
  headlightsOn: boolean;
  weatherMode: 'auto' | 'clear' | 'rain' | 'snow' | 'dust';
  activeWeather: 'clear' | 'rain' | 'snow' | 'dust';
}

export interface GraphicsSettings {
  proceduralNoise: boolean;
  normalMapping: boolean;
  roughnessMap: boolean;
  ambientOcclusion: boolean;
  softShadow: boolean;
  subsurfaceScattering: boolean;
  planarReflections: boolean;
  waterCaustics: boolean;
  fresnelRimLight: boolean;
  volumetricFog: boolean;
  emissiveBloom: boolean;
  filmicToneMapping: boolean;
  showFps: boolean;
}

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  proceduralNoise: true,
  normalMapping: true,
  roughnessMap: true,
  ambientOcclusion: true,
  softShadow: true,
  subsurfaceScattering: true,
  planarReflections: true,
  waterCaustics: true,
  fresnelRimLight: true,
  volumetricFog: true,
  emissiveBloom: true,
  filmicToneMapping: true,
  showFps: true,
};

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
