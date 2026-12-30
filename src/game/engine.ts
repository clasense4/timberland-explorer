import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ProceduralAudio } from './audio';
import { createDuneBuggy } from './buggy';
import { createRockCrawler } from './crawler';
import { createRallyCar } from './rally';
import {
  WATER_LEVEL,
  createTerrainAndWater,
  getGrandBiomeWeights,
  getMapBounds,
  getMapBridges,
  getMapRamps,
  getZoneNameAt,
  groundHeightAt,
  sampleBoostPadAt,
  sampleRampAt,
  setActiveTerrainMap,
  surfaceHeightAt,
  type RampSample,
} from './terrain';
import { createProceduralTextures } from './textures';
import { setSSSEnabled, updateSSSLighting } from './sss';
import {
  PlanarReflectionRig,
  opticsGlobalUniforms,
  setFresnelRimEnabled,
  setWaterCausticsEnabled,
  updateOpticsLighting,
} from './optics';
import { PostFxPipeline } from './postfx';
import { createMonsterTruck } from './truck';
import { MultiplayerClient } from './network';
import {
  buildRoofTopper,
  createEmoteBubble,
  createSoccerBallTexture,
  type RoofTopperRig,
} from './toppers';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  type CameraMode,
  type EmoteId,
  type GraphicsSettings,
  type HudSnapshot,
  type InputState,
  type MapId,
  type MultiplayerStatus,
  type MusicTrackId,
  type PhotoFilter,
  type PlayerRecords,
  type RemotePlayerMarker,
  type RemotePlayerSnapshot,
  type RoofTopperId,
  type TimeOfDay,
  type TruckColorId,
  type VehicleType,
} from './types';
import { createNpcTrafficRig } from './npcVehicles';
import { createWorldProps } from './worldProps';
import { setVehicleDirtUniforms } from './dirtShader';
import { createHeadlightBeamRig, type HeadlightBeamRig } from './headlightBeams';
import {
  computeVehicleLightState,
  cycleHeadlightMode as cycleHeadlightModeUtil,
  resolveBiomeDirt,
  stepDirtAccumulation,
  type HeadlightMode,
} from './vehicleRealism';
import {
  WEATHER_PROFILES,
  createInitialWeatherState,
  cycleWeatherMode as cycleWeatherModeUtil,
  resolveBiomeWeather,
  stepWeatherState,
  type WeatherMode,
  type WeatherState,
} from './weatherLogic';
import { createWeatherSystem, type WeatherSystem } from './weatherSystem';
import { TRUCK_COLORS } from './types';

const TOPPER_ANCHORS: Record<VehicleType, { y: number; z: number; scale: number }> = {
  truck: { y: 4.02, z: -0.35, scale: 1.0 },
  buggy: { y: 2.18, z: 0.35, scale: 0.85 },
  crawler: { y: 2.9, z: 0.35, scale: 1.0 },
  rally: { y: 2.38, z: 0.35, scale: 0.78 },
};

const EXHAUST_ANCHORS: Record<VehicleType, { x: number; y: number; z: number }> = {
  truck: { x: 0.95, y: 3.55, z: 1.15 },
  buggy: { x: 0.42, y: 0.95, z: 2.9 },
  crawler: { x: 0.58, y: 1.05, z: 2.68 },
  rally: { x: 0.5, y: 0.62, z: 2.66 },
};

const HEADLIGHT_ANCHORS: Record<VehicleType, { halfW: number; y: number; zFront: number }> = {
  truck: { halfW: 0.9, y: 1.98, zFront: -2.52 },
  buggy: { halfW: 0.48, y: 1.14, zFront: -2.14 },
  crawler: { halfW: 0.78, y: 2.06, zFront: -2.42 },
  rally: { halfW: 0.78, y: 1.04, zFront: -2.42 },
};

const _hoodEyeWorld = new THREE.Vector3();

interface ActiveEmote {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
  target: THREE.Object3D;
  baseY: number;
  life: number;
  maxLife: number;
}

interface SkidMarkItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

interface RemotePlayerRig {
  id: string;
  name: string;
  vehicleType: VehicleType;
  colorId: TruckColorId;
  topperId: RoofTopperId;
  topperRig: RoofTopperRig | null;
  vehicle: ReturnType<typeof createMonsterTruck>;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTexture: THREE.CanvasTexture;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  steer: number;
  speed: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  targetPitch: number;
  targetRoll: number;
  targetSteer: number;
  targetSpeed: number;
  wheelSpin: number;
  hopOffset: number;
  hopVelY: number;
}

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _camDesired = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _forwardVec = new THREE.Vector3();
const _rampSample: RampSample = {
  height: 0,
  slope: 0,
  lipSlope: 0,
  upX: 0,
  upZ: 1,
  t: 0,
};
const _rampSampleLead: RampSample = {
  height: 0,
  slope: 0,
  lipSlope: 0,
  upX: 0,
  upZ: 1,
  t: 0,
};

interface VehicleSpec {
  scale: number;
  maxSpeed: number;
  boostMaxSpeed: number;
  accel: number;
  boostAccel: number;
  reverseMax: number;
  turnRate: number;
  restSag: number;
  maxComp: number;
  hoodHeight: number;
  hoodForward: number;
  roofHeight: number;
  maxClimbStep: number;
  rollFactor: number;
  jumpVelocity: number;
  airGravityUp: number;
  airGravityDown: number;
  rampLaunchBoost: number;
}

const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  truck: {
    scale: 0.75,
    maxSpeed: 24,
    boostMaxSpeed: 36,
    accel: 22,
    boostAccel: 36,
    reverseMax: -12,
    turnRate: 2.55,
    restSag: 0.26,
    maxComp: 0.54,
    hoodHeight: 2.28,
    hoodForward: 1.18,
    roofHeight: 2.72,
    maxClimbStep: 1.15,
    rollFactor: 3.2,
    jumpVelocity: 11.4,
    airGravityUp: 14.2,
    airGravityDown: 17.8,
    rampLaunchBoost: 1.18,
  },
  buggy: {
    scale: 0.86,
    maxSpeed: 31,
    boostMaxSpeed: 45,
    accel: 32,
    boostAccel: 50,
    reverseMax: -15,
    turnRate: 3.15,
    restSag: 0.21,
    maxComp: 0.44,
    hoodHeight: 1.82,
    hoodForward: 1.08,
    roofHeight: 1.96,
    maxClimbStep: 0.95,
    rollFactor: 2.1,
    jumpVelocity: 12.8,
    airGravityUp: 13.0,
    airGravityDown: 16.6,
    rampLaunchBoost: 1.24,
  },
  crawler: {
    scale: 0.82,
    maxSpeed: 21,
    boostMaxSpeed: 31,
    accel: 25,
    boostAccel: 38,
    reverseMax: -11,
    turnRate: 2.85,
    restSag: 0.28,
    maxComp: 0.58,
    hoodHeight: 2.38,
    hoodForward: 1.22,
    roofHeight: 2.95,
    maxClimbStep: 1.48,
    rollFactor: 2.6,
    jumpVelocity: 10.8,
    airGravityUp: 14.8,
    airGravityDown: 18.4,
    rampLaunchBoost: 1.12,
  },
  rally: {
    scale: 0.9,
    maxSpeed: 36,
    boostMaxSpeed: 54,
    accel: 38,
    boostAccel: 62,
    reverseMax: -18,
    turnRate: 3.35,
    restSag: 0.16,
    maxComp: 0.34,
    hoodHeight: 1.66,
    hoodForward: 1.16,
    roofHeight: 1.88,
    maxClimbStep: 0.85,
    rollFactor: 1.35,
    jumpVelocity: 10.6,
    airGravityUp: 13.8,
    airGravityDown: 17.4,
    rampLaunchBoost: 1.32,
  },
};

interface SkyPreset {
  bg: number;
  fog: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  isNight: boolean;
}

const SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0x9ad4f5,
    fog: 0xaedcf5,
    fogDensity: 0.00155,
    sunColor: 0xfff3d6,
    sunIntensity: 2.1,
    sunPos: [75, 110, 58],
    hemiSky: 0x9fd8ff,
    hemiGround: 0x3f5e36,
    hemiIntensity: 0.95,
    isNight: false,
  },
  sunset: {
    bg: 0xf4a261,
    fog: 0xeb9458,
    fogDensity: 0.00185,
    sunColor: 0xffb36b,
    sunIntensity: 2.25,
    sunPos: [-110, 42, -68],
    hemiSky: 0xffcda3,
    hemiGround: 0x3c2c2e,
    hemiIntensity: 0.85,
    isNight: false,
  },
  starlight: {
    bg: 0x132036,
    fog: 0x16243b,
    fogDensity: 0.00195,
    sunColor: 0xa5c8ff,
    sunIntensity: 1.05,
    sunPos: [55, 95, -70],
    hemiSky: 0x4b6a9b,
    hemiGround: 0x18251e,
    hemiIntensity: 0.65,
    isNight: true,
  },
};

const CANYON_SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0x89ccf0,
    fog: 0xeed4b5,
    fogDensity: 0.00145,
    sunColor: 0xffe8bd,
    sunIntensity: 2.35,
    sunPos: [82, 118, 52],
    hemiSky: 0x9be0ff,
    hemiGround: 0x9c5a34,
    hemiIntensity: 0.98,
    isNight: false,
  },
  sunset: {
    bg: 0xe9724c,
    fog: 0xd96b43,
    fogDensity: 0.00175,
    sunColor: 0xff9f5a,
    sunIntensity: 2.4,
    sunPos: [-120, 36, -65],
    hemiSky: 0xffb587,
    hemiGround: 0x5c2d1f,
    hemiIntensity: 0.86,
    isNight: false,
  },
  starlight: {
    bg: 0x101830,
    fog: 0x18203c,
    fogDensity: 0.00185,
    sunColor: 0xa5c4ff,
    sunIntensity: 1.12,
    sunPos: [58, 92, -68],
    hemiSky: 0x506aa3,
    hemiGround: 0x3b221a,
    hemiIntensity: 0.68,
    isNight: true,
  },
};

const CITY_SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0x8ec8f6,
    fog: 0xdcebf7,
    fogDensity: 0.0014,
    sunColor: 0xfff6e8,
    sunIntensity: 2.2,
    sunPos: [92, 128, 66],
    hemiSky: 0xa6dcff,
    hemiGround: 0x5b6673,
    hemiIntensity: 0.96,
    isNight: false,
  },
  sunset: {
    bg: 0xef8d64,
    fog: 0xdf8b6c,
    fogDensity: 0.0017,
    sunColor: 0xffb478,
    sunIntensity: 2.3,
    sunPos: [-125, 42, -72],
    hemiSky: 0xffc6a8,
    hemiGround: 0x383d4a,
    hemiIntensity: 0.85,
    isNight: false,
  },
  starlight: {
    bg: 0x0c1528,
    fog: 0x101c34,
    fogDensity: 0.00175,
    sunColor: 0x9ec5ff,
    sunIntensity: 1.05,
    sunPos: [65, 102, -72],
    hemiSky: 0x4b6aa8,
    hemiGround: 0x1f2838,
    hemiIntensity: 0.72,
    isNight: true,
  },
};

const GRAND_SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0x90ccf6,
    fog: 0xdcebf7,
    fogDensity: 0.00095,
    sunColor: 0xfff8ec,
    sunIntensity: 2.25,
    sunPos: [105, 138, 72],
    hemiSky: 0xb2e1ff,
    hemiGround: 0x737d85,
    hemiIntensity: 1.0,
    isNight: false,
  },
  sunset: {
    bg: 0xed926a,
    fog: 0xdfa080,
    fogDensity: 0.0011,
    sunColor: 0xffba82,
    sunIntensity: 2.3,
    sunPos: [-135, 48, -76],
    hemiSky: 0xffcca8,
    hemiGround: 0x454a5c,
    hemiIntensity: 0.88,
    isNight: false,
  },
  starlight: {
    bg: 0x0b162a,
    fog: 0x10203a,
    fogDensity: 0.00125,
    sunColor: 0xa9d2ff,
    sunIntensity: 1.15,
    sunPos: [70, 112, -78],
    hemiSky: 0x5280bf,
    hemiGround: 0x223044,
    hemiIntensity: 0.78,
    isNight: true,
  },
};

const ICE_SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0xaad8f7,
    fog: 0xdff2ff,
    fogDensity: 0.00115,
    sunColor: 0xf8fbff,
    sunIntensity: 2.15,
    sunPos: [92, 128, 66],
    hemiSky: 0xc2ebff,
    hemiGround: 0x89a9c2,
    hemiIntensity: 1.05,
    isNight: false,
  },
  sunset: {
    bg: 0xf2a8c2,
    fog: 0xdcc0d8,
    fogDensity: 0.00125,
    sunColor: 0xffd0b5,
    sunIntensity: 2.1,
    sunPos: [-125, 42, -72],
    hemiSky: 0xffd8e4,
    hemiGround: 0x5d728a,
    hemiIntensity: 0.9,
    isNight: false,
  },
  starlight: {
    bg: 0x08182b,
    fog: 0x0e2a3f,
    fogDensity: 0.0013,
    sunColor: 0x99f6e4,
    sunIntensity: 1.25,
    sunPos: [64, 110, -76],
    hemiSky: 0x2dd4bf,
    hemiGround: 0x1e334a,
    hemiIntensity: 0.85,
    isNight: true,
  },
};

const VILLAGE_SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  morning: {
    bg: 0x8ec9f2,
    fog: 0xd9eef7,
    fogDensity: 0.00125,
    sunColor: 0xfff5de,
    sunIntensity: 2.3,
    sunPos: [98, 118, 62],
    hemiSky: 0xb7e4ff,
    hemiGround: 0x5c7d48,
    hemiIntensity: 0.96,
    isNight: false,
  },
  sunset: {
    bg: 0xf09c68,
    fog: 0xe6a77e,
    fogDensity: 0.00155,
    sunColor: 0xffc082,
    sunIntensity: 2.35,
    sunPos: [-122, 38, -68],
    hemiSky: 0xffd0aa,
    hemiGround: 0x4b5540,
    hemiIntensity: 0.86,
    isNight: false,
  },
  starlight: {
    bg: 0x0d1a2e,
    fog: 0x13243b,
    fogDensity: 0.0016,
    sunColor: 0xb3d1ff,
    sunIntensity: 1.08,
    sunPos: [62, 104, -70],
    hemiSky: 0x4d73b3,
    hemiGround: 0x263529,
    hemiIntensity: 0.72,
    isNight: true,
  },
};

function getSkyPreset(mapId: MapId, timeOfDay: TimeOfDay): SkyPreset {
  if (mapId === 'grand') return GRAND_SKY_PRESETS[timeOfDay];
  if (mapId === 'village') return VILLAGE_SKY_PRESETS[timeOfDay];
  if (mapId === 'ice') return ICE_SKY_PRESETS[timeOfDay];
  if (mapId === 'canyon') return CANYON_SKY_PRESETS[timeOfDay];
  if (mapId === 'city') return CITY_SKY_PRESETS[timeOfDay];
  return SKY_PRESETS[timeOfDay];
}

interface ParticleItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  isWater: boolean;
  r: number;
  g: number;
  b: number;
}

interface WaterRippleItem {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface FireworkItem {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

export class MonsterTruckGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private reflectionRig: PlanarReflectionRig | null = null;
  private postFx: PostFxPipeline | null = null;
  private opticsElapsed = 0;
  private fog: THREE.FogExp2;
  private envRT: THREE.WebGLRenderTarget;

  private textures: ReturnType<typeof createProceduralTextures>;
  private terrainRig: ReturnType<typeof createTerrainAndWater>;
  private truck: ReturnType<typeof createMonsterTruck>;
  private worldProps: ReturnType<typeof createWorldProps>;
  private npcTraffic: ReturnType<typeof createNpcTrafficRig>;
  private companionsEnabled = true;
  public audio: ProceduralAudio;

  // Real-time multiplayer state (Cloudflare Worker + Durable Object WebSocket relay)
  private network: MultiplayerClient;
  private remotePlayers = new Map<string, RemotePlayerRig>();
  private onMultiplayerChange?: (status: MultiplayerStatus, message?: string) => void;
  private isRemoteMapSync = false;

  // Particle pool for tire dust, water splashes & prop smash sparks
  private readonly PARTICLE_MAX = 180;
  private particles: ParticleItem[] = [];
  private particleGeo: THREE.BufferGeometry;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleMat: THREE.PointsMaterial;
  private particleCursor = 0;

  // Expanding 3D water ripple rings pool
  private rippleGeo: THREE.RingGeometry;
  private ripples: WaterRippleItem[] = [];
  private rippleCursor = 0;
  private waterRippleTimer = 0;

  // Sky fireworks particle pool (triggered on collecting all stars)
  private readonly FIREWORK_MAX = 220;
  private fireworks: FireworkItem[] = [];
  private fireworkGeo: THREE.BufferGeometry;
  private fireworkPositions: Float32Array;
  private fireworkColors: Float32Array;
  private fireworkMat: THREE.PointsMaterial;
  private fireworkCursor = 0;
  private celebrating = false;
  private celebrationTriggered = false;
  private fireworkShowTimer = 0;
  private fireworkBurstTimer = 0;

  // Vehicle state
  private pos = new THREE.Vector3(0, 1.5, 8);
  private velY = 0;
  private yaw = 0;
  private speed = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private pitchAngle = 0;
  private pitchVel = 0;
  private rollAngle = 0;
  private rollVel = 0;
  private wheelTravel: [number, number, number, number] = [0, 0, 0, 0];
  private chassisBounce = 0;
  private chassisBounceVel = 0;
  private airborne = false;
  private airTime = 0;
  private peakFallVel = 0;
  private prevAvgGroundY = 0;
  private prevFrontGroundY = 0;
  private prevRearGroundY = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpCooldown = 0;
  private recentClimbVel = 0;
  private rampLipTimer = 0;
  private rampLipVel = 0;
  private launchAssistTimer = 0;
  private wasInWater = false;
  private rpm = 850;
  private gear = 1;

  // Mouse look-around orbit state
  private isDraggingLook = false;
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private orbitZoomScale = 1.0;

  // Mode & input state
  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    boost: false,
    jump: false,
  };
  private cameraMode: CameraMode = 'chase';
  private timeOfDay: TimeOfDay = 'morning';
  private mapId: MapId = 'timberland';
  private vehicleType: VehicleType = 'truck';
  private truckColor: TruckColorId = 'crimson';
  private roofTopper: RoofTopperId = 'none';
  private localTopperRig: RoofTopperRig | null = null;
  private headlightBeams: HeadlightBeamRig;
  private headlightMode: HeadlightMode = 'auto';
  private headlightsOn = false;
  private dirtLevel = 0;
  private dirtWetness = 0;
  private dirtLabel = 'Mud';
  private dirtCssHex = '#7c5a3c';
  private wiperTimer = 0;
  private weatherSystem: WeatherSystem;
  private weatherMode: WeatherMode = 'auto';
  private weatherState: WeatherState = createInitialWeatherState('rain');
  private readonly _weatherTintColor = new THREE.Color();
  private readonly _weatherFogColor = new THREE.Color();
  private readonly _weatherBgColor = new THREE.Color();
  private exhaustGroup: THREE.Group;
  private exhaustOuterGeo: THREE.BufferGeometry;
  private exhaustInnerGeo: THREE.BufferGeometry;
  private exhaustOuterMat: THREE.MeshBasicMaterial;
  private exhaustInnerMat: THREE.MeshBasicMaterial;
  private exhaustCones: THREE.Object3D[] = [];
  private skidGeo: THREE.PlaneGeometry;
  private skidMarks: SkidMarkItem[] = [];
  private skidCursor = 0;
  private skidTimer = 0;
  private activeEmotes: ActiveEmote[] = [];
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private ballShadowGeo: THREE.CircleGeometry;
  private ballShadowMat: THREE.MeshBasicMaterial;
  private ballGeo: THREE.SphereGeometry;
  private ballTex: THREE.CanvasTexture;
  private ballMat: THREE.MeshStandardMaterial;
  private ballRadius = 2.15;
  private ballPos = new THREE.Vector3(-10.5, 2.5, -2.0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSoundCooldown = 0;
  private starsCollected = 0;
  private boostPadTimer = 0;
  private boostPadCooldown = 0;
  private records: PlayerRecords = MonsterTruckGameEngine.loadRecords();
  private jumpStartX = 0;
  private jumpStartZ = 0;
  private wasAirborneForRecord = false;
  private recordToast?: string;
  private recordToastTimer = 0;
  private helperMode = false;
  private helperArrowGroup: THREE.Group;
  private helperArrowGeo1: THREE.BufferGeometry;
  private helperArrowGeo2: THREE.BufferGeometry;
  private helperArrowMat: THREE.MeshBasicMaterial;
  private helperArrowOutlineMat: THREE.MeshBasicMaterial;
  private helperArrowYaw = 0;
  private photoMode = false;
  private photoFilter: PhotoFilter = 'none';
  private webglLost = false;
  private graphicsSettings: GraphicsSettings = { ...DEFAULT_GRAPHICS_SETTINGS };
  private noiseTextures = new Set<THREE.Texture>();

  // Loop & lifecycle
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudTimer = 0;
  private fpsFrames = 0;
  private fpsAccumMs = 0;
  private fpsLastTime = performance.now();
  private currentFps = 0;
  private particleEmitTimer = 0;
  private animalCheckTimer = 0;
  private resizeObserver: ResizeObserver | null = null;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.audio = new ProceduralAudio();

    // 1. Acquire WebGL2 context directly before creating WebGLRenderer so disabled WebGL
    //    environments fail cleanly without emitting THREE.WebGLRenderer console errors.
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const acquireWebGL2 = (antialias: boolean) => {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        depth: true,
        stencil: false,
        antialias,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      });
      return gl ? { canvas, gl, antialias } : null;
    };
    const acquired = acquireWebGL2(true) ?? acquireWebGL2(false);
    if (!acquired) {
      throw new Error('WEBGL_UNAVAILABLE');
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas: acquired.canvas,
      context: acquired.gl,
      antialias: acquired.antialias,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });

    // 2. Detect software WebGL directly from the active context (no extra context created/lost)
    this.isSoftwareGl = (() => {
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Disabled/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss & mouse look-around listeners
    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    canvas.addEventListener('dblclick', this.handleDoubleClick);

    // 3. Scene, Environment Map (RoomEnvironment), Fog, Camera
    this.scene = new THREE.Scene();
    setActiveTerrainMap(this.mapId);
    const initialPreset = getSkyPreset(this.mapId, this.timeOfDay);
    this.scene.background = new THREE.Color(initialPreset.bg);
    this.fog = new THREE.FogExp2(initialPreset.fog, initialPreset.fogDensity);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = initialPreset.isNight ? 0.1 : this.timeOfDay === 'sunset' ? 0.18 : 0.22;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.3, 2400);

    // 4. Outdoor 2-Light Rig
    this.hemiLight = new THREE.HemisphereLight(
      initialPreset.hemiSky,
      initialPreset.hemiGround,
      initialPreset.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initialPreset.sunColor, initialPreset.sunIntensity);
    this.sunLight.position.set(...initialPreset.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.radius = 4.2;
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 290;
    const d = 72;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    updateSSSLighting(this.sunLight, this.camera, initialPreset.isNight);
    if (!this.isSoftwareGl) {
      this.reflectionRig = new PlanarReflectionRig(width, height);
      this.postFx = new PostFxPipeline(this.renderer, width, height);
    }

    // 5. Procedural Textures, Terrain, Monster Truck & Forest Props
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.noiseTextures.add(this.textures.terrainDetailMap);
    this.noiseTextures.add(this.textures.carPaintNoiseMap);
    this.noiseTextures.add(this.textures.chassisNoiseMap);

    this.terrainRig = createTerrainAndWater(this.textures, this.mapId);
    this.scene.add(this.terrainRig.group);

    this.truck = this.buildVehicle(this.vehicleType, this.truckColor);
    this.pos.y = surfaceHeightAt(this.pos.x, this.pos.z);
    this.prevAvgGroundY = this.pos.y;
    this.prevFrontGroundY = this.pos.y;
    this.prevRearGroundY = this.pos.y;
    this.truck.root.position.copy(this.pos);
    this.scene.add(this.truck.root);
    this.headlightBeams = createHeadlightBeamRig(this.isSoftwareGl);
    this.attachHeadlightBeams();
    this.weatherSystem = createWeatherSystem(this.isSoftwareGl);
    this.scene.add(this.weatherSystem.group);

    // Exhaust turbo flame cones attached to chassisGroup rear
    this.exhaustGroup = new THREE.Group();
    this.exhaustOuterGeo = new THREE.ConeGeometry(0.28, 1.35, 10);
    this.exhaustOuterGeo.rotateX(Math.PI / 2);
    this.exhaustOuterGeo.translate(0, 0, 0.68);
    this.exhaustInnerGeo = new THREE.ConeGeometry(0.15, 0.92, 8);
    this.exhaustInnerGeo.rotateX(Math.PI / 2);
    this.exhaustInnerGeo.translate(0, 0, 0.44);
    this.exhaustOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff6b00,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
      depthWrite: false,
    });
    this.exhaustInnerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.96,
      toneMapped: false,
      depthWrite: false,
    });
    [-1, 1].forEach(() => {
      const pair = new THREE.Group();
      const outer = new THREE.Mesh(this.exhaustOuterGeo, this.exhaustOuterMat);
      const inner = new THREE.Mesh(this.exhaustInnerGeo, this.exhaustInnerMat);
      pair.add(outer);
      pair.add(inner);
      pair.visible = false;
      this.exhaustGroup.add(pair);
      this.exhaustCones.push(pair);
    });
    this.attachExhaustFlames();
    this.attachLocalTopper();

    // Giant bouncy soccer ball stunt toy near spawn
    this.ballTex = createSoccerBallTexture();
    this.ballGeo = new THREE.SphereGeometry(this.ballRadius, 24, 18);
    this.ballMat = new THREE.MeshStandardMaterial({
      map: this.ballTex,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });
    this.ballMesh = new THREE.Mesh(this.ballGeo, this.ballMat);
    this.ballMesh.castShadow = true;
    this.ballMesh.receiveShadow = true;
    this.ballShadowGeo = new THREE.CircleGeometry(this.ballRadius * 0.92, 20);
    this.ballShadowGeo.rotateX(-Math.PI / 2);
    this.ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.ballShadow = new THREE.Mesh(this.ballShadowGeo, this.ballShadowMat);
    this.resetSoccerBall();
    this.scene.add(this.ballMesh);
    this.scene.add(this.ballShadow);

    // Tire skid / drift mark ring buffer
    this.skidGeo = new THREE.PlaneGeometry(0.56, 1.05);
    this.skidGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 140; i++) {
      const sMat = new THREE.MeshBasicMaterial({
        color: 0x1e293b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const sMesh = new THREE.Mesh(this.skidGeo, sMat);
      sMesh.visible = false;
      this.scene.add(sMesh);
      this.skidMarks.push({ mesh: sMesh, mat: sMat, active: false, life: 0, maxLife: 10.0 });
    }

    this.worldProps = createWorldProps(this.textures, this.mapId);
    this.scene.add(this.worldProps.group);

    this.npcTraffic = createNpcTrafficRig(this.textures, this.mapId);
    this.scene.add(this.npcTraffic.group);

    this.network = new MultiplayerClient({
      onStatus: (status, message) => {
        if (status === 'offline') {
          this.clearRemotePlayers();
        }
        this.onMultiplayerChange?.(status, message);
        this.emitHud();
      },
      onWelcome: ({ mapId, collectedStars, players }) => {
        this.clearRemotePlayers();
        if (mapId && mapId !== this.mapId) {
          this.isRemoteMapSync = true;
          this.setMap(mapId);
          this.isRemoteMapSync = false;
        }
        collectedStars.forEach((idx) => this.applyRemoteStarCollect(idx));
        players.forEach((p) => this.upsertRemotePlayer(p));
        this.emitHud();
      },
      onPlayerJoined: (player) => {
        this.upsertRemotePlayer(player);
        this.emitHud();
      },
      onPlayerLeft: (playerId) => {
        this.removeRemotePlayer(playerId);
        this.emitHud();
      },
      onPlayerState: (st) => {
        const rig = this.remotePlayers.get(st.playerId);
        if (!rig) return;
        rig.targetX = st.x;
        rig.targetY = st.y;
        rig.targetZ = st.z;
        rig.targetYaw = st.yaw;
        rig.targetPitch = st.pitch;
        rig.targetRoll = st.roll;
        rig.targetSpeed = st.speed;
        rig.targetSteer = st.steer;
      },
      onPlayerCustomize: ({ playerId, name, vehicleType, colorId, topperId }) => {
        const rig = this.remotePlayers.get(playerId);
        if (!rig) return;
        if (name !== rig.name) {
          rig.name = name;
          this.drawRemoteNameTag(rig);
        }
        const nextTopper = topperId ?? rig.topperId;
        if (vehicleType !== rig.vehicleType) {
          rig.topperRig?.dispose();
          rig.topperRig = null;
          this.scene.remove(rig.vehicle.root);
          rig.vehicle.dispose();
          rig.vehicleType = vehicleType;
          rig.colorId = colorId;
          rig.topperId = nextTopper;
          rig.vehicle = this.buildVehicle(vehicleType, colorId);
          rig.vehicle.root.position.set(rig.x, rig.y + rig.hopOffset, rig.z);
          rig.vehicle.root.add(rig.labelSprite);
          this.scene.add(rig.vehicle.root);
          this.attachTopperToRig(rig);
        } else {
          if (colorId !== rig.colorId) {
            rig.colorId = colorId;
            rig.vehicle.setPaintColor(colorId);
          }
          if (nextTopper !== rig.topperId) {
            rig.topperId = nextTopper;
            this.attachTopperToRig(rig);
          }
        }
        this.emitHud();
      },
      onPlayerHorn: (playerId) => {
        const rig = this.remotePlayers.get(playerId);
        if (!rig) return;
        rig.hopVelY = Math.max(rig.hopVelY, 4.2);
        const dist = Math.hypot(rig.x - this.pos.x, rig.z - this.pos.z);
        if (dist < 140) {
          this.audio.playFriendBeep(true);
        }
      },
      onPlayerEmote: (playerId, emote) => {
        const rig = this.remotePlayers.get(playerId);
        if (!rig) return;
        this.spawnEmoteAbove(rig.vehicle.root, emote, VEHICLE_SPECS[rig.vehicleType].roofHeight + 2.6);
        const dist = Math.hypot(rig.x - this.pos.x, rig.z - this.pos.z);
        if (dist < 160) {
          this.audio.playEmote(emote);
        }
      },
      onMapChange: (nextMap) => {
        if (nextMap === this.mapId) return;
        this.isRemoteMapSync = true;
        this.setMap(nextMap);
        this.isRemoteMapSync = false;
      },
      onStarCollect: (starIndex) => {
        this.applyRemoteStarCollect(starIndex);
      },
    });

    // 6. Particle Pool, Water Ripple Pool & Sky Firework Pool Setup
    this.particlePositions = new Float32Array(this.PARTICLE_MAX * 3);
    this.particleColors = new Float32Array(this.PARTICLE_MAX * 3);
    for (let i = 0; i < this.PARTICLE_MAX; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        isWater: false,
        r: 0.78,
        g: 0.68,
        b: 0.52,
      });
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 1.45,
      map: this.textures.particleMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    particlePoints.frustumCulled = false;
    this.scene.add(particlePoints);

    // Expanding water ripple rings
    this.rippleGeo = new THREE.RingGeometry(0.42, 0.78, 24);
    this.rippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xe0f7ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const rMesh = new THREE.Mesh(this.rippleGeo, rMat);
      rMesh.visible = false;
      rMesh.position.set(0, WATER_LEVEL + 0.05, 0);
      this.scene.add(rMesh);
      this.ripples.push({
        mesh: rMesh,
        mat: rMat,
        active: false,
        life: 0,
        maxLife: 0.9,
        maxScale: 5.0,
      });
    }

    // Sky Fireworks sparks
    this.fireworkPositions = new Float32Array(this.FIREWORK_MAX * 3);
    this.fireworkColors = new Float32Array(this.FIREWORK_MAX * 3);
    for (let i = 0; i < this.FIREWORK_MAX; i++) {
      this.fireworks.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1.2,
        r: 1,
        g: 0.8,
        b: 0.2,
      });
      this.fireworkPositions[i * 3 + 1] = -999;
    }
    this.fireworkGeo = new THREE.BufferGeometry();
    this.fireworkGeo.setAttribute('position', new THREE.BufferAttribute(this.fireworkPositions, 3));
    this.fireworkGeo.setAttribute('color', new THREE.BufferAttribute(this.fireworkColors, 3));
    this.fireworkMat = new THREE.PointsMaterial({
      size: 2.1,
      map: this.textures.particleMap,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireworkPoints = new THREE.Points(this.fireworkGeo, this.fireworkMat);
    fireworkPoints.frustumCulled = false;
    this.scene.add(fireworkPoints);

    // 7. Helper Mode 3D Floating Guide Arrow (unified extruded arrow with crisp dark outline)
    this.helperArrowGroup = new THREE.Group();
    this.helperArrowMat = new THREE.MeshBasicMaterial({
      color: 0xffc300,
      toneMapped: false,
    });
    this.helperArrowOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      side: THREE.BackSide,
    });

    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 1.32);      // Tip (+Y -> -Z after rotateX)
    arrowShape.lineTo(0.86, 0.22);   // Right barb outer
    arrowShape.lineTo(0.32, 0.22);   // Right neck inner
    arrowShape.lineTo(0.32, -0.92);  // Right tail
    arrowShape.lineTo(-0.32, -0.92); // Left tail
    arrowShape.lineTo(-0.32, 0.22);  // Left neck inner
    arrowShape.lineTo(-0.86, 0.22);  // Left barb outer
    arrowShape.closePath();

    const coreDepth = 0.22;
    this.helperArrowGeo1 = new THREE.ExtrudeGeometry(arrowShape, {
      depth: coreDepth,
      bevelEnabled: false,
    });
    this.helperArrowGeo1.translate(0, 0, -coreDepth / 2);
    this.helperArrowGeo1.rotateX(-Math.PI / 2);
    const arrowCore = new THREE.Mesh(this.helperArrowGeo1, this.helperArrowMat);
    arrowCore.renderOrder = 10;
    this.helperArrowGroup.add(arrowCore);

    const outlineDepth = 0.34;
    this.helperArrowGeo2 = new THREE.ExtrudeGeometry(arrowShape, {
      depth: outlineDepth,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.1,
      bevelSegments: 1,
    });
    this.helperArrowGeo2.translate(0, 0, -outlineDepth / 2);
    this.helperArrowGeo2.rotateX(-Math.PI / 2);
    const arrowOutline = new THREE.Mesh(this.helperArrowGeo2, this.helperArrowOutlineMat);
    arrowOutline.renderOrder = 9;
    this.helperArrowGroup.add(arrowOutline);

    this.helperArrowGroup.visible = false;
    this.scene.add(this.helperArrowGroup);

    // Initial camera placement behind the scaled monster truck
    this.camera.position.set(0, this.pos.y + 5.0, this.pos.z + 11.0);
    this.camera.lookAt(this.pos.x, this.pos.y + 1.8, this.pos.z - 4);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.emitHud();
    this.clock.start();
    this.scheduleNextTick();
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.audio.unlock();
    this.isDraggingLook = true;
    this.dragPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingLook || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.orbitYawOffset -= dx * 0.0072;
    this.orbitPitchOffset = THREE.MathUtils.clamp(
      this.orbitPitchOffset + dy * 0.0055,
      -0.25,
      0.85
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isDraggingLook || e.pointerId !== this.dragPointerId) return;
    this.isDraggingLook = false;
    this.dragPointerId = null;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.orbitZoomScale = THREE.MathUtils.clamp(
      this.orbitZoomScale + e.deltaY * 0.0008,
      this.photoMode ? 0.42 : 0.65,
      this.photoMode ? 2.5 : 1.95
    );
  };

  private handleDoubleClick = (): void => {
    this.recenterCamera();
  };

  public recenterCamera(): void {
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.orbitZoomScale = 1.0;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglLost = true;
    this.emitHud();
  };

  private handleContextRestored = (): void => {
    this.webglLost = false;
    this.emitHud();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.reflectionRig?.resize(width, height);
    this.postFx?.resize(width, height);
  };

  public setInputKey(key: keyof InputState, down: boolean): void {
    const wasDown = this.input[key];
    this.input[key] = down;
    if (key === 'jump' && down && !wasDown) {
      this.jumpBufferTimer = 0.14;
    }
    if (down) {
      this.audio.unlock();
    }
  }

  public triggerJump(): void {
    this.jumpBufferTimer = 0.14;
    this.audio.unlock();
  }

  private buildVehicle(type: VehicleType, color: TruckColorId): ReturnType<typeof createMonsterTruck> {
    const spec = VEHICLE_SPECS[type];
    let rig: ReturnType<typeof createMonsterTruck>;
    switch (type) {
      case 'buggy':
        rig = createDuneBuggy(this.textures, color);
        break;
      case 'crawler':
        rig = createRockCrawler(this.textures, color);
        break;
      case 'rally':
        rig = createRallyCar(this.textures, color);
        break;
      default:
        rig = createMonsterTruck(this.textures, color);
        break;
    }
    rig.root.scale.setScalar(spec.scale);
    rig.setLightsNightMode(getSkyPreset(this.mapId, this.timeOfDay).isNight);
    this.applyGraphicsToObject(rig.root, false);
    return rig;
  }

  private attachExhaustFlames(): void {
    const ex = EXHAUST_ANCHORS[this.vehicleType];
    this.truck.chassisGroup.add(this.exhaustGroup);
    this.exhaustCones[0].position.set(-ex.x, ex.y, ex.z);
    this.exhaustCones[1].position.set(ex.x, ex.y, ex.z);
  }

  private attachLocalTopper(): void {
    if (this.localTopperRig) {
      this.localTopperRig.group.parent?.remove(this.localTopperRig.group);
      this.localTopperRig.dispose();
      this.localTopperRig = null;
    }
    if (this.roofTopper === 'none') return;
    const anchor = TOPPER_ANCHORS[this.vehicleType];
    const rig = buildRoofTopper(this.roofTopper);
    rig.group.position.set(0, anchor.y, anchor.z);
    rig.group.scale.setScalar(anchor.scale);
    this.truck.chassisGroup.add(rig.group);
    this.localTopperRig = rig;
  }

  private attachTopperToRig(remote: RemotePlayerRig): void {
    if (remote.topperRig) {
      remote.topperRig.group.parent?.remove(remote.topperRig.group);
      remote.topperRig.dispose();
      remote.topperRig = null;
    }
    if (remote.topperId === 'none') return;
    const anchor = TOPPER_ANCHORS[remote.vehicleType];
    const rig = buildRoofTopper(remote.topperId);
    rig.group.position.set(0, anchor.y, anchor.z);
    rig.group.scale.setScalar(anchor.scale);
    remote.vehicle.chassisGroup.add(rig.group);
    remote.topperRig = rig;
  }

  public setRoofTopper(topper: RoofTopperId): void {
    this.roofTopper = topper;
    this.attachLocalTopper();
    this.chassisBounceVel = Math.max(this.chassisBounceVel, 1.4);
    this.network.sendCustomize(this.vehicleType, this.truckColor, undefined, this.roofTopper);
  }

  private resetSoccerBall(): void {
    const bx = this.mapId === 'village' ? -18.5 : -10.5;
    const bz = this.mapId === 'village' ? -28.0 : -2.0;
    const by = surfaceHeightAt(bx, bz, this.mapId) + this.ballRadius;
    this.ballPos.set(bx, by, bz);
    this.ballVel.set(0, 0, 0);
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.set(0, 0, 0);
  }

  private clearSkidMarks(): void {
    for (let i = 0; i < this.skidMarks.length; i++) {
      this.skidMarks[i].active = false;
      this.skidMarks[i].mesh.visible = false;
    }
  }

  private emitSkidMark(x: number, y: number, z: number, yaw: number): void {
    const sk = this.skidMarks[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.skidMarks.length;
    sk.active = true;
    sk.life = 0;
    sk.maxLife = 9.5;
    sk.mesh.visible = true;
    sk.mesh.position.set(x, y + 0.09, z);
    sk.mesh.rotation.set(0, yaw, 0);
    sk.mat.color.setHex(this.mapId === 'ice' ? 0x475569 : 0x18181b);
    sk.mat.opacity = 0.52;
  }

  private spawnEmoteAbove(target: THREE.Object3D, emote: EmoteId, baseY: number): void {
    const { sprite, texture, mat } = createEmoteBubble(emote);
    sprite.position.set(0, baseY, 0);
    target.add(sprite);
    this.activeEmotes.push({ sprite, texture, mat, target, baseY, life: 0, maxLife: 2.5 });
  }

  public triggerEmote(emote: EmoteId): void {
    this.audio.playEmote(emote);
    const spec = VEHICLE_SPECS[this.vehicleType];
    this.spawnEmoteAbove(this.truck.root, emote, spec.roofHeight / spec.scale + 1.85);
    this.chassisBounceVel += 1.2;
    this.network.sendEmote(emote);
  }

  public setTruckColor(colorId: TruckColorId): void {
    this.truckColor = colorId;
    this.truck.setPaintColor(colorId);
    this.network.sendCustomize(this.vehicleType, this.truckColor, undefined, this.roofTopper);
  }

  public setVehicleType(type: VehicleType): void {
    if (type === this.vehicleType) return;
    this.vehicleType = type;

    if (this.localTopperRig) {
      this.localTopperRig.group.parent?.remove(this.localTopperRig.group);
      this.localTopperRig.dispose();
      this.localTopperRig = null;
    }
    this.exhaustGroup.parent?.remove(this.exhaustGroup);
    this.headlightBeams.group.parent?.remove(this.headlightBeams.group);

    this.scene.remove(this.truck.root);
    this.truck.dispose();

    this.truck = this.buildVehicle(type, this.truckColor);
    this.truck.root.position.copy(this.pos);
    this.truck.root.rotation.order = 'YXZ';
    this.truck.root.rotation.set(this.pitchAngle, this.yaw, this.rollAngle);
    this.scene.add(this.truck.root);
    this.attachExhaustFlames();
    this.attachLocalTopper();
    this.attachHeadlightBeams();
    this.truck.setCockpitVisible?.(this.cameraMode === 'hood');

    // Subtle hop so the vehicle swap feels tactile
    this.chassisBounceVel = 2.2;
    if (this.cameraMode === 'hood') {
      this.recenterCamera();
      this.updateCamera(1);
    }
    this.network.sendCustomize(this.vehicleType, this.truckColor, undefined, this.roofTopper);
    this.emitHud();
  }

  private attachHeadlightBeams(): void {
    const a = HEADLIGHT_ANCHORS[this.vehicleType];
    this.headlightBeams.setSpread(a.halfW, a.y, a.zFront);
    this.truck.root.add(this.headlightBeams.group);
  }

  public setHeadlightMode(mode: HeadlightMode): void {
    this.headlightMode = mode;
    this.headlightsOn =
      mode === 'on' || (mode === 'auto' && (this.timeOfDay === 'starlight' || this.timeOfDay === 'sunset'));
    this.emitHud();
  }

  public cycleHeadlightMode(): HeadlightMode {
    const next = cycleHeadlightModeUtil(this.headlightMode);
    this.setHeadlightMode(next);
    return next;
  }

  public washVehicle(): void {
    this.dirtLevel = 0;
    this.dirtWetness = 0.68;
    this.wiperTimer = Math.max(this.wiperTimer, 1.8);
    setVehicleDirtUniforms(0, 0.4, 0.3, 0.2, 0.68);
    this.emitHud();
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    const biomeWeights = getGrandBiomeWeights(this.pos.x, this.pos.z);
    const target = resolveBiomeWeather(this.mapId, mode, {
      forest: biomeWeights.wood,
      canyon: biomeWeights.desert,
      city: biomeWeights.city,
      ice: biomeWeights.ice,
    });
    const nextState = createInitialWeatherState(target);
    this.weatherState = nextState;
    this.weatherSystem.snapTo(nextState, this.timeOfDay);

    const skyPreset = getSkyPreset(this.mapId, this.timeOfDay);
    const wProfile = WEATHER_PROFILES[target];
    const tintMix = skyPreset.isNight ? wProfile.fogTintMix * 0.45 : wProfile.fogTintMix;
    this._weatherTintColor.setHex(wProfile.fogTintHex);
    this._weatherFogColor.setHex(skyPreset.fog).lerp(this._weatherTintColor, tintMix);
    this.fog.color.copy(this._weatherFogColor);
    this.fog.density = skyPreset.fogDensity * nextState.fogDensityMul;
    const bgMul = skyPreset.isNight ? 0.25 : 0.6;
    this._weatherBgColor.setHex(skyPreset.bg).lerp(this._weatherFogColor, tintMix * bgMul);
    (this.scene.background as THREE.Color).copy(this._weatherBgColor);
    this.sunLight.intensity = skyPreset.sunIntensity * nextState.sunMul;
    this.hemiLight.intensity = skyPreset.hemiIntensity * nextState.ambientMul;

    this.emitHud();
  }

  public cycleWeatherMode(): WeatherMode {
    const next = cycleWeatherModeUtil(this.weatherMode);
    this.setWeatherMode(next);
    return next;
  }

  public setMap(mapId: MapId): void {
    if (mapId === this.mapId) return;
    this.mapId = mapId;
    setActiveTerrainMap(mapId);
    if (!this.isRemoteMapSync) {
      this.network.sendMap(mapId);
    }

    // Dispose and rebuild terrain + world props for the new map
    this.scene.remove(this.terrainRig.group);
    this.terrainRig.dispose();
    this.scene.remove(this.worldProps.group);
    this.worldProps.dispose();
    this.scene.remove(this.npcTraffic.group);
    this.npcTraffic.dispose();

    this.terrainRig = createTerrainAndWater(this.textures, mapId);
    this.scene.add(this.terrainRig.group);
    this.worldProps = createWorldProps(this.textures, mapId);
    this.scene.add(this.worldProps.group);
    this.npcTraffic = createNpcTrafficRig(this.textures, mapId);
    this.npcTraffic.setFriendsEnabled(this.companionsEnabled);
    this.scene.add(this.npcTraffic.group);
    this.applyGraphicsToObject(this.terrainRig.group, false);
    this.applyGraphicsToObject(this.worldProps.group, false);
    this.applyGraphicsToObject(this.npcTraffic.group, false);

    // Apply matching sky & lighting palette
    this.setTimeOfDay(this.timeOfDay);

    // Respawn vehicle cleanly at the new map's home clearing
    const spawnY = surfaceHeightAt(0, 8, mapId);
    this.pos.set(0, spawnY + 0.8, 8);
    this.yaw = 0;
    this.velY = 0;
    this.speed = 0;
    this.pitchAngle = 0;
    this.pitchVel = 0;
    this.rollAngle = 0;
    this.rollVel = 0;
    this.wheelTravel = [0, 0, 0, 0];
    this.chassisBounce = 0.2;
    this.chassisBounceVel = 0;
    this.airborne = false;
    this.airTime = 0;
    this.peakFallVel = 0;
    this.prevAvgGroundY = spawnY;
    this.prevFrontGroundY = spawnY;
    this.prevRearGroundY = spawnY;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpCooldown = 0;
    this.recentClimbVel = 0;
    this.rampLipTimer = 0;
    this.rampLipVel = 0;
    this.launchAssistTimer = 0;
    this.starsCollected = 0;
    this.celebrating = false;
    this.celebrationTriggered = false;
    this.fireworkShowTimer = 0;
    this.clearSkidMarks();
    this.resetSoccerBall();
    this.recenterCamera();
    this.emitHud();
  }

  public setTimeOfDay(presetKey: TimeOfDay): void {
    this.timeOfDay = presetKey;
    const p = getSkyPreset(this.mapId, presetKey);
    (this.scene.background as THREE.Color).setHex(p.bg);
    this.fog.color.setHex(p.fog);
    this.fog.density = p.fogDensity;
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.scene.environmentIntensity = p.isNight ? 0.1 : presetKey === 'sunset' ? 0.18 : 0.22;
    this.truck.setLightsNightMode(p.isNight);
    updateSSSLighting(this.sunLight, this.camera, p.isNight);
  }

  public setGraphicsSettings(next: GraphicsSettings): void {
    const prevSoftShadow = this.graphicsSettings.softShadow;
    this.graphicsSettings = { ...next };

    setSSSEnabled(next.subsurfaceScattering);
    setWaterCausticsEnabled(next.waterCaustics);
    setFresnelRimEnabled(next.fresnelRimLight);

    if (!next.planarReflections) {
      opticsGlobalUniforms.uReflEnabled.value = 0.0;
    }

    const shadowChanged = prevSoftShadow !== next.softShadow;
    if (!this.isSoftwareGl) {
      if (next.softShadow) {
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.sunLight.shadow.radius = 4.2;
      } else {
        this.renderer.shadowMap.type = THREE.BasicShadowMap;
        this.sunLight.shadow.radius = 1.0;
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.applyGraphicsToObject(this.scene, shadowChanged);
    this.emitHud();
  }

  private applyGraphicsToObject(root: THREE.Object3D, shadowModeChanged: boolean): void {
    const s = this.graphicsSettings;
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m || seen.has(m)) continue;
        seen.add(m);
        if (m instanceof THREE.MeshStandardMaterial) {
          let orig = m.userData.__gfxOrig as
            | {
                map: THREE.Texture | null;
                isNoiseMap: boolean;
                normalMap: THREE.Texture | null;
                roughnessMap: THREE.Texture | null;
                aoMap: THREE.Texture | null;
                roughness: number;
                fallbackRoughness: number;
              }
            | undefined;
          if (!orig) {
            const isNoiseMap = m.map !== null && this.noiseTextures.has(m.map);
            let fallbackRoughness = m.roughness;
            if (m.roughnessMap === this.textures.carPaintRoughnessMap) {
              fallbackRoughness = 0.48;
            } else if (m.roughnessMap === this.textures.waterRoughnessMap) {
              fallbackRoughness = 0.28;
            } else if (m.roughnessMap) {
              fallbackRoughness = 0.85;
            }
            orig = {
              map: m.map,
              isNoiseMap,
              normalMap: m.normalMap,
              roughnessMap: m.roughnessMap,
              aoMap: m.aoMap,
              roughness: m.roughness,
              fallbackRoughness,
            };
            m.userData.__gfxOrig = orig;
          }

          let needsRecompile = shadowModeChanged;
          const nextMap = orig.isNoiseMap ? (s.proceduralNoise ? orig.map : null) : orig.map;
          if (m.map !== nextMap) {
            m.map = nextMap;
            needsRecompile = true;
          }

          const nextNormal = s.normalMapping ? orig.normalMap : null;
          if (m.normalMap !== nextNormal) {
            m.normalMap = nextNormal;
            needsRecompile = true;
          }

          const nextRoughMap = s.roughnessMap ? orig.roughnessMap : null;
          if (m.roughnessMap !== nextRoughMap) {
            m.roughnessMap = nextRoughMap;
            needsRecompile = true;
          }
          m.roughness = s.roughnessMap ? orig.roughness : orig.fallbackRoughness;

          const nextAo = s.ambientOcclusion ? orig.aoMap : null;
          if (m.aoMap !== nextAo) {
            m.aoMap = nextAo;
            needsRecompile = true;
          }

          if (needsRecompile) {
            m.needsUpdate = true;
          }
        } else if (shadowModeChanged) {
          m.needsUpdate = true;
        }
      }
    });
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.truck.setCockpitVisible?.(mode === 'hood');
    this.recenterCamera();
    if (mode === 'hood') {
      this.updateCamera(1);
    }
    this.emitHud();
  }

  public setMusicTrack(track: MusicTrackId): void {
    if (track !== 'off') {
      this.audio.unlock();
    }
    this.audio.setMusicTrack(track);
  }

  public setMusicVolume(volume: number): void {
    this.audio.setMusicVolume(volume);
  }

  public setSfxVolume(volume: number): void {
    this.audio.setSfxVolume(volume);
  }

  public setCompanionsEnabled(enabled: boolean): void {
    this.companionsEnabled = enabled;
    this.npcTraffic.setFriendsEnabled(enabled);
    this.emitHud();
  }

  public setMultiplayerCallback(cb: (status: MultiplayerStatus, message?: string) => void): void {
    this.onMultiplayerChange = cb;
  }

  public connectMultiplayer(serverUrl: string, room: string, name: string): boolean {
    return this.network.connect({
      serverUrl,
      room,
      name,
      mapId: this.mapId,
      vehicleType: this.vehicleType,
      colorId: this.truckColor,
      topperId: this.roofTopper,
    });
  }

  public disconnectMultiplayer(): void {
    this.network.disconnect();
    this.clearRemotePlayers();
    this.emitHud();
  }

  private drawRemoteNameTag(rig: RemotePlayerRig): void {
    const ctx = rig.labelCanvas.getContext('2d');
    if (!ctx) return;
    const w = rig.labelCanvas.width;
    const h = rig.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
    const textW = Math.min(w - 28, ctx.measureText(rig.name).width);
    const pillW = Math.max(100, textW + 40);
    const pillX = (w - pillW) / 2;

    ctx.fillStyle = 'rgba(11, 18, 15, 0.88)';
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.88)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(pillX, 12, pillW, h - 24, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fdf4ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rig.name, w / 2, h / 2 + 1, w - 40);

    rig.labelTexture.needsUpdate = true;
  }

  private upsertRemotePlayer(snap: RemotePlayerSnapshot): void {
    // Idempotent check: skip duplicate creation if player already exists
    const existing = this.remotePlayers.get(snap.id);
    if (existing) {
      existing.targetX = snap.x;
      existing.targetY = snap.y;
      existing.targetZ = snap.z;
      existing.targetYaw = snap.yaw;
      return;
    }

    const vehicle = this.buildVehicle(snap.vehicleType, snap.colorId);
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 320;
    labelCanvas.height = 76;
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    const labelMat = new THREE.SpriteMaterial({
      map: labelTexture,
      depthTest: false,
      transparent: true,
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(5.4, 1.28, 1);
    labelSprite.position.set(0, 4.9, 0);
    labelSprite.renderOrder = 20;
    vehicle.root.add(labelSprite);

    vehicle.root.position.set(snap.x, snap.y, snap.z);
    vehicle.root.rotation.order = 'YXZ';
    vehicle.root.rotation.set(snap.pitch, snap.yaw, snap.roll);
    this.scene.add(vehicle.root);

    const rig: RemotePlayerRig = {
      id: snap.id,
      name: snap.name,
      vehicleType: snap.vehicleType,
      colorId: snap.colorId,
      topperId: snap.topperId ?? 'none',
      topperRig: null,
      vehicle,
      labelSprite,
      labelCanvas,
      labelTexture,
      x: snap.x,
      y: snap.y,
      z: snap.z,
      yaw: snap.yaw,
      pitch: snap.pitch,
      roll: snap.roll,
      steer: snap.steer,
      speed: snap.speed,
      targetX: snap.x,
      targetY: snap.y,
      targetZ: snap.z,
      targetYaw: snap.yaw,
      targetPitch: snap.pitch,
      targetRoll: snap.roll,
      targetSteer: snap.steer,
      targetSpeed: snap.speed,
      wheelSpin: 0,
      hopOffset: 0,
      hopVelY: 0,
    };

    this.drawRemoteNameTag(rig);
    this.attachTopperToRig(rig);
    this.remotePlayers.set(snap.id, rig);
  }

  private removeRemotePlayer(playerId: string): void {
    const rig = this.remotePlayers.get(playerId);
    if (!rig) return;
    rig.topperRig?.dispose();
    rig.topperRig = null;
    this.scene.remove(rig.vehicle.root);
    rig.vehicle.dispose();
    rig.labelTexture.dispose();
    rig.labelSprite.material.dispose();
    this.remotePlayers.delete(playerId);
  }

  private clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private applyRemoteStarCollect(starIndex: number): void {
    const stars = this.worldProps.stars;
    if (starIndex < 0 || starIndex >= stars.length) return;
    const st = stars[starIndex];
    if (st.collected) return;
    st.collected = true;
    st.group.visible = false;
    this.starsCollected++;
    this.audio.playStarChime();
    if (this.starsCollected >= stars.length && !this.celebrationTriggered) {
      this.celebrationTriggered = true;
      this.celebrating = true;
      this.fireworkShowTimer = 9.5;
      this.fireworkBurstTimer = 0.05;
      this.audio.playCelebrationFanfare();
    }
    this.emitHud();
  }

  private updateRemotePlayers(dt: number, elapsed: number): void {
    const alpha = 1 - Math.exp(-12 * dt);
    const isNight = this.timeOfDay === 'starlight';
    this.remotePlayers.forEach((rig) => {
      rig.x += (rig.targetX - rig.x) * alpha;
      rig.y += (rig.targetY - rig.y) * alpha;
      rig.z += (rig.targetZ - rig.z) * alpha;
      const yawDiff = ((rig.targetYaw - rig.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      rig.yaw += yawDiff * alpha;
      rig.pitch += (rig.targetPitch - rig.pitch) * alpha;
      rig.roll += (rig.targetRoll - rig.roll) * alpha;
      rig.steer += (rig.targetSteer - rig.steer) * alpha;
      rig.speed += (rig.targetSpeed - rig.speed) * alpha;
      const wheelR = Math.max(0.4, rig.vehicle.wheelRadius);
      rig.wheelSpin -= (rig.speed / wheelR) * dt;

      if (rig.hopOffset > 0 || rig.hopVelY > 0) {
        rig.hopVelY -= 20 * dt;
        rig.hopOffset += rig.hopVelY * dt;
        if (rig.hopOffset <= 0) {
          rig.hopOffset = 0;
          rig.hopVelY = 0;
        }
      }

      rig.vehicle.root.position.set(rig.x, rig.y + rig.hopOffset, rig.z);
      rig.vehicle.root.rotation.order = 'YXZ';
      rig.vehicle.root.rotation.set(rig.pitch, rig.yaw, rig.roll);
      rig.vehicle.setLightsNightMode(isNight);
      rig.vehicle.updateExtras?.(elapsed, rig.speed);

      rig.vehicle.wheelPivots.fl.rotation.y = rig.steer;
      rig.vehicle.wheelPivots.fr.rotation.y = rig.steer;
      rig.vehicle.wheelSpinners.fl.rotation.x = rig.wheelSpin;
      rig.vehicle.wheelSpinners.fr.rotation.x = rig.wheelSpin;
      rig.vehicle.wheelSpinners.rl.rotation.x = rig.wheelSpin;
      rig.vehicle.wheelSpinners.rr.rotation.x = rig.wheelSpin;
    });
  }

  public setHelperMode(enabled: boolean): void {
    this.helperMode = enabled;
    this.emitHud();
  }

  public toggleHelperMode(): void {
    this.setHelperMode(!this.helperMode);
  }

  private getFilterCss(filter: PhotoFilter): string {
    if (filter === 'warm') return 'contrast(1.06) saturate(1.22) sepia(0.18)';
    if (filter === 'cool') return 'contrast(1.05) saturate(1.08) hue-rotate(12deg) brightness(1.03)';
    if (filter === 'noir') return 'grayscale(1) contrast(1.18)';
    return 'none';
  }

  public setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    if (!enabled) {
      this.photoFilter = 'none';
      this.renderer.domElement.style.filter = 'none';
      this.orbitZoomScale = THREE.MathUtils.clamp(this.orbitZoomScale, 0.65, 1.95);
    } else {
      this.renderer.domElement.style.filter = this.getFilterCss(this.photoFilter);
    }
    this.emitHud();
  }

  public togglePhotoMode(): void {
    this.setPhotoMode(!this.photoMode);
  }

  public setPhotoFilter(filter: PhotoFilter): void {
    this.photoFilter = filter;
    this.renderer.domElement.style.filter = this.photoMode ? this.getFilterCss(filter) : 'none';
  }

  public capturePhoto(filter: PhotoFilter = this.photoFilter): void {
    this.audio.playCameraShutter();
    const p = getSkyPreset(this.mapId, this.timeOfDay);
    updateOpticsLighting(
      this.sunLight,
      this.hemiLight,
      this.camera,
      this.opticsElapsed,
      this.terrainRig.waterMesh.position.y,
      p.isNight
    );
    if (this.graphicsSettings.planarReflections) {
      this.reflectionRig?.render(
        this.renderer,
        this.scene,
        this.camera,
        this.terrainRig.waterMesh,
        this.terrainRig.waterMesh.position.y,
        [this.helperArrowGroup]
      );
    } else {
      opticsGlobalUniforms.uReflEnabled.value = 0.0;
    }
    if (this.postFx) {
      this.postFx.render(this.scene, {
        camera: this.camera,
        sunLight: this.sunLight,
        fogColor: this.fog.color,
        fogDensity: this.fog.density,
        elapsed: this.opticsElapsed,
        waterLevel: this.terrainRig.waterMesh.position.y,
        isNight: p.isNight,
        isSunset: this.timeOfDay === 'sunset',
        volumetricFog: this.graphicsSettings.volumetricFog,
        emissiveBloom: this.graphicsSettings.emissiveBloom,
        filmicToneMapping: this.graphicsSettings.filmicToneMapping,
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    const srcCanvas = this.renderer.domElement;
    const out = document.createElement('canvas');
    out.width = srcCanvas.width;
    out.height = srcCanvas.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const cssFilter = this.getFilterCss(filter);
    ctx.filter = cssFilter === 'none' ? 'none' : cssFilter;
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.filter = 'none';

    // Subtle cinematic edge vignette for polished snapshots
    const grad = ctx.createRadialGradient(
      out.width / 2,
      out.height / 2,
      Math.min(out.width, out.height) * 0.38,
      out.width / 2,
      out.height / 2,
      Math.max(out.width, out.height) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);

    const link = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    link.download = `explorer-photo-${stamp}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  }

  public honk(): void {
    this.audio.playHorn(this.vehicleType);
    const bounceMap: Record<VehicleType, number> = {
      truck: 2.2,
      buggy: 1.5,
      crawler: 1.9,
      rally: 1.0,
    };
    this.chassisBounceVel += bounceMap[this.vehicleType];
    const reacted = this.worldProps.reactAnimalsToTruck(this.pos.x, this.pos.z, true);
    if (reacted) {
      this.audio.playAnimalChirp(reacted);
    }
    const npcReply = this.npcTraffic.reactToHorn(this.pos.x, this.pos.z);
    if (npcReply) {
      window.setTimeout(() => {
        if (!this.disposed) this.audio.playFriendBeep(npcReply === 'friend');
      }, 240);
    }
    this.network.sendHorn();
  }

  public dismissCelebration(): void {
    this.celebrating = false;
    this.emitHud();
  }

  private static readonly RECORDS_KEY = 'timberland:records';

  private static loadRecords(): PlayerRecords {
    const fallback: PlayerRecords = { bestAirTime: 0, bestJumpDist: 0, totalStarsLifetime: 0 };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(MonsterTruckGameEngine.RECORDS_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<PlayerRecords>;
      return {
        bestAirTime:
          typeof parsed.bestAirTime === 'number' && Number.isFinite(parsed.bestAirTime)
            ? Math.max(0, parsed.bestAirTime)
            : 0,
        bestJumpDist:
          typeof parsed.bestJumpDist === 'number' && Number.isFinite(parsed.bestJumpDist)
            ? Math.max(0, parsed.bestJumpDist)
            : 0,
        totalStarsLifetime:
          typeof parsed.totalStarsLifetime === 'number' && Number.isFinite(parsed.totalStarsLifetime)
            ? Math.max(0, Math.floor(parsed.totalStarsLifetime))
            : 0,
      };
    } catch {
      return fallback;
    }
  }

  private saveRecords(): void {
    try {
      window.localStorage.setItem(MonsterTruckGameEngine.RECORDS_KEY, JSON.stringify(this.records));
    } catch {
      // Ignore storage errors
    }
  }

  private showRecordToast(msg: string): void {
    this.recordToast = msg;
    this.recordToastTimer = 3.2;
    this.emitHud();
  }

  public teleportToRemotePlayer(playerId: string): boolean {
    const rig = this.remotePlayers.get(playerId);
    if (!rig) return false;
    this.audio.unlock();
    const sideX = Math.cos(rig.yaw);
    const sideZ = -Math.sin(rig.yaw);
    const tx = rig.x + sideX * 5.5;
    const tz = rig.z + sideZ * 5.5;
    const groundY = surfaceHeightAt(tx, tz, this.mapId);
    this.pos.set(tx, groundY + 1.05, tz);
    this.yaw = rig.yaw;
    this.speed = 0;
    this.velY = 0;
    this.pitchAngle = 0;
    this.pitchVel = 0;
    this.rollAngle = 0;
    this.rollVel = 0;
    this.airborne = false;
    this.airTime = 0;
    this.wasAirborneForRecord = false;
    this.peakFallVel = 0;
    this.prevAvgGroundY = groundY;
    this.prevFrontGroundY = groundY;
    this.prevRearGroundY = groundY;
    this.chassisBounceVel = 2.4;
    this.recenterCamera();
    if (this.cameraMode === 'hood') {
      this.updateCamera(1);
    }
    this.audio.playJump(this.vehicleType);
    this.emitHud();
    return true;
  }

  public resetTruck(): void {
    this.audio.unlock();
    const spot = this.worldProps.getRandomSafeSpot(28);
    this.pos.set(spot.x, spot.y + 1.1, spot.z);
    this.yaw = spot.yaw;
    this.velY = 0;
    this.speed = 0;
    this.pitchAngle = 0;
    this.pitchVel = 0;
    this.rollAngle = 0;
    this.rollVel = 0;
    this.wheelTravel[0] = 0;
    this.wheelTravel[1] = 0;
    this.wheelTravel[2] = 0;
    this.wheelTravel[3] = 0;
    this.chassisBounce = 0.22;
    this.chassisBounceVel = 0;
    this.airborne = false;
    this.airTime = 0;
    this.peakFallVel = 0;
    this.prevAvgGroundY = spot.y;
    this.prevFrontGroundY = spot.y;
    this.prevRearGroundY = spot.y;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpCooldown = 0;
    this.recentClimbVel = 0;
    this.rampLipTimer = 0;
    this.rampLipVel = 0;
    this.launchAssistTimer = 0;
    this.celebrating = false;
    this.celebrationTriggered = false;
    this.fireworkShowTimer = 0;
    this.clearSkidMarks();
    this.resetSoccerBall();
    this.recenterCamera();

    // Randomize all star locations on reset too
    this.worldProps.randomizeStars();
    this.starsCollected = 0;
    this.emitHud();
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    isWater: boolean,
    vyBoost = 0,
    spread = 2.4,
    r?: number,
    g?: number,
    b?: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.PARTICLE_MAX;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.6;
    p.y = y + 0.16;
    p.z = z + (Math.random() - 0.5) * 0.6;
    p.vx = (Math.random() - 0.5) * spread;
    p.vy = (isWater ? 2.8 + Math.random() * 2.6 : 0.9 + Math.random() * 1.4) + vyBoost;
    p.vz = (Math.random() - 0.5) * spread;
    p.life = 0;
    p.maxLife = isWater ? 0.58 + Math.random() * 0.28 : 0.62 + Math.random() * 0.35;
    p.isWater = isWater;
    if (r !== undefined && g !== undefined && b !== undefined) {
      p.r = r;
      p.g = g;
      p.b = b;
    } else if (isWater) {
      p.r = 0.78;
      p.g = 0.95;
      p.b = 1.0;
    } else if (this.mapId === 'grand') {
      const w = getGrandBiomeWeights(x, z);
      p.r = w.wood * 0.76 + w.desert * 0.88 + w.city * 0.72 + w.ice * 0.88;
      p.g = w.wood * 0.66 + w.desert * 0.68 + w.city * 0.74 + w.ice * 0.95;
      p.b = w.wood * 0.5 + w.desert * 0.44 + w.city * 0.78 + w.ice * 1.0;
    } else if (this.mapId === 'ice') {
      p.r = 0.9;
      p.g = 0.96;
      p.b = 1.0;
    } else if (this.mapId === 'village') {
      p.r = 0.78;
      p.g = 0.74;
      p.b = 0.64;
    } else if (this.mapId === 'city') {
      p.r = 0.72;
      p.g = 0.74;
      p.b = 0.78;
    } else if (this.mapId === 'canyon') {
      p.r = 0.88;
      p.g = 0.68;
      p.b = 0.44;
    } else {
      p.r = 0.78;
      p.g = 0.68;
      p.b = 0.52;
    }
  }

  private spawnWaterRipple(x: number, z: number, maxScale = 4.5): void {
    const r = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
    r.active = true;
    r.life = 0;
    r.maxLife = 0.85 + Math.random() * 0.25;
    r.maxScale = maxScale;
    r.mesh.position.set(x, WATER_LEVEL + 0.05, z);
    r.mesh.scale.setScalar(0.8);
    r.mesh.visible = true;
    r.mat.opacity = 0.78;
  }

  private launchFireworkBurst(): void {
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const aheadX = this.pos.x - sinY * (14 + Math.random() * 18) + (Math.random() - 0.5) * 26;
    const aheadZ = this.pos.z - cosY * (14 + Math.random() * 18) + (Math.random() - 0.5) * 26;
    const burstY = this.pos.y + 16 + Math.random() * 10;

    const palette: [number, number, number][] = [
      [1.0, 0.85, 0.2],
      [1.0, 0.28, 0.62],
      [0.25, 0.92, 1.0],
      [0.45, 1.0, 0.35],
      [1.0, 0.52, 0.18],
      [0.75, 0.52, 1.0],
    ];
    const [r, g, b] = palette[Math.floor(Math.random() * palette.length)];

    for (let i = 0; i < 36; i++) {
      const fw = this.fireworks[this.fireworkCursor];
      this.fireworkCursor = (this.fireworkCursor + 1) % this.FIREWORK_MAX;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 7 + Math.random() * 9;
      fw.active = true;
      fw.x = aheadX;
      fw.y = burstY;
      fw.z = aheadZ;
      fw.vx = Math.sin(phi) * Math.cos(theta) * spd;
      fw.vy = Math.cos(phi) * spd + 2.5;
      fw.vz = Math.sin(phi) * Math.sin(theta) * spd;
      fw.life = 0;
      fw.maxLife = 1.05 + Math.random() * 0.45;
      fw.r = r;
      fw.g = g;
      fw.b = b;
    }
    this.audio.playFireworkBurst();
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.PARTICLE_MAX; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        continue;
      }
      p.vy -= (p.isWater ? 11.2 : 1.4) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;

    // Update water ripples
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const s = 0.8 + t * (r.maxScale - 0.8);
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - t) * 0.72;
    }

    // Update celebratory fireworks
    if (this.fireworkShowTimer > 0) {
      this.fireworkShowTimer -= dt;
      this.fireworkBurstTimer -= dt;
      if (this.fireworkBurstTimer <= 0) {
        this.fireworkBurstTimer = 0.58 + Math.random() * 0.25;
        this.launchFireworkBurst();
      }
    }
    for (let i = 0; i < this.FIREWORK_MAX; i++) {
      const fw = this.fireworks[i];
      if (!fw.active) continue;
      fw.life += dt;
      if (fw.life >= fw.maxLife) {
        fw.active = false;
        this.fireworkPositions[i * 3 + 1] = -999;
        continue;
      }
      fw.vx *= Math.exp(-1.1 * dt);
      fw.vz *= Math.exp(-1.1 * dt);
      fw.vy -= 7.2 * dt;
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;
      fw.z += fw.vz * dt;
      const fade = 1 - fw.life / fw.maxLife;
      this.fireworkPositions[i * 3] = fw.x;
      this.fireworkPositions[i * 3 + 1] = fw.y;
      this.fireworkPositions[i * 3 + 2] = fw.z;
      this.fireworkColors[i * 3] = fw.r * fade;
      this.fireworkColors[i * 3 + 1] = fw.g * fade;
      this.fireworkColors[i * 3 + 2] = fw.b * fade;
    }
    this.fireworkGeo.attributes.position.needsUpdate = true;
    this.fireworkGeo.attributes.color.needsUpdate = true;
  }

  private updatePhysics(dt: number): void {
    const spec = VEHICLE_SPECS[this.vehicleType];
    const vehicleScale = spec.scale;
    const GRAVITY = 19.6;
    const REST_SAG = spec.restSag;
    const MAX_COMP = spec.maxComp;
    const SPRING_K = (GRAVITY * 0.25) / REST_SAG;
    const DAMPER_COMP = 2.4;
    const DAMPER_REBOUND = 3.1;
    const halfTrack = (this.truck.halfTrack ?? 1.62) * vehicleScale;
    const halfWheelbase = (this.truck.halfWheelbase ?? 1.78) * vehicleScale;

    this.boostPadTimer = Math.max(0, this.boostPadTimer - dt);
    this.boostPadCooldown = Math.max(0, this.boostPadCooldown - dt);
    const boostPadOn = this.boostPadTimer > 0;
    const maxSpeed = boostPadOn
      ? spec.boostMaxSpeed * 1.28
      : this.input.boost
        ? spec.boostMaxSpeed
        : spec.maxSpeed;
    const accel = boostPadOn
      ? spec.boostAccel * 1.45
      : this.input.boost
        ? spec.boostAccel
        : spec.accel;
    const reverseMax = spec.reverseMax;

    const targetSteer = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const steerDampMap: Record<VehicleType, number> = {
      truck: 10,
      buggy: 12,
      crawler: 9.5,
      rally: 14,
    };
    this.steerAngle = THREE.MathUtils.damp(
      this.steerAngle,
      targetSteer * 0.46,
      steerDampMap[this.vehicleType],
      dt
    );

    const subSteps = Math.max(1, Math.ceil(dt / 0.016));
    const subDt = dt / subSteps;

    let avgGroundY = this.pos.y;
    let groundedCount = 4;
    let maxImpactVel = 0;
    let jumpedThisFrame = false;
    let compFL = REST_SAG;
    let compFR = REST_SAG;
    let compRL = REST_SAG;
    let compRR = REST_SAG;

    for (let step = 0; step < subSteps; step++) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - subDt);
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - subDt);
      this.jumpCooldown = Math.max(0, this.jumpCooldown - subDt);
      this.launchAssistTimer = Math.max(0, this.launchAssistTimer - subDt);
      this.rampLipTimer = Math.max(0, this.rampLipTimer - subDt);
      if (this.rampLipTimer === 0) {
        this.rampLipVel = 0;
      }

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fx = -sinY;
      const fz = -cosY;
      const rx = cosY;
      const rz = -sinY;

      // Sample drivable terrain/ramps/bridges at the 4 wheel footprints
      const flX = this.pos.x + fx * halfWheelbase - rx * halfTrack;
      const flZ = this.pos.z + fz * halfWheelbase - rz * halfTrack;
      const frX = this.pos.x + fx * halfWheelbase + rx * halfTrack;
      const frZ = this.pos.z + fz * halfWheelbase + rz * halfTrack;
      const rlX = this.pos.x - fx * halfWheelbase - rx * halfTrack;
      const rlZ = this.pos.z - fz * halfWheelbase - rz * halfTrack;
      const rrX = this.pos.x - fx * halfWheelbase + rx * halfTrack;
      const rrZ = this.pos.z - fz * halfWheelbase + rz * halfTrack;

      const maxSupportY = this.pos.y + spec.maxClimbStep;
      const hFL = Math.max(
        surfaceHeightAt(flX, flZ, this.mapId, maxSupportY),
        surfaceHeightAt(flX + rx * (0.28 * vehicleScale), flZ + rz * (0.28 * vehicleScale), this.mapId, maxSupportY),
        surfaceHeightAt(flX - rx * (0.28 * vehicleScale), flZ - rz * (0.28 * vehicleScale), this.mapId, maxSupportY)
      );
      const hFR = Math.max(
        surfaceHeightAt(frX, frZ, this.mapId, maxSupportY),
        surfaceHeightAt(frX + rx * (0.28 * vehicleScale), frZ + rz * (0.28 * vehicleScale), this.mapId, maxSupportY),
        surfaceHeightAt(frX - rx * (0.28 * vehicleScale), frZ - rz * (0.28 * vehicleScale), this.mapId, maxSupportY)
      );
      const hRL = Math.max(
        surfaceHeightAt(rlX, rlZ, this.mapId, maxSupportY),
        surfaceHeightAt(rlX + rx * (0.28 * vehicleScale), rlZ + rz * (0.28 * vehicleScale), this.mapId, maxSupportY),
        surfaceHeightAt(rlX - rx * (0.28 * vehicleScale), rlZ - rz * (0.28 * vehicleScale), this.mapId, maxSupportY)
      );
      const hRR = Math.max(
        surfaceHeightAt(rrX, rrZ, this.mapId, maxSupportY),
        surfaceHeightAt(rrX + rx * (0.28 * vehicleScale), rrZ + rz * (0.28 * vehicleScale), this.mapId, maxSupportY),
        surfaceHeightAt(rrX - rx * (0.28 * vehicleScale), rrZ - rz * (0.28 * vehicleScale), this.mapId, maxSupportY)
      );
      const frontGroundY = (hFL + hFR) * 0.5;
      const rearGroundY = (hRL + hRR) * 0.5;
      avgGroundY = (frontGroundY + rearGroundY) * 0.5;

      const sinPitch = Math.sin(this.pitchAngle);
      const sinRoll = Math.sin(this.rollAngle);

      // Corner heights relative to truck center (rotation.order = 'YXZ')
      const yFL = this.pos.y + sinPitch * halfWheelbase - sinRoll * halfTrack;
      const yFR = this.pos.y + sinPitch * halfWheelbase + sinRoll * halfTrack;
      const yRL = this.pos.y - sinPitch * halfWheelbase - sinRoll * halfTrack;
      const yRR = this.pos.y - sinPitch * halfWheelbase + sinRoll * halfTrack;

      compFL = REST_SAG + (hFL - yFL);
      compFR = REST_SAG + (hFR - yFR);
      compRL = REST_SAG + (hRL - yRL);
      compRR = REST_SAG + (hRR - yRR);

      // Corner vertical velocities
      const vFL = this.velY + this.pitchVel * halfWheelbase - this.rollVel * halfTrack;
      const vFR = this.velY + this.pitchVel * halfWheelbase + this.rollVel * halfTrack;
      const vRL = this.velY - this.pitchVel * halfWheelbase - this.rollVel * halfTrack;
      const vRR = this.velY - this.pitchVel * halfWheelbase + this.rollVel * halfTrack;

      // 4-corner spring-damper forces (0 when wheel droops clear of ground)
      const fFL = compFL > 0 ? Math.max(0, SPRING_K * compFL - (vFL < 0 ? DAMPER_COMP : DAMPER_REBOUND) * vFL) : 0;
      const fFR = compFR > 0 ? Math.max(0, SPRING_K * compFR - (vFR < 0 ? DAMPER_COMP : DAMPER_REBOUND) * vFR) : 0;
      const fRL = compRL > 0 ? Math.max(0, SPRING_K * compRL - (vRL < 0 ? DAMPER_COMP : DAMPER_REBOUND) * vRL) : 0;
      const fRR = compRR > 0 ? Math.max(0, SPRING_K * compRR - (vRR < 0 ? DAMPER_COMP : DAMPER_REBOUND) * vRR) : 0;

      const gFL = compFL > 0 ? 1 : 0;
      const gFR = compFR > 0 ? 1 : 0;
      const gRL = compRL > 0 ? 1 : 0;
      const gRR = compRR > 0 ? 1 : 0;
      groundedCount = gFL + gFR + gRL + gRR;
      const groundedRatio = groundedCount * 0.25;
      const frontGrounded = gFL + gFR;
      const rearGrounded = gRL + gRR;

      // Physically bounded climb velocity (prevents edge/seam discontinuities from spiking launch speed)
      const absSpdPre = Math.abs(this.speed);
      const maxPhysicalRiseVel = absSpdPre * 0.72;
      const avgRiseVel = (avgGroundY - this.prevAvgGroundY) / subDt;
      const smoothRise = avgRiseVel <= Math.max(2.5, maxPhysicalRiseVel * 1.35);

      const leadSign = this.speed >= 0 ? 1 : -1;
      const leadX = this.pos.x + fx * halfWheelbase * leadSign;
      const leadZ = this.pos.z + fz * halfWheelbase * leadSign;
      const centerOnRamp = sampleRampAt(this.pos.x, this.pos.z, _rampSample);
      const leadOnRamp = sampleRampAt(leadX, leadZ, _rampSampleLead);

      if (groundedCount > 0) {
        let climbVelSample = 0;
        if (centerOnRamp || leadOnRamp) {
          const r = leadOnRamp ? _rampSampleLead : _rampSample;
          const uphillSpeed = fx * this.speed * r.upX + fz * this.speed * r.upZ;
          if (uphillSpeed > 0.5) {
            climbVelSample = uphillSpeed * r.slope;
            // Arm ramp-lip launch only when actually driving fast up the upper portion of a ramp
            if (r.t > 0.6 && uphillSpeed > 6.5) {
              this.rampLipVel = Math.max(this.rampLipVel, uphillSpeed * r.lipSlope);
              this.rampLipTimer = 0.26;
            }
          }
        } else if (smoothRise && absSpdPre > 3.5) {
          climbVelSample = THREE.MathUtils.clamp(avgRiseVel, 0, maxPhysicalRiseVel);
        }

        this.recentClimbVel = Math.max(
          this.recentClimbVel * Math.exp(-4.0 * subDt),
          climbVelSample
        );
        if (groundedCount >= 2 || (leadOnRamp && climbVelSample > 1.2)) {
          this.coyoteTimer = 0.16;
        }
      } else {
        this.recentClimbVel *= Math.exp(-5.0 * subDt);
      }

      // Manual hydraulic jump with coyote time & jump buffer
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.jumpCooldown <= 0) {
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.jumpCooldown = 0.28;
        this.launchAssistTimer = Math.max(this.launchAssistTimer, 0.22);
        const targetJumpVel = spec.jumpVelocity + Math.min(3.5, this.recentClimbVel * 0.35);
        this.velY = Math.max(this.velY + 2.0, targetJumpVel);
        this.pos.y += 0.08;
        this.pitchVel = Math.max(this.pitchVel, 1.05);
        this.chassisBounceVel += 3.0;
        jumpedThisFrame = true;
      }

      // Ramp-lip launch assist: strictly proportional to actual uphill ramp speed as leading axle clears lip
      if (
        this.launchAssistTimer <= 0 &&
        this.rampLipTimer > 0 &&
        !leadOnRamp &&
        absSpdPre > 6.5 &&
        this.rampLipVel > 2.0
      ) {
        const launchVy = Math.min(
          18.5,
          Math.max(this.velY, this.rampLipVel * spec.rampLaunchBoost)
        );
        this.velY = launchVy;
        this.launchAssistTimer = 0.36;
        this.rampLipTimer = 0;
        this.rampLipVel = 0;
        this.pitchVel = this.speed >= 0
          ? Math.max(this.pitchVel, 0.85)
          : Math.min(this.pitchVel, -0.85);
        this.chassisBounceVel += 1.4;
      }

      // Ground-coupled drive acceleration, rolling/air drag, slope gravity & steering
      const driveTraction = groundedCount > 0 ? 0.35 + 0.65 * groundedRatio : 0;
      if (this.input.forward) {
        this.speed += accel * driveTraction * subDt;
      } else if (this.input.backward) {
        if (this.speed > 1.5) {
          this.speed -= 34 * driveTraction * subDt;
        } else {
          this.speed -= 16 * driveTraction * subDt;
        }
      } else {
        const dragRate = groundedCount > 0 ? 1.95 * groundedRatio + 0.15 : 0.14;
        this.speed *= Math.exp(-dragRate * subDt);
        if (groundedCount > 0 && Math.abs(this.speed) < 0.08) this.speed = 0;
      }

      if (groundedCount > 0) {
        // Gentle hill gravity pull on slopes without stalling climbs
        this.speed -= GRAVITY * sinPitch * groundedRatio * 0.32 * subDt;
      }
      this.speed = THREE.MathUtils.clamp(this.speed, reverseMax, maxSpeed);

      const speedFactor = Math.min(1, Math.abs(this.speed) / 4.2);
      const turnDir = this.speed >= -0.2 ? 1 : -1;
      const steerTraction = groundedCount > 0 ? 0.3 + 0.7 * groundedRatio : 0.18;
      this.yaw += this.steerAngle * spec.turnRate * speedFactor * turnDir * steerTraction * subDt;

      const nSinY = Math.sin(this.yaw);
      const nCosY = Math.cos(this.yaw);
      const nFx = -nSinY;
      const nFz = -nCosY;

      const prevPosX = this.pos.x;
      const prevPosZ = this.pos.z;
      this.pos.x += nFx * this.speed * subDt;
      this.pos.z += nFz * this.speed * subDt;

      // Solid 3D collision for tall ramp walls & bridge under-clearance (2 passes, exact rotated wheel corners)
      const maxClimbStep = spec.maxClimbStep;
      const mapRamps = getMapRamps(this.mapId);
      const mapBridges = getMapBridges(this.mapId);
      const nRxCol = nCosY;
      const nRzCol = -nSinY;
      const cornerPad = 0.44 * vehicleScale;
      const centerPad = 0.9 * vehicleScale;
      const curGroundY = groundHeightAt(this.pos.x, this.pos.z);

      for (let pass = 0; pass < 2; pass++) {
        // 1) Tall ramp walls (back & upper sides block cleanly; low entrance & climbable edges stay passable)
        for (let i = 0; i < mapRamps.length; i++) {
          const ramp = mapRamps[i];
          const cos = Math.cos(ramp.yaw);
          const sin = Math.sin(ramp.yaw);
          const halfW = ramp.width * 0.5 + 0.06;
          const halfL = ramp.length * 0.5 + 0.06;
          const rampBaseH = groundHeightAt(ramp.x, ramp.z);

          // Broadphase skip
          const cdx = this.pos.x - ramp.x;
          const cdz = this.pos.z - ramp.z;
          const clx = cdx * cos - cdz * sin;
          const clz = cdx * sin + cdz * cos;
          const reach = halfWheelbase + halfTrack + cornerPad + 0.6;
          if (Math.abs(clx) > halfW + reach || Math.abs(clz) > halfL + reach) {
            continue;
          }

          let bestPush = 0;
          let bestLnx = 0;
          let bestLnz = 0;

          // Test center + all 4 wheel centers in the ramp's local frame
          for (let pt = 0; pt < 5; pt++) {
            const pad = pt === 0 ? centerPad : cornerPad;
            const end = pt === 0 ? 0 : pt <= 2 ? 1 : -1;
            const side = pt === 0 ? 0 : pt % 2 === 1 ? -1 : 1;
            const wx = this.pos.x + nFx * halfWheelbase * end + nRxCol * halfTrack * side;
            const wz = this.pos.z + nFz * halfWheelbase * end + nRzCol * halfTrack * side;
            const dx = wx - ramp.x;
            const dz = wz - ramp.z;
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;

            const limW = halfW + pad;
            const limL = halfL + pad;
            if (Math.abs(lx) >= limW || Math.abs(lz) >= limL) {
              continue;
            }

            const cz = THREE.MathUtils.clamp(lz, -halfL, halfL);
            const t = THREE.MathUtils.clamp((cz + ramp.length * 0.5) / ramp.length, 0, 1);
            const oneMinusT = 1 - t;
            const rampH =
              rampBaseH +
              oneMinusT * oneMinusT * 0.02 +
              2 * oneMinusT * t * (ramp.height * 0.36) +
              t * t * ramp.height;

            // Low climbable edges & airborne clearances pass smoothly
            if (rampH - Math.max(curGroundY, this.pos.y) <= maxClimbStep) {
              continue;
            }

            const dBack = limL - lz;
            const dLeft = lx + limW;
            const dRight = limW - lx;
            const dFront = lz + limL;

            let push = dBack;
            let lnx = 0;
            let lnz = 1;
            if (dLeft < push) {
              push = dLeft;
              lnx = -1;
              lnz = 0;
            }
            if (dRight < push) {
              push = dRight;
              lnx = 1;
              lnz = 0;
            }
            // Only push out the front (-halfL) if somehow that spot is actually taller than climb step
            if (dFront < push && rampH - curGroundY > maxClimbStep) {
              push = dFront;
              lnx = 0;
              lnz = -1;
            }

            if (push > bestPush) {
              bestPush = push;
              bestLnx = lnx;
              bestLnz = lnz;
            }
          }

          if (bestPush > 0) {
            const wnx = bestLnx * cos + bestLnz * sin;
            const wnz = -bestLnx * sin + bestLnz * cos;
            this.pos.x += wnx * bestPush;
            this.pos.z += wnz * bestPush;
            if (pass === 0) {
              const vx = nFx * this.speed;
              const vz = nFz * this.speed;
              const inwardDot = vx * wnx + vz * wnz;
              if (inwardDot < 0) {
                const absSpd = Math.max(0.5, Math.abs(this.speed));
                const headOn = Math.min(1, -inwardDot / absSpd);
                this.speed *= 1 - headOn * 0.9;
                if (-inwardDot > 8.0) {
                  this.chassisBounceVel -= 1.4;
                }
              }
            }
          }
        }

        // 2) Bridge underside & low-arch clearance (blocks vehicle if roof doesn't fit below deck)
        for (let i = 0; i < mapBridges.length; i++) {
          const br = mapBridges[i];
          const cos = Math.cos(br.yaw);
          const sin = Math.sin(br.yaw);
          const halfWOrig = br.width * 0.5;
          const halfLOrig = br.length * 0.5;
          const halfW = halfWOrig + 0.06;
          const halfL = halfLOrig + 0.06;

          const cdx = this.pos.x - br.x;
          const cdz = this.pos.z - br.z;
          const clx = cdx * cos - cdz * sin;
          const clz = cdx * sin + cdz * cos;
          const reach = halfWheelbase + halfTrack + cornerPad + 0.6;
          if (Math.abs(clx) > halfW + reach || Math.abs(clz) > halfL + reach) {
            continue;
          }

          const pdx = prevPosX - br.x;
          const pdz = prevPosZ - br.z;
          const prevClx = pdx * cos - pdz * sin;
          const prevClz = pdx * sin + pdz * cos;
          const prevInside = Math.abs(prevClx) <= halfW && Math.abs(prevClz) <= halfL;

          let bestPush = 0;
          let bestLnx = 0;
          let bestLnz = 0;

          for (let pt = 0; pt < 5; pt++) {
            const pad = pt === 0 ? centerPad : cornerPad;
            const end = pt === 0 ? 0 : pt <= 2 ? 1 : -1;
            const side = pt === 0 ? 0 : pt % 2 === 1 ? -1 : 1;
            const wx = this.pos.x + nFx * halfWheelbase * end + nRxCol * halfTrack * side;
            const wz = this.pos.z + nFz * halfWheelbase * end + nRzCol * halfTrack * side;
            const dx = wx - br.x;
            const dz = wz - br.z;
            const lx = dx * cos - dz * sin;
            const lz = dx * sin + dz * cos;

            const limW = halfW + pad;
            const limL = halfL + pad;
            if (Math.abs(lx) >= limW || Math.abs(lz) >= limL) {
              continue;
            }

            const normZ = THREE.MathUtils.clamp(lz / halfLOrig, -1, 1);
            const arch = (1 - normZ * normZ) * 1.25;
            const deckY = br.deckHeight + arch;
            const underY = deckY - 0.32;

            // Above or close to deck height -> driving ON top of the bridge
            if (this.pos.y >= deckY - maxClimbStep) {
              continue;
            }

            // Below bridge -> check if roof fits under the wooden underside
            const roofY = this.pos.y + spec.roofHeight;
            if (roofY <= underY - 0.06) {
              continue;
            }

            let push = 0;
            let lnx = 0;
            let lnz = 0;
            if (prevInside) {
              // Moving under the bridge toward a lower part of the arch: push back toward higher center arch
              push = 0.08 + Math.min(0.6, roofY - (underY - 0.06));
              lnx = 0;
              lnz = lz >= 0 ? -1 : 1;
            } else {
              const dLeft = lx + limW;
              const dRight = limW - lx;
              const dFront = lz + limL;
              const dBack = limL - lz;
              push = dLeft;
              lnx = -1;
              lnz = 0;
              if (dRight < push) {
                push = dRight;
                lnx = 1;
                lnz = 0;
              }
              if (dFront < push) {
                push = dFront;
                lnx = 0;
                lnz = -1;
              }
              if (dBack < push) {
                push = dBack;
                lnx = 0;
                lnz = 1;
              }
            }

            if (push > bestPush) {
              bestPush = push;
              bestLnx = lnx;
              bestLnz = lnz;
            }
          }

          if (bestPush > 0) {
            const wnx = bestLnx * cos + bestLnz * sin;
            const wnz = -bestLnx * sin + bestLnz * cos;
            this.pos.x += wnx * bestPush;
            this.pos.z += wnz * bestPush;
            if (pass === 0) {
              const vx = nFx * this.speed;
              const vz = nFz * this.speed;
              const inwardDot = vx * wnx + vz * wnz;
              if (inwardDot < 0) {
                const absSpd = Math.max(0.5, Math.abs(this.speed));
                const headOn = Math.min(1, -inwardDot / absSpd);
                this.speed *= 1 - headOn * 0.9;
                if (-inwardDot > 6.5) {
                  this.chassisBounceVel -= 1.2;
                }
              }
            }
          }
        }
      }

      // Solid tree & boulder collision (2 passes + inward velocity cancellation)
      const truckRadius = 2.15 * vehicleScale;
      const obs = this.worldProps.obstacles;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < obs.length; i++) {
          const o = obs[i];
          if (o.topY !== undefined && this.pos.y >= o.topY - 0.35) continue;
          const dx = this.pos.x - o.x;
          const dz = this.pos.z - o.z;
          const minD = truckRadius + o.radius;
          const distSq = dx * dx + dz * dz;
          if (distSq < minD * minD && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const push = minD - dist;
            this.pos.x += nx * push;
            this.pos.z += nz * push;

            if (pass === 0) {
              const vx = nFx * this.speed;
              const vz = nFz * this.speed;
              const inwardDot = vx * nx + vz * nz;
              if (inwardDot < 0) {
                const absSpd = Math.max(0.5, Math.abs(this.speed));
                const headOn = Math.min(1, -inwardDot / absSpd);
                this.speed *= 1 - headOn * 0.72;
                if (-inwardDot > 8.5) {
                  this.chassisBounceVel -= 1.6;
                }
              }
            }
          }
        }
      }

      // Water hydrodynamic resistance when submerged in creek/lake
      if (this.wasInWater) {
        this.speed *= Math.exp(-0.95 * subDt);
      }

      // Soft valley/map perimeter clamp (circular or rectangular)
      const bounds = getMapBounds(this.mapId);
      if (bounds.shape === 'rect') {
        let hitWall = false;
        if (this.pos.x > bounds.halfX) {
          this.pos.x = bounds.halfX;
          hitWall = true;
        } else if (this.pos.x < -bounds.halfX) {
          this.pos.x = -bounds.halfX;
          hitWall = true;
        }
        if (this.pos.z > bounds.halfZ) {
          this.pos.z = bounds.halfZ;
          hitWall = true;
        } else if (this.pos.z < -bounds.halfZ) {
          this.pos.z = -bounds.halfZ;
          hitWall = true;
        }
        if (hitWall) this.speed *= 0.9;
      } else {
        const radialDist = Math.hypot(this.pos.x, this.pos.z);
        if (radialDist > bounds.radius) {
          const nx = this.pos.x / radialDist;
          const nz = this.pos.z / radialDist;
          this.pos.x = nx * bounds.radius;
          this.pos.z = nz * bounds.radius;
          this.speed *= 0.88;
        }
      }

      // Vertical spring integration + variable air gravity for crisp, floaty-apex jumps
      const activeGravity =
        groundedCount === 0
          ? this.velY > 0
            ? spec.airGravityUp
            : spec.airGravityDown
          : GRAVITY;
      const totalSpringAccel = fFL + fFR + fRL + fRR;
      this.velY += (totalSpringAccel - activeGravity) * subDt;
      this.pos.y += this.velY * subDt;

      // Pitch & roll rotational dynamics from suspension forces + cornering body lean + air attitude control
      let rawPitchForce = (fFL + fFR) - (fRL + fRR);
      // Avoid premature nose-dive when clearing a ramp lip while climbing or launching
      if (
        (this.launchAssistTimer > 0 || (frontGrounded === 0 && rearGrounded > 0 && this.velY > 0.6)) &&
        rawPitchForce < 0
      ) {
        rawPitchForce *= 0.12;
      }
      const airNoseControl =
        groundedCount === 0
          ? (this.input.forward ? 1.45 : 0) + (this.input.backward ? -1.7 : 0) - 0.08
          : 0;
      const driveSquat = groundedCount > 0 && this.input.forward ? 1.35 * groundedRatio : 0;
      const pitchAccel = rawPitchForce * 0.44 - this.pitchVel * (groundedCount > 0 ? 5.2 : 2.1) + airNoseControl + driveSquat;
      this.pitchVel += pitchAccel * subDt;
      this.pitchAngle = THREE.MathUtils.clamp(this.pitchAngle + this.pitchVel * subDt, -0.56, 0.56);
      if (Math.abs(this.pitchAngle) >= 0.559) this.pitchVel *= 0.4;

      const rawRollForce = (fFR + fRR) - (fFL + fRL);
      const turnCentrifugalRoll = -this.steerAngle * (this.speed / spec.maxSpeed) * spec.rollFactor * groundedRatio;
      const rollAccel = rawRollForce * 0.48 + turnCentrifugalRoll - this.rollVel * (groundedCount > 0 ? 5.8 : 2.4);
      this.rollVel += rollAccel * subDt;
      this.rollAngle = THREE.MathUtils.clamp(this.rollAngle + this.rollVel * subDt, -0.5, 0.5);
      if (Math.abs(this.rollAngle) >= 0.499) this.rollVel *= 0.4;

      // Bump-stop constraint sampled at post-move wheel positions so tires stay cleanly above ramp edges
      const nRx = nCosY;
      const nRz = -nSinY;
      const pFLx = this.pos.x + nFx * halfWheelbase - nRx * halfTrack;
      const pFLz = this.pos.z + nFz * halfWheelbase - nRz * halfTrack;
      const pFRx = this.pos.x + nFx * halfWheelbase + nRx * halfTrack;
      const pFRz = this.pos.z + nFz * halfWheelbase + nRz * halfTrack;
      const pRLx = this.pos.x - nFx * halfWheelbase - nRx * halfTrack;
      const pRLz = this.pos.z - nFz * halfWheelbase - nRz * halfTrack;
      const pRRx = this.pos.x - nFx * halfWheelbase + nRx * halfTrack;
      const pRRz = this.pos.z - nFz * halfWheelbase + nRz * halfTrack;
      const tireHalf = 0.28 * vehicleScale;

      const postMaxSupportY = this.pos.y + maxClimbStep;
      const pHFL = Math.max(
        surfaceHeightAt(pFLx, pFLz, this.mapId, postMaxSupportY),
        surfaceHeightAt(pFLx + nRx * tireHalf, pFLz + nRz * tireHalf, this.mapId, postMaxSupportY),
        surfaceHeightAt(pFLx - nRx * tireHalf, pFLz - nRz * tireHalf, this.mapId, postMaxSupportY)
      );
      const pHFR = Math.max(
        surfaceHeightAt(pFRx, pFRz, this.mapId, postMaxSupportY),
        surfaceHeightAt(pFRx + nRx * tireHalf, pFRz + nRz * tireHalf, this.mapId, postMaxSupportY),
        surfaceHeightAt(pFRx - nRx * tireHalf, pFRz - nRz * tireHalf, this.mapId, postMaxSupportY)
      );
      const pHRL = Math.max(
        surfaceHeightAt(pRLx, pRLz, this.mapId, postMaxSupportY),
        surfaceHeightAt(pRLx + nRx * tireHalf, pRLz + nRz * tireHalf, this.mapId, postMaxSupportY),
        surfaceHeightAt(pRLx - nRx * tireHalf, pRLz - nRz * tireHalf, this.mapId, postMaxSupportY)
      );
      const pHRR = Math.max(
        surfaceHeightAt(pRRx, pRRz, this.mapId, postMaxSupportY),
        surfaceHeightAt(pRRx + nRx * tireHalf, pRRz + nRz * tireHalf, this.mapId, postMaxSupportY),
        surfaceHeightAt(pRRx - nRx * tireHalf, pRRz - nRz * tireHalf, this.mapId, postMaxSupportY)
      );

      // Bridge underside ceiling bonk so jumping below a bridge cannot pass through the deck
      for (let i = 0; i < mapBridges.length; i++) {
        const br = mapBridges[i];
        const dx = this.pos.x - br.x;
        const dz = this.pos.z - br.z;
        const cos = Math.cos(br.yaw);
        const sin = Math.sin(br.yaw);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const halfWOrig = br.width * 0.5;
        const halfLOrig = br.length * 0.5;
        if (Math.abs(lx) <= halfWOrig + 0.3 && Math.abs(lz) <= halfLOrig + 0.3) {
          const normZ = THREE.MathUtils.clamp(lz / halfLOrig, -1, 1);
          const deckY = br.deckHeight + (1 - normZ * normZ) * 1.25;
          const underY = deckY - 0.32;
          if (this.pos.y < deckY - maxClimbStep && this.pos.y + spec.roofHeight > underY) {
            this.pos.y = Math.max(curGroundY, underY - spec.roofHeight);
            if (this.velY > 0) {
              this.velY = -this.velY * 0.25;
              this.chassisBounceVel -= 1.6;
            }
          }
        }
      }

      const maxSink = MAX_COMP - REST_SAG;
      const sinP2 = Math.sin(this.pitchAngle);
      const sinR2 = Math.sin(this.rollAngle);
      const cYFL = this.pos.y + sinP2 * halfWheelbase - sinR2 * halfTrack;
      const cYFR = this.pos.y + sinP2 * halfWheelbase + sinR2 * halfTrack;
      const cYRL = this.pos.y - sinP2 * halfWheelbase - sinR2 * halfTrack;
      const cYRR = this.pos.y - sinP2 * halfWheelbase + sinR2 * halfTrack;

      const penFL = pHFL - maxSink - cYFL;
      const penFR = pHFR - maxSink - cYFR;
      const penRL = pHRL - maxSink - cYRL;
      const penRR = pHRR - maxSink - cYRR;
      const maxPen = Math.max(penFL, penFR, penRL, penRR);

      const groundRiseVel = smoothRise
        ? THREE.MathUtils.clamp(avgRiseVel, 0, Math.min(18, absSpdPre * 0.68))
        : 0;
      this.prevAvgGroundY = avgGroundY;
      this.prevFrontGroundY = frontGroundY;
      this.prevRearGroundY = rearGroundY;

      if (maxPen > 0) {
        this.pos.y += maxPen;
        if (this.velY < -maxImpactVel) {
          maxImpactVel = -this.velY;
        }
        if (this.velY < 0) {
          // Cushion bump-stop bounce with realistic tire rebound
          this.velY = Math.max(0, -this.velY * 0.14);
        } else if (groundedCount >= 2 && groundRiseVel > 1.0 && absSpdPre > 4.0) {
          // Ramp/crest upward deflection follows the ramp slope proportionally to speed
          this.velY = Math.max(this.velY, groundRiseVel * 1.02);
        }
        // Align pitch on hard axle bump-stop hits (skip rear nose-down kick during ramp launches)
        if (penFL > 0 || penFR > 0) {
          this.pitchVel += Math.max(penFL, penFR) * 4.5;
        }
        if ((penRL > 0 || penRR > 0) && this.launchAssistTimer <= 0) {
          this.pitchVel -= Math.max(penRL, penRR) * 4.5;
        }
      }

      // Sync final compression values to exact post-move wheel positions for crisp visual contact
      const finalYFL = this.pos.y + sinP2 * halfWheelbase - sinR2 * halfTrack;
      const finalYFR = this.pos.y + sinP2 * halfWheelbase + sinR2 * halfTrack;
      const finalYRL = this.pos.y - sinP2 * halfWheelbase - sinR2 * halfTrack;
      const finalYRR = this.pos.y - sinP2 * halfWheelbase + sinR2 * halfTrack;
      compFL = REST_SAG + (pHFL - finalYFL);
      compFR = REST_SAG + (pHFR - finalYFR);
      compRL = REST_SAG + (pHRL - finalYRL);
      compRR = REST_SAG + (pHRR - finalYRR);
    }

    if (jumpedThisFrame) {
      this.audio.playJump(this.vehicleType);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const fx = -sinY;
      const fz = -cosY;
      const rx = cosY;
      const rz = -sinY;
      const inCreek = groundHeightAt(this.pos.x, this.pos.z) < WATER_LEVEL + 0.15;
      for (let b = 0; b < 4; b++) {
        const side = b % 2 === 0 ? -1 : 1;
        const end = b < 2 ? 1 : -1;
        this.emitParticle(
          this.pos.x + fx * halfWheelbase * end + rx * halfTrack * side,
          this.pos.y + 0.1,
          this.pos.z + fz * halfWheelbase * end + rz * halfTrack * side,
          inCreek,
          1.2,
          3.2
        );
      }
    }

    // Check turbo boost pad trigger when driving over a glowing pad
    if (this.boostPadCooldown <= 0 && groundedCount > 0) {
      const pad = sampleBoostPadAt(this.pos.x, this.pos.z, this.mapId);
      if (pad) {
        this.boostPadTimer = 1.65;
        this.boostPadCooldown = 0.85;
        const padFx = Math.sin(pad.yaw);
        const padFz = Math.cos(pad.yaw);
        const truckFx = -Math.sin(this.yaw);
        const truckFz = -Math.cos(this.yaw);
        const dot = truckFx * padFx + truckFz * padFz;
        if (this.speed >= -1.5 && dot > -0.25) {
          this.speed = Math.max(this.speed, spec.boostMaxSpeed * 1.28);
        } else if (this.speed >= -1.5) {
          this.speed = Math.max(this.speed, spec.boostMaxSpeed * 1.22);
        }
        this.chassisBounceVel += 1.4;
        this.audio.playBoostPad();
        for (let b = 0; b < 10; b++) {
          this.emitParticle(
            this.pos.x + (Math.random() - 0.5) * 3.0,
            this.pos.y + 0.35,
            this.pos.z + (Math.random() - 0.5) * 3.0,
            false,
            1.6 + Math.random() * 1.4,
            4.6,
            0.12,
            0.94,
            0.98
          );
        }
      }
    }

    // Airborne state, jump distance records & touchdown impact feedback
    if (groundedCount === 0) {
      if (!this.wasAirborneForRecord) {
        this.jumpStartX = this.pos.x;
        this.jumpStartZ = this.pos.z;
        this.wasAirborneForRecord = true;
      }
      this.airTime += dt;
      if (this.velY < 0 && -this.velY > this.peakFallVel) {
        this.peakFallVel = -this.velY;
      }
    } else {
      if (this.wasAirborneForRecord && this.airTime >= 0.35) {
        const jumpDist = Math.hypot(this.pos.x - this.jumpStartX, this.pos.z - this.jumpStartZ);
        let beatAir = false;
        let beatDist = false;
        const roundedAir = Math.round(this.airTime * 10) / 10;
        const roundedDist = Math.round(jumpDist);
        if (roundedAir > this.records.bestAirTime) {
          this.records.bestAirTime = roundedAir;
          beatAir = true;
        }
        if (roundedDist > this.records.bestJumpDist && roundedDist >= 5) {
          this.records.bestJumpDist = roundedDist;
          beatDist = true;
        }
        if (beatAir || beatDist) {
          this.saveRecords();
          if (beatAir && beatDist) {
            this.showRecordToast(`New Best! ${roundedAir.toFixed(1)}s · ${roundedDist}m`);
          } else if (beatAir) {
            this.showRecordToast(`Best Air: ${roundedAir.toFixed(1)}s`);
          } else {
            this.showRecordToast(`Best Jump: ${roundedDist}m`);
          }
        }
      }
      this.wasAirborneForRecord = false;
      const impactVel = Math.max(maxImpactVel, this.peakFallVel);
      if (this.airborne && (impactVel > 1.8 || this.airTime > 0.22)) {
        const impact = Math.min(1.6, Math.max(impactVel, this.airTime * 6.0) * 0.13);
        this.chassisBounceVel -= impact * 4.6;
        if (impact > 0.22) {
          this.audio.playLandingThump(impact);
        }
        // Landing dust / water splash burst around all 4 tires
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const fx = -sinY;
        const fz = -cosY;
        const rx = cosY;
        const rz = -sinY;
        const inCreek = groundHeightAt(this.pos.x, this.pos.z) < WATER_LEVEL + 0.15;
        for (let b = 0; b < 8; b++) {
          const side = b % 2 === 0 ? -1 : 1;
          const end = b < 4 ? 1 : -1;
          this.emitParticle(
            this.pos.x + fx * halfWheelbase * end + rx * halfTrack * side,
            this.pos.y + 0.15,
            this.pos.z + fz * halfWheelbase * end + rz * halfTrack * side,
            inCreek
          );
        }
      }
      this.airTime = 0;
      this.peakFallVel = 0;
    }

    const heightAboveGround = Math.max(0, this.pos.y - avgGroundY);
    this.airborne = groundedCount === 0 && (heightAboveGround > 0.26 || this.airTime > 0.09);

    const springForce = -72 * this.chassisBounce - 9.5 * this.chassisBounceVel;
    this.chassisBounceVel += springForce * dt;
    this.chassisBounce += this.chassisBounceVel * dt;
    this.chassisBounce = THREE.MathUtils.clamp(this.chassisBounce, -0.35, 0.42);

    this.truck.root.position.copy(this.pos);
    this.truck.root.rotation.order = 'YXZ';
    this.truck.root.rotation.set(this.pitchAngle, this.yaw, this.rollAngle);
    this.truck.chassisGroup.position.y = this.chassisBounce;

    // Independent 4-wheel suspension travel (droops in air, snaps cleanly above surfaces when climbing)
    const rawT0 = THREE.MathUtils.clamp((compFL - REST_SAG) / vehicleScale, -0.38, 0.56);
    const rawT1 = THREE.MathUtils.clamp((compFR - REST_SAG) / vehicleScale, -0.38, 0.56);
    const rawT2 = THREE.MathUtils.clamp((compRL - REST_SAG) / vehicleScale, -0.38, 0.56);
    const rawT3 = THREE.MathUtils.clamp((compRR - REST_SAG) / vehicleScale, -0.38, 0.56);
    this.wheelTravel[0] = Math.max(
      rawT0,
      THREE.MathUtils.damp(this.wheelTravel[0], rawT0, 24, dt)
    );
    this.wheelTravel[1] = Math.max(
      rawT1,
      THREE.MathUtils.damp(this.wheelTravel[1], rawT1, 24, dt)
    );
    this.wheelTravel[2] = Math.max(
      rawT2,
      THREE.MathUtils.damp(this.wheelTravel[2], rawT2, 24, dt)
    );
    this.wheelTravel[3] = Math.max(
      rawT3,
      THREE.MathUtils.damp(this.wheelTravel[3], rawT3, 24, dt)
    );
    this.truck.wheelPivots.fl.position.y = this.truck.wheelRadius + this.wheelTravel[0];
    this.truck.wheelPivots.fr.position.y = this.truck.wheelRadius + this.wheelTravel[1];
    this.truck.wheelPivots.rl.position.y = this.truck.wheelRadius + this.wheelTravel[2];
    this.truck.wheelPivots.rr.position.y = this.truck.wheelRadius + this.wheelTravel[3];

    const scaledWheelR = this.truck.wheelRadius * vehicleScale;
    if (groundedCount > 0) {
      this.wheelSpin -= (this.speed / scaledWheelR) * dt;
    } else if (this.input.forward) {
      this.wheelSpin -= (this.input.boost ? 28 : 19) * dt;
    } else if (this.input.backward) {
      this.wheelSpin += 9 * dt;
    } else {
      this.wheelSpin -= (this.speed / scaledWheelR) * 0.45 * dt;
    }
    this.truck.wheelPivots.fl.rotation.y = this.steerAngle;
    this.truck.wheelPivots.fr.rotation.y = this.steerAngle;
    this.truck.wheelSpinners.fl.rotation.x = this.wheelSpin;
    this.truck.wheelSpinners.fr.rotation.x = this.wheelSpin;
    this.truck.wheelSpinners.rl.rotation.x = this.wheelSpin;
    this.truck.wheelSpinners.rr.rotation.x = this.wheelSpin;

    const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.08);
    this.truck.contactShadow.scale.set(shadowScale, 1, shadowScale);
    this.truck.contactShadow.position.y = 0.05 - heightAboveGround / vehicleScale;
    const shadowMat = this.truck.contactShadow.material as THREE.MeshBasicMaterial;
    shadowMat.opacity = Math.max(0.1, 0.55 - heightAboveGround * 0.08);

    // Simulated 4-speed automatic gearbox + Tachometer RPM
    const absSpeed = Math.abs(this.speed);
    if (this.speed < -0.5) {
      this.gear = 0; // Reverse
    } else if (absSpeed < 7) {
      this.gear = 1;
    } else if (absSpeed < 14) {
      this.gear = 2;
    } else if (absSpeed < 22) {
      this.gear = 3;
    } else {
      this.gear = 4;
    }

    const gearMin = [0, 0, 6.5, 13.5, 21.5][this.gear] ?? 0;
    const gearMax = [12, 8.2, 15.2, 23.2, 36.5][this.gear] ?? 36;
    const gearProgress = THREE.MathUtils.clamp((absSpeed - gearMin) / (gearMax - gearMin), 0, 1);
    const throttleBonus = this.input.forward || this.input.backward ? 950 : 0;
    const turboBonus = this.input.boost ? 1200 : 0;
    const airBonus = this.airborne && this.input.forward ? 900 : 0;
    const targetRpm = THREE.MathUtils.clamp(
      900 + gearProgress * 4650 + throttleBonus + turboBonus + airBonus,
      850,
      7200
    );
    this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 9.5, dt);

    // Water entry splash, expanding ripples & 4-wheel wake plumes vs dry dust
    const baseTerrainY = groundHeightAt(this.pos.x, this.pos.z);
    const inWater = groundedCount > 0 && baseTerrainY < WATER_LEVEL + 0.04 && this.pos.y < WATER_LEVEL + 0.35;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const fx = -sinY;
    const fz = -cosY;
    const rx = cosY;
    const rz = -sinY;

    if (inWater && !this.wasInWater) {
      this.audio.playSplash(Math.min(1.35, 0.7 + absSpeed * 0.04));
      this.chassisBounceVel -= Math.min(3.5, 1.2 + absSpeed * 0.12);
      this.spawnWaterRipple(this.pos.x, this.pos.z, 7.6);
      this.spawnWaterRipple(this.pos.x + fx * 1.4, this.pos.z + fz * 1.4, 5.4);
      this.spawnWaterRipple(this.pos.x - fx * 1.4, this.pos.z - fz * 1.4, 6.2);
      for (let s = 0; s < 28; s++) {
        const angle = (s / 28) * Math.PI * 2;
        this.emitParticle(
          this.pos.x + Math.cos(angle) * 1.6,
          WATER_LEVEL + 0.15,
          this.pos.z + Math.sin(angle) * 1.6,
          true,
          3.0 + Math.random() * 2.4,
          7.8
        );
      }
    }
    this.wasInWater = inWater;

    this.waterRippleTimer += dt;
    if (inWater && absSpeed > 1.2 && this.waterRippleTimer > 0.12) {
      this.waterRippleTimer = 0;
      this.spawnWaterRipple(this.pos.x, this.pos.z, 4.8 + Math.min(2.8, absSpeed * 0.12));
      this.chassisBounceVel += Math.sin(this.clock.elapsedTime * 9) * 0.35;
    }

    this.particleEmitTimer += dt;
    if (groundedCount > 0 && absSpeed > (inWater ? 1.0 : 3.5) && this.particleEmitTimer > (inWater ? 0.026 : 0.045)) {
      this.particleEmitTimer = 0;
      const rearDist = 1.8 * vehicleScale;
      const sideDist = 1.5 * vehicleScale;
      const rearLx = this.pos.x - fx * rearDist - rx * sideDist;
      const rearLz = this.pos.z - fz * rearDist - rz * sideDist;
      const rearRx = this.pos.x - fx * rearDist + rx * sideDist;
      const rearRz = this.pos.z - fz * rearDist + rz * sideDist;
      this.emitParticle(rearLx, this.pos.y + 0.18, rearLz, inWater, inWater ? 1.8 : 0, inWater ? 5.2 : 2.2);
      this.emitParticle(rearRx, this.pos.y + 0.18, rearRz, inWater, inWater ? 1.8 : 0, inWater ? 5.2 : 2.2);
      if (inWater) {
        const frontLx = this.pos.x + fx * rearDist - rx * sideDist;
        const frontLz = this.pos.z + fz * rearDist - rz * sideDist;
        const frontRx = this.pos.x + fx * rearDist + rx * sideDist;
        const frontRz = this.pos.z + fz * rearDist + rz * sideDist;
        this.emitParticle(frontLx, WATER_LEVEL + 0.16, frontLz, true, 2.2, 6.2);
        this.emitParticle(frontRx, WATER_LEVEL + 0.16, frontRz, true, 2.2, 6.2);
        this.emitParticle(rearLx - rx * 0.4, WATER_LEVEL + 0.2, rearLz - rz * 0.4, true, 2.4, 5.8);
        this.emitParticle(rearRx + rx * 0.4, WATER_LEVEL + 0.2, rearRz + rz * 0.4, true, 2.4, 5.8);
      }
    }

    // Tire skid / drift marks when turning hard, braking, or turbo-boosting on dry ground
    const isDriftingOrBraking =
      groundedCount >= 2 &&
      !inWater &&
      ((this.input.backward && this.speed > 5.5) ||
        ((this.input.left || this.input.right) && absSpeed > 13.5) ||
        (this.boostPadTimer > 0 && absSpeed > 10));
    this.skidTimer += dt;
    if (isDriftingOrBraking && this.skidTimer >= 0.042) {
      this.skidTimer = 0;
      const rearDist = 1.75 * vehicleScale;
      const sideDist = 1.48 * vehicleScale;
      const lx = this.pos.x - fx * rearDist - rx * sideDist;
      const lz = this.pos.z - fz * rearDist - rz * sideDist;
      const rrX = this.pos.x - fx * rearDist + rx * sideDist;
      const rrZ = this.pos.z - fz * rearDist + rz * sideDist;
      this.emitSkidMark(lx, surfaceHeightAt(lx, lz, this.mapId), lz, this.yaw);
      this.emitSkidMark(rrX, surfaceHeightAt(rrX, rrZ, this.mapId), rrZ, this.yaw);
    }

    // Smashable Props (crates, hay bales, traffic cones)
    const smashables = this.worldProps.smashables;
    const hitRadius = 2.1 * vehicleScale;
    for (let i = 0; i < smashables.length; i++) {
      const sp = smashables[i];
      if (sp.smashed) continue;
      const dx = sp.x - this.pos.x;
      const dz = sp.z - this.pos.z;
      const minD = hitRadius + sp.radius;
      if (dx * dx + dz * dz < minD * minD && Math.abs(this.pos.y - sp.y) < 2.6) {
        this.worldProps.smashProp(sp, fx * this.speed, fz * this.speed);
        this.audio.playPropSmash();
        this.speed *= 0.985;
        this.chassisBounceVel += 0.9;
        const [pr, pg, pb] =
          sp.kind === 'cone' ? [1.0, 0.48, 0.12] : sp.kind === 'hay' ? [0.96, 0.78, 0.18] : [0.88, 0.62, 0.3];
        for (let k = 0; k < 8; k++) {
          this.emitParticle(sp.x, sp.y + 0.5, sp.z, false, 2.2, 5.2, pr, pg, pb);
        }
      }
    }

    // Gentle bouncy collisions with AI traffic & roaming friends
    const npcs = this.npcTraffic.vehicles;
    const playerRad = 2.1 * vehicleScale;
    for (let i = 0; i < npcs.length; i++) {
      const nv = npcs[i];
      if (!this.companionsEnabled && nv.role === 'friend') continue;
      if (this.pos.y >= nv.y + nv.topY - 0.25) continue;
      const dx = this.pos.x - nv.x;
      const dz = this.pos.z - nv.z;
      const minD = playerRad + nv.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        this.pos.x += nx * overlap * 0.65;
        this.pos.z += nz * overlap * 0.65;
        this.npcTraffic.handlePlayerBump(nv, -nx, -nz, Math.abs(this.speed));
        const inward = fx * this.speed * nx + fz * this.speed * nz;
        if (inward < 0) {
          this.speed *= 0.72;
          this.chassisBounceVel += nv.role === 'friend' ? 1.8 : 1.1;
          if (nv.beepCooldown <= 0) {
            nv.beepCooldown = 1.6;
            this.audio.playFriendBeep(nv.role === 'friend');
          }
        }
      }
    }

    // Forest Animal Proximity Reactions
    this.animalCheckTimer += dt;
    if (this.animalCheckTimer >= 0.25) {
      this.animalCheckTimer = 0;
      const nearAnimal = this.worldProps.reactAnimalsToTruck(this.pos.x, this.pos.z, false);
      if (nearAnimal) {
        this.audio.playAnimalChirp(nearAnimal);
      }
    }

    // Collect Golden Pine Stars & Trigger Fireworks Celebration
    const stars = this.worldProps.stars;
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      if (st.collected) continue;
      const dist = Math.hypot(this.pos.x - st.x, this.pos.y + 1.2 - st.y, this.pos.z - st.z);
      if (dist < 4.5) {
        st.collected = true;
        st.group.visible = false;
        this.starsCollected++;
        this.records.totalStarsLifetime += 1;
        this.saveRecords();
        this.audio.playStarChime();
        this.chassisBounceVel += 1.6;
        this.network.sendStarCollect(i);
        if (this.starsCollected >= stars.length && !this.celebrationTriggered) {
          this.celebrationTriggered = true;
          this.celebrating = true;
          this.fireworkShowTimer = 9.5;
          this.fireworkBurstTimer = 0.05;
          this.audio.playCelebrationFanfare();
        }
        this.emitHud();
      }
    }

    this.audio.updateEngine(
      absSpeed / spec.maxSpeed,
      this.input.forward || this.input.backward,
      this.input.boost,
      this.vehicleType
    );
  }

  private updateCamera(dt: number): void {
    const viewYaw = this.yaw + this.orbitYawOffset;
    const sinY = Math.sin(viewYaw);
    const cosY = Math.cos(viewYaw);
    _forwardVec.set(-sinY, 0, -cosY);

    if (this.cameraMode === 'hood') {
      this.truck.root.updateMatrixWorld(true);
      const spec = VEHICLE_SPECS[this.vehicleType];
      if (this.truck.cockpitEyeLocal) {
        _hoodEyeWorld.copy(this.truck.cockpitEyeLocal).applyMatrix4(this.truck.chassisGroup.matrixWorld);
        _camDesired.copy(_hoodEyeWorld);
      } else {
        const truckSin = Math.sin(this.yaw);
        const truckCos = Math.cos(this.yaw);
        const pitchLift = Math.sin(this.pitchAngle) * spec.hoodForward;
        _camDesired.set(
          this.pos.x - truckSin * spec.hoodForward,
          this.pos.y + spec.hoodHeight + pitchLift,
          this.pos.z - truckCos * spec.hoodForward
        );
      }
      _camLookTarget.set(
        _camDesired.x + _forwardVec.x * 22.0,
        _camDesired.y - 2.2 - Math.sin(this.orbitPitchOffset) * 8.0 + Math.sin(this.pitchAngle) * 18.0,
        _camDesired.z + _forwardVec.z * 22.0
      );
    } else {
      const baseDist = (this.cameraMode === 'wide' ? 17.5 : 10.8) * this.orbitZoomScale;
      const baseHeight = (this.cameraMode === 'wide' ? 7.8 : 4.4) * this.orbitZoomScale;
      const pitchHeight = Math.sin(this.orbitPitchOffset) * baseDist * 0.72;
      const horizDist = Math.max(3.5, baseDist * Math.cos(this.orbitPitchOffset * 0.65));

      _camDesired.set(
        this.pos.x - _forwardVec.x * horizDist,
        this.pos.y + baseHeight + pitchHeight,
        this.pos.z - _forwardVec.z * horizDist
      );
      _camLookTarget.set(
        this.pos.x + _forwardVec.x * 3.5,
        this.pos.y + 1.85,
        this.pos.z + _forwardVec.z * 3.5
      );
    }

    const groundAtCam = surfaceHeightAt(_camDesired.x, _camDesired.z);
    if (_camDesired.y < groundAtCam + 1.35) {
      _camDesired.y = groundAtCam + 1.35;
    }

    if (this.cameraMode === 'hood') {
      // Lock directly to the front hood with zero trailing lag so high speed never drags into the cab
      this.camera.position.copy(_camDesired);
    } else {
      const dampLambda = this.isDraggingLook ? 22 : 7.8;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, dampLambda, dt);
    }
    this.camera.lookAt(_camLookTarget);

    const isShortLandscape = this.camera.aspect > 1.75 && (this.container.clientHeight || window.innerHeight) < 520;
    const baseFov = isShortLandscape ? 68 : 62;
    const targetFov =
      this.boostPadTimer > 0
        ? baseFov + 11
        : this.input.boost
          ? baseFov + 8
          : baseFov + Math.min(6, Math.abs(this.speed) * 0.22);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const p = getSkyPreset(this.mapId, this.timeOfDay);
    // Snap shadow camera target to world-space shadow texel grid so soft PCF
    // shadows remain rock-steady without shimmering as the vehicle drives.
    const texelWorld = (72 * 2) / 2048;
    const snapX = Math.round(this.pos.x / texelWorld) * texelWorld;
    const snapY = Math.round(this.pos.y / texelWorld) * texelWorld;
    const snapZ = Math.round(this.pos.z / texelWorld) * texelWorld;
    this.sunLight.position.set(
      snapX + p.sunPos[0],
      snapY + p.sunPos[1],
      snapZ + p.sunPos[2]
    );
    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunLight.target.updateMatrixWorld();
    updateSSSLighting(this.sunLight, this.camera, p.isNight);
  }

  private emitHud(): void {
    const uncollectedStars: { x: number; z: number }[] = [];
    for (let i = 0; i < this.worldProps.stars.length; i++) {
      const st = this.worldProps.stars[i];
      if (!st.collected) {
        uncollectedStars.push({ x: st.x, z: st.z });
      }
    }
    const npcMarkers = this.npcTraffic.vehicles
      .filter((v) => this.companionsEnabled || v.role !== 'friend')
      .map((v) => ({
        x: v.x,
        z: v.z,
        yaw: v.yaw,
        role: v.role,
        following: v.following,
      }));
    const remoteMarkers: RemotePlayerMarker[] = [];
    this.remotePlayers.forEach((rig) => {
      remoteMarkers.push({
        id: rig.id,
        name: rig.name,
        x: rig.x,
        z: rig.z,
        yaw: rig.yaw,
      });
    });
    this.onHudUpdate({
      speedKmh: Math.round(Math.abs(this.speed) * 2.8),
      rpm: Math.round(this.rpm),
      gear: this.gear,
      starsCollected: this.starsCollected,
      totalStars: this.worldProps.stars.length,
      zoneName: getZoneNameAt(this.pos.x, this.pos.z),
      inWater: this.wasInWater,
      airborne: this.airborne,
      webglLost: this.webglLost,
      truckX: this.pos.x,
      truckZ: this.pos.z,
      truckYaw: this.yaw,
      uncollectedStars,
      npcMarkers,
      remotePlayers: remoteMarkers,
      celebrating: this.celebrating,
      helperMode: this.helperMode,
      photoMode: this.photoMode,
      mapId: this.mapId,
      vehicleType: this.vehicleType,
      boostPadActive: this.boostPadTimer > 0,
      records: { ...this.records },
      recordToast: this.recordToast,
      fps: this.currentFps,
      dirtLevel: this.dirtLevel,
      dirtLabel: this.dirtLabel,
      dirtCssHex: this.dirtCssHex,
      headlightsOn: this.headlightsOn,
      weatherMode: this.weatherMode,
      activeWeather: this.weatherState.active,
    });
    if (typeof document !== 'undefined') {
      document.body.dataset.dirt = this.dirtLevel.toFixed(2);
      document.body.dataset.headlights = this.headlightsOn ? 'on' : 'off';
      document.body.dataset.headlightMode = this.headlightMode;
      document.body.dataset.camera = this.cameraMode;
      document.body.dataset.weatherMode = this.weatherMode;
      document.body.dataset.weather = this.weatherState.active;
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const nowMs = performance.now();
    const frameMs = nowMs - this.fpsLastTime;
    this.fpsLastTime = nowMs;
    if (frameMs > 0 && frameMs < 1500) {
      this.fpsAccumMs += frameMs;
      this.fpsFrames += 1;
      if (this.fpsAccumMs >= 350) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / this.fpsAccumMs);
        this.fpsFrames = 0;
        this.fpsAccumMs = 0;
      }
    }

    const rawDelta = this.clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = this.clock.elapsedTime;

    // Live crossfading biome soundscape (works even while paused in Photo Mode)
    const biomeWeights =
      this.mapId === 'grand'
        ? getGrandBiomeWeights(this.pos.x, this.pos.z)
        : this.mapId === 'village'
          ? { wood: 0.65, desert: 0, city: 0.35, ice: 0 }
          : this.mapId === 'ice'
            ? { wood: 0, desert: 0, city: 0, ice: 1 }
            : this.mapId === 'canyon'
              ? { wood: 0, desert: 1, city: 0, ice: 0 }
              : this.mapId === 'city'
                ? { wood: 0, desert: 0, city: 1, ice: 0 }
                : { wood: 1, desert: 0, city: 0, ice: 0 };
    this.audio.updateBiomeAmbience(dt, elapsed, biomeWeights, this.timeOfDay === 'starlight');

    if (!this.photoMode) {
      this.updatePhysics(dt);
      this.updateParticles(dt);
      this.truck.updateExtras?.(elapsed, this.speed);

      // Update biome-matched dirt buildup & water wash-off
      const biomeDirt = resolveBiomeDirt(this.mapId, {
        forest: biomeWeights.wood,
        canyon: biomeWeights.desert,
        city: biomeWeights.city,
        ice: biomeWeights.ice,
      });
      // Dynamic weather & living atmosphere (auto-matched to biome with World tab override)
      const skyPreset = getSkyPreset(this.mapId, this.timeOfDay);
      const targetWeather = resolveBiomeWeather(this.mapId, this.weatherMode, {
        forest: biomeWeights.wood,
        canyon: biomeWeights.desert,
        city: biomeWeights.city,
        ice: biomeWeights.ice,
      });
      this.weatherState = stepWeatherState(this.weatherState, targetWeather, this.timeOfDay, dt);
      const wProfile = WEATHER_PROFILES[this.weatherState.active];

      // Modulate scene fog, ambient/sun light, and subtle rare distant lightning at dusk/night
      const tintMix = skyPreset.isNight ? wProfile.fogTintMix * 0.45 : wProfile.fogTintMix;
      this._weatherTintColor.setHex(wProfile.fogTintHex);
      this._weatherFogColor.setHex(skyPreset.fog).lerp(this._weatherTintColor, tintMix);
      this.fog.color.copy(this._weatherFogColor);
      this.fog.density = skyPreset.fogDensity * this.weatherState.fogDensityMul;
      const bgMul = skyPreset.isNight ? 0.25 : 0.6;
      this._weatherBgColor.setHex(skyPreset.bg).lerp(this._weatherFogColor, tintMix * bgMul);
      if (this.weatherState.lightningFlash > 0.01) {
        this._weatherBgColor.lerp(this._weatherTintColor.setHex(0xcbe2ff), this.weatherState.lightningFlash * 0.35);
      }
      (this.scene.background as THREE.Color).copy(this._weatherBgColor);
      const flashBoost = this.weatherState.lightningFlash * 2.4;
      this.sunLight.intensity = skyPreset.sunIntensity * this.weatherState.sunMul + flashBoost;
      this.hemiLight.intensity =
        skyPreset.hemiIntensity * this.weatherState.ambientMul + flashBoost * 0.45;

      // Update precipitation & living atmosphere particles around the moving camera/vehicle
      const velX = Math.sin(this.yaw) * this.speed;
      const velZ = -Math.cos(this.yaw) * this.speed;
      this.weatherSystem.update(
        this.weatherState,
        this.timeOfDay,
        this.pos.x,
        this.pos.y,
        this.pos.z,
        velX,
        velZ,
        elapsed,
        dt
      );

      // Update biome-matched dirt accumulation, rain wetness sheen & auto wipers
      this.dirtLabel = biomeDirt.label;
      this.dirtCssHex = biomeDirt.cssHex;
      const dirtStep = stepDirtAccumulation({
        dt,
        speed: this.speed,
        steerAbs: Math.abs(this.steerAngle),
        groundedRatio: this.airborne ? 0 : 1,
        inWater: this.wasInWater,
        buildupRate: biomeDirt.buildupRate * wProfile.dirtBuildMul,
        currentDirt: this.dirtLevel,
        currentWetness: this.dirtWetness,
      });
      this.dirtLevel = dirtStep.dirt;
      this.dirtWetness = dirtStep.wetness;
      if (dirtStep.justSplashed) {
        this.wiperTimer = Math.max(this.wiperTimer, 2.2);
      } else if (this.weatherState.wiperActive) {
        // Keep wipers sweeping steadily during rain or snow
        this.wiperTimer = Math.max(this.wiperTimer, 0.8);
      } else if (this.wiperTimer > 0) {
        this.wiperTimer = Math.max(0, this.wiperTimer - dt);
      }
      const effectiveWetness = Math.max(this.dirtWetness, this.weatherState.wetness);
      setVehicleDirtUniforms(
        this.dirtLevel,
        biomeDirt.r,
        biomeDirt.g,
        biomeDirt.b,
        effectiveWetness
      );

      // Update working headlights, volumetric beams, brake flare, reverse lamps & turn signals
      const lightState = computeVehicleLightState({
        mode: this.headlightMode,
        timeOfDay: this.timeOfDay,
        isNight: skyPreset.isNight,
        speed: this.speed,
        backwardPressed: this.input.backward,
        forwardPressed: this.input.forward,
        steerAngle: this.steerAngle,
        elapsed,
      });
      this.headlightsOn = lightState.headlightsOn;
      this.truck.setLightSignals?.(lightState);
      this.headlightBeams.setLightOutput(lightState, skyPreset.isNight);

      // Update first-person cockpit gauge cluster, steering wheel & wipers when active
      if (this.cameraMode === 'hood') {
        const paint = TRUCK_COLORS.find((c) => c.id === this.truckColor) ?? TRUCK_COLORS[0];
        this.truck.updateCockpit?.({
          speedKmh: Math.round(Math.abs(this.speed) * 2.8),
          rpm: Math.round(this.rpm),
          gear: this.gear,
          steerAngle: this.steerAngle,
          lights: lightState,
          dirtLevel: this.dirtLevel,
          dirtCssHex: this.dirtCssHex,
          wiperTimer: this.wiperTimer,
          elapsed,
          accentHex: paint.accentHex,
        });
      }

      this.worldProps.update(elapsed, dt, this.timeOfDay === 'starlight', this.helperMode);
      this.npcTraffic.update(
        dt,
        elapsed,
        this.pos.x,
        this.pos.y,
        this.pos.z,
        this.yaw,
        this.timeOfDay === 'starlight',
        this.worldProps.obstacles
      );
      this.updateRemotePlayers(dt, elapsed);
      this.network.sendState({
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        yaw: this.yaw,
        pitch: this.pitchAngle,
        roll: this.rollAngle,
        speed: this.speed,
        steer: this.steerAngle,
        airborne: this.airborne,
        inWater: this.wasInWater,
      });

      // Update 3D floating guide arrow when Helper Mode is active
      if (this.helperMode) {
        let nearestDistSq = Infinity;
        let nearestX = 0;
        let nearestZ = 0;
        let foundStar = false;
        const stars = this.worldProps.stars;
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          if (st.collected) continue;
          const dx = st.x - this.pos.x;
          const dz = st.z - this.pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < nearestDistSq) {
            nearestDistSq = dSq;
            nearestX = st.x;
            nearestZ = st.z;
            foundStar = true;
          }
        }
        if (foundStar) {
          this.helperArrowGroup.visible = true;
          const targetYaw = Math.atan2(-(nearestX - this.pos.x), -(nearestZ - this.pos.z));
          const delta = ((targetYaw - this.helperArrowYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.helperArrowYaw += delta * (1 - Math.exp(-10 * dt));
          const spec = VEHICLE_SPECS[this.vehicleType];
          const bob = Math.sin(elapsed * 4.2) * 0.14;
          const pulse = 1.0 + Math.sin(elapsed * 4.8) * 0.05;
          if (this.cameraMode === 'hood') {
            const lookSin = Math.sin(this.yaw + this.orbitYawOffset);
            const lookCos = Math.cos(this.yaw + this.orbitYawOffset);
            this.helperArrowGroup.position.set(
              this.pos.x - lookSin * (spec.hoodForward + 7.2),
              this.pos.y + spec.hoodHeight + 1.85 + bob,
              this.pos.z - lookCos * (spec.hoodForward + 7.2)
            );
            this.helperArrowGroup.scale.setScalar(0.68 * pulse);
          } else {
            const heightLift = this.cameraMode === 'wide' ? 1.05 : 0.85;
            this.helperArrowGroup.position.set(
              this.pos.x,
              this.pos.y + spec.roofHeight + heightLift + bob,
              this.pos.z
            );
            this.helperArrowGroup.scale.setScalar((this.cameraMode === 'wide' ? 1.18 : 0.96) * pulse);
          }
          this.helperArrowGroup.rotation.set(0, this.helperArrowYaw, 0);
        } else {
          this.helperArrowGroup.visible = false;
        }
      } else {
        this.helperArrowGroup.visible = false;
      }

      this.terrainRig.waterMesh.position.y = WATER_LEVEL + Math.sin(elapsed * 1.8) * 0.035;
      const wx = (this.textures.waterRippleMap.offset.x + dt * 0.06) % 1;
      const wy = (this.textures.waterRippleMap.offset.y + dt * 0.035) % 1;
      this.textures.waterRippleMap.offset.set(wx, wy);
      this.textures.waterNormalMap.offset.set(wx, wy);
      this.textures.waterRoughnessMap.offset.set(wx, wy);
      this.textures.waterAOMap.offset.set(wx, wy);
      this.terrainRig.boostTexture.offset.y = (this.terrainRig.boostTexture.offset.y - dt * 1.4) % 1;

      // Animate local & remote roof toppers
      this.localTopperRig?.update(elapsed, this.speed);
      this.remotePlayers.forEach((rig) => rig.topperRig?.update(elapsed, rig.speed));

      // Animate turbo exhaust flames & fiery ember sparks
      const showFlames = this.boostPadTimer > 0 || (this.input.boost && (this.input.forward || Math.abs(this.speed) > 1.5));
      for (let i = 0; i < this.exhaustCones.length; i++) {
        const cone = this.exhaustCones[i];
        cone.visible = showFlames;
        if (showFlames) {
          const boostMul = this.boostPadTimer > 0 ? 1.48 : 1.05;
          const flicker = 0.8 + Math.sin(elapsed * 42 + i * 2.1) * 0.28 + Math.random() * 0.16;
          cone.scale.set(boostMul * 0.92, boostMul * 0.92, boostMul * flicker);
        }
      }
      if (showFlames && Math.random() < 0.65) {
        const ex = EXHAUST_ANCHORS[this.vehicleType];
        const sc = VEHICLE_SPECS[this.vehicleType].scale;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const side = Math.random() < 0.5 ? -1 : 1;
        const exX = this.pos.x + sinY * (ex.z * sc) + cosY * (side * ex.x * sc);
        const exZ = this.pos.z + cosY * (ex.z * sc) - sinY * (side * ex.x * sc);
        this.emitParticle(
          exX,
          this.pos.y + ex.y * sc,
          exZ,
          false,
          0.4,
          1.4,
          1.0,
          this.boostPadTimer > 0 ? 0.88 : 0.45,
          this.boostPadTimer > 0 ? 0.25 : 0.08
        );
      }

      // Fade skid marks smoothly
      for (let i = 0; i < this.skidMarks.length; i++) {
        const sk = this.skidMarks[i];
        if (!sk.active) continue;
        sk.life += dt;
        if (sk.life >= sk.maxLife) {
          sk.active = false;
          sk.mesh.visible = false;
        } else {
          sk.mat.opacity = 0.52 * (1 - sk.life / sk.maxLife);
        }
      }

      // Giant bouncy soccer ball physics & truck bump interaction
      this.ballSoundCooldown = Math.max(0, this.ballSoundCooldown - dt);
      const bdx = this.ballPos.x - this.pos.x;
      const bdz = this.ballPos.z - this.pos.z;
      const minBallD = this.ballRadius + 2.15 * VEHICLE_SPECS[this.vehicleType].scale;
      const bDistSq = bdx * bdx + bdz * bdz;
      if (bDistSq < minBallD * minBallD && bDistSq > 0.0001 && Math.abs(this.ballPos.y - (this.pos.y + 1.4)) < this.ballRadius + 2.0) {
        const d = Math.sqrt(bDistSq);
        const nx = bdx / d;
        const nz = bdz / d;
        const overlap = minBallD - d;
        this.ballPos.x += nx * overlap;
        this.ballPos.z += nz * overlap;
        const kick = Math.max(7.5, Math.abs(this.speed) * 1.45);
        this.ballVel.x = nx * kick;
        this.ballVel.z = nz * kick;
        this.ballVel.y = Math.max(this.ballVel.y, 3.6 + Math.min(8.5, Math.abs(this.speed) * 0.28));
        this.chassisBounceVel += 0.85;
        if (this.ballSoundCooldown <= 0) {
          this.ballSoundCooldown = 0.22;
          this.audio.playBallBounce(Math.min(1, kick / 26));
        }
      }
      // Ball slope rolling, gravity, bounce & soft drag
      const hC = surfaceHeightAt(this.ballPos.x, this.ballPos.z, this.mapId);
      const hX = surfaceHeightAt(this.ballPos.x + 1.2, this.ballPos.z, this.mapId);
      const hZ = surfaceHeightAt(this.ballPos.x, this.ballPos.z + 1.2, this.mapId);
      const ballOnGround = this.ballPos.y <= hC + this.ballRadius + 0.16;
      if (ballOnGround) {
        this.ballVel.x += ((hC - hX) / 1.2) * 14.0 * dt;
        this.ballVel.z += ((hC - hZ) / 1.2) * 14.0 * dt;
        this.ballVel.x *= Math.exp(-0.95 * dt);
        this.ballVel.z *= Math.exp(-0.95 * dt);
      } else {
        this.ballVel.y -= 19.6 * dt;
      }
      this.ballPos.addScaledVector(this.ballVel, dt);
      const groundAtBall = surfaceHeightAt(this.ballPos.x, this.ballPos.z, this.mapId);
      if (this.ballPos.y < groundAtBall + this.ballRadius) {
        this.ballPos.y = groundAtBall + this.ballRadius;
        if (this.ballVel.y < -2.2) {
          if (this.ballSoundCooldown <= 0) {
            this.ballSoundCooldown = 0.2;
            this.audio.playBallBounce(Math.min(1, -this.ballVel.y / 14));
          }
          this.ballVel.y = -this.ballVel.y * 0.6;
        } else {
          this.ballVel.y = 0;
        }
      }
      // Keep soccer ball inside map bounds
      const bBounds = getMapBounds(this.mapId);
      if (bBounds.shape === 'rect') {
        if (Math.abs(this.ballPos.x) > bBounds.halfX - 4) {
          this.ballPos.x = Math.sign(this.ballPos.x) * (bBounds.halfX - 4);
          this.ballVel.x *= -0.65;
        }
        if (Math.abs(this.ballPos.z) > bBounds.halfZ - 4) {
          this.ballPos.z = Math.sign(this.ballPos.z) * (bBounds.halfZ - 4);
          this.ballVel.z *= -0.65;
        }
      } else {
        const bR = Math.hypot(this.ballPos.x, this.ballPos.z);
        if (bR > bBounds.radius - 4) {
          this.ballPos.x = (this.ballPos.x / bR) * (bBounds.radius - 4);
          this.ballPos.z = (this.ballPos.z / bR) * (bBounds.radius - 4);
          const nx = this.ballPos.x / (bBounds.radius - 4);
          const nz = this.ballPos.z / (bBounds.radius - 4);
          const dot = this.ballVel.x * nx + this.ballVel.z * nz;
          if (dot > 0) {
            this.ballVel.x -= 1.65 * dot * nx;
            this.ballVel.z -= 1.65 * dot * nz;
          }
        }
      }
      this.ballMesh.position.copy(this.ballPos);
      this.ballMesh.rotation.z -= (this.ballVel.x / this.ballRadius) * dt;
      this.ballMesh.rotation.x += (this.ballVel.z / this.ballRadius) * dt;
      const ballAir = Math.max(0, this.ballPos.y - (groundAtBall + this.ballRadius));
      this.ballShadow.position.set(this.ballPos.x, groundAtBall + 0.08, this.ballPos.z);
      const bsScale = Math.max(0.45, 1 - ballAir * 0.08);
      this.ballShadow.scale.set(bsScale, 1, bsScale);
      this.ballShadowMat.opacity = Math.max(0.08, 0.36 - ballAir * 0.05);

      // Update floating emote bubbles
      for (let i = this.activeEmotes.length - 1; i >= 0; i--) {
        const em = this.activeEmotes[i];
        em.life += dt;
        if (em.life >= em.maxLife) {
          em.sprite.parent?.remove(em.sprite);
          em.texture.dispose();
          em.mat.dispose();
          this.activeEmotes.splice(i, 1);
        } else {
          const p = em.life / em.maxLife;
          const pop = p < 0.14 ? 0.4 + (p / 0.14) * 0.78 : p < 0.24 ? 1.18 - ((p - 0.14) / 0.1) * 0.18 : 1.0;
          em.sprite.scale.set(2.8 * pop, 2.8 * pop, 1);
          em.sprite.position.y = em.baseY + p * 2.15;
          em.mat.opacity = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1.0;
        }
      }

      if (this.recordToastTimer > 0) {
        this.recordToastTimer = Math.max(0, this.recordToastTimer - dt);
        if (this.recordToastTimer === 0) {
          this.recordToast = undefined;
          this.emitHud();
        }
      }
    } else {
      // Hide helper arrow during crisp Photo Mode shots
      this.helperArrowGroup.visible = false;
    }

    this.updateCamera(dt);
    this.opticsElapsed += dt;
    const opticsPreset = getSkyPreset(this.mapId, this.timeOfDay);
    updateOpticsLighting(
      this.sunLight,
      this.hemiLight,
      this.camera,
      this.opticsElapsed,
      this.terrainRig.waterMesh.position.y,
      opticsPreset.isNight
    );

    this.hudTimer += dt;
    if (this.hudTimer >= 0.065) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.graphicsSettings.planarReflections) {
      this.reflectionRig?.render(
        this.renderer,
        this.scene,
        this.camera,
        this.terrainRig.waterMesh,
        this.terrainRig.waterMesh.position.y,
        [this.helperArrowGroup]
      );
    } else {
      opticsGlobalUniforms.uReflEnabled.value = 0.0;
    }
    if (this.postFx) {
      this.postFx.render(this.scene, {
        camera: this.camera,
        sunLight: this.sunLight,
        fogColor: this.fog.color,
        fogDensity: this.fog.density,
        elapsed: this.opticsElapsed,
        waterLevel: this.terrainRig.waterMesh.position.y,
        isNight: opticsPreset.isNight,
        isSunset: this.timeOfDay === 'sunset',
        volumetricFog: this.graphicsSettings.volumetricFog,
        emissiveBloom: this.graphicsSettings.emissiveBloom,
        filmicToneMapping: this.graphicsSettings.filmicToneMapping,
      });
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('dblclick', this.handleDoubleClick);

    this.network.disconnect();
    this.clearRemotePlayers();
    this.audio.dispose();
    this.weatherSystem.dispose();
    this.headlightBeams.dispose();
    this.truck.dispose();
    this.npcTraffic.dispose();
    this.worldProps.dispose();
    this.terrainRig.dispose();
    this.reflectionRig?.dispose();
    this.reflectionRig = null;
    this.postFx?.dispose();
    this.postFx = null;
    this.textures.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.rippleGeo.dispose();
    this.ripples.forEach((r) => r.mat.dispose());
    this.fireworkGeo.dispose();
    this.fireworkMat.dispose();
    this.helperArrowGeo1.dispose();
    this.helperArrowGeo2.dispose();
    this.helperArrowMat.dispose();
    this.helperArrowOutlineMat.dispose();
    this.localTopperRig?.dispose();
    this.exhaustOuterGeo.dispose();
    this.exhaustInnerGeo.dispose();
    this.exhaustOuterMat.dispose();
    this.exhaustInnerMat.dispose();
    this.skidGeo.dispose();
    this.skidMarks.forEach((s) => s.mat.dispose());
    this.activeEmotes.forEach((em) => {
      em.sprite.parent?.remove(em.sprite);
      em.texture.dispose();
      em.mat.dispose();
    });
    this.ballGeo.dispose();
    this.ballTex.dispose();
    this.ballMat.dispose();
    this.ballShadowGeo.dispose();
    this.ballShadowMat.dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
