import type { MapId, TimeOfDay } from './types';

export type HeadlightMode = 'auto' | 'on' | 'off';

export type TurnSignalState = 'off' | 'left' | 'right';

export interface DirtColorProfile {
  /** RGB color (0..1 linear-ish sRGB hex). */
  hex: number;
  /** CSS hex string for subtle UI gauge matching active biome. */
  cssHex: string;
  /** Human-readable biome grime label. */
  label: string;
  /** Multiplier for how rapidly dirt coats the lower body. */
  buildupRate: number;
  /** Base roughness when dry. */
  dryRoughness: number;
}

export const BIOME_DIRT_PROFILES: Record<Exclude<MapId, 'grand'>, DirtColorProfile> = {
  timberland: {
    hex: 0x4b3624,
    cssHex: '#7c5a3c',
    label: 'Mud',
    buildupRate: 1.15,
    dryRoughness: 0.92,
  },
  village: {
    hex: 0x665441,
    cssHex: '#8d765c',
    label: 'Dust',
    buildupRate: 0.72,
    dryRoughness: 0.9,
  },
  canyon: {
    hex: 0x9c4b30,
    cssHex: '#c06746',
    label: 'Red Dust',
    buildupRate: 1.35,
    dryRoughness: 0.94,
  },
  city: {
    hex: 0x4b4f56,
    cssHex: '#787f89',
    label: 'Grime',
    buildupRate: 0.45,
    dryRoughness: 0.86,
  },
  ice: {
    hex: 0xcbdbe9,
    cssHex: '#b9d4ec',
    label: 'Frost',
    buildupRate: 1.05,
    dryRoughness: 0.78,
  },
};

export interface BiomeWeights {
  forest: number;
  canyon: number;
  city: number;
  ice: number;
}

export interface BlendedDirtColor {
  r: number;
  g: number;
  b: number;
  buildupRate: number;
  label: string;
  cssHex: string;
}

function hexToRgb01(hex: number): { r: number; g: number; b: number } {
  return {
    r: ((hex >> 16) & 0xff) / 255,
    g: ((hex >> 8) & 0xff) / 255,
    b: (hex & 0xff) / 255,
  };
}

/**
 * Resolves the dirt/mud/dust/frost color & buildup rate for any map,
 * blending smoothly across all 4 quadrants on the Grand Frontier map.
 */
export function resolveBiomeDirt(mapId: MapId, weights?: BiomeWeights): BlendedDirtColor {
  if (mapId !== 'grand') {
    const p = BIOME_DIRT_PROFILES[mapId];
    const rgb = hexToRgb01(p.hex);
    return { ...rgb, buildupRate: p.buildupRate, label: p.label, cssHex: p.cssHex };
  }

  const w = weights ?? { forest: 1, canyon: 0, city: 0, ice: 0 };
  const sum = Math.max(1e-5, w.forest + w.canyon + w.city + w.ice);
  const wf = w.forest / sum;
  const wc = w.canyon / sum;
  const wu = w.city / sum;
  const wi = w.ice / sum;

  const cf = hexToRgb01(BIOME_DIRT_PROFILES.timberland.hex);
  const cc = hexToRgb01(BIOME_DIRT_PROFILES.canyon.hex);
  const cu = hexToRgb01(BIOME_DIRT_PROFILES.city.hex);
  const ci = hexToRgb01(BIOME_DIRT_PROFILES.ice.hex);

  const r = cf.r * wf + cc.r * wc + cu.r * wu + ci.r * wi;
  const g = cf.g * wf + cc.g * wc + cu.g * wu + ci.g * wi;
  const b = cf.b * wf + cc.b * wc + cu.b * wu + ci.b * wi;
  const buildupRate =
    BIOME_DIRT_PROFILES.timberland.buildupRate * wf +
    BIOME_DIRT_PROFILES.canyon.buildupRate * wc +
    BIOME_DIRT_PROFILES.city.buildupRate * wu +
    BIOME_DIRT_PROFILES.ice.buildupRate * wi;

  let dominant = BIOME_DIRT_PROFILES.timberland;
  let maxW = wf;
  if (wc > maxW) {
    maxW = wc;
    dominant = BIOME_DIRT_PROFILES.canyon;
  }
  if (wu > maxW) {
    maxW = wu;
    dominant = BIOME_DIRT_PROFILES.city;
  }
  if (wi > maxW) {
    dominant = BIOME_DIRT_PROFILES.ice;
  }

  return { r, g, b, buildupRate, label: dominant.label, cssHex: dominant.cssHex };
}

export interface DirtStepInput {
  dt: number;
  speed: number;
  steerAbs: number;
  groundedRatio: number;
  inWater: boolean;
  buildupRate: number;
  currentDirt: number;
  currentWetness: number;
}

export interface DirtStepResult {
  dirt: number;
  wetness: number;
  /** Remaining timer/amount that triggers windshield wiper sweeps. */
  justSplashed: boolean;
}

/**
 * Pure simulation step for biome dirt/mud/frost accumulation and water wash-off.
 */
export function stepDirtAccumulation(input: DirtStepInput): DirtStepResult {
  const dt = Math.max(0, Math.min(0.1, input.dt));
  const absSpeed = Math.abs(input.speed);
  let dirt = Math.max(0, Math.min(1, input.currentDirt));
  let wetness = Math.max(0, Math.min(1, input.currentWetness));
  let justSplashed = false;

  if (input.inWater) {
    // Driving through water washes dirt rapidly down toward a light film and wets panels.
    const washRate = 0.28 + Math.min(0.35, absSpeed * 0.018);
    dirt = Math.max(0.04, dirt - washRate * dt);
    wetness = Math.min(1, wetness + 1.8 * dt);
    if (absSpeed > 4.0) justSplashed = true;
  } else {
    // Dry off gradually as vehicle drives in air/sun
    const dryRate = 0.045 + absSpeed * 0.004;
    wetness = Math.max(0, wetness - dryRate * dt);

    if (input.groundedRatio > 0.1 && absSpeed > 1.2) {
      const speedNorm = Math.min(1.6, absSpeed / 22);
      const slideBoost = 1.0 + Math.min(1.4, input.steerAbs * 2.2);
      // Natural buildup (~25–45 seconds of vigorous off-roading to reach heavy coat)
      const rate = 0.014 * input.buildupRate * speedNorm * slideBoost * input.groundedRatio;
      dirt = Math.min(1, dirt + rate * dt);
    }
  }

  return { dirt, wetness, justSplashed };
}

export interface VehicleLightInput {
  mode: HeadlightMode;
  timeOfDay: TimeOfDay;
  isNight: boolean;
  speed: number;
  backwardPressed: boolean;
  forwardPressed: boolean;
  steerAngle: number;
  elapsed: number;
}

export interface VehicleLightOutput {
  headlightsOn: boolean;
  highBeam: boolean;
  /** Emissive intensity multiplier for headlight lenses. */
  headlightIntensity: number;
  /** Forward ground beam intensity (0 when off). */
  beamOpacity: number;
  /** True when braking while moving forward or holding both pedals. */
  braking: boolean;
  /** True when reversing or queued in reverse. */
  reversing: boolean;
  /** Logical turn signal direction based on steering. */
  turnSignal: TurnSignalState;
  /** Blink pulse (0 or 1) synced at ~2 Hz. */
  blinkOn: boolean;
  /** Emissive intensity for left/right amber corner lamps. */
  leftSignalIntensity: number;
  rightSignalIntensity: number;
  /** Emissive intensity for rear brake/tail lamps. */
  taillightIntensity: number;
  /** Emissive intensity for white reverse lamps. */
  reverseIntensity: number;
}

/**
 * Pure lighting state solver driving headlights, volumetric beams, brake lights,
 * white reverse lamps, and blinking amber turn signals across all vehicles.
 */
export function computeVehicleLightState(input: VehicleLightInput): VehicleLightOutput {
  const headlightsOn =
    input.mode === 'on'
      ? true
      : input.mode === 'off'
        ? false
        : input.isNight || input.timeOfDay === 'sunset';

  const highBeam = headlightsOn && (input.isNight || input.mode === 'on');
  const headlightIntensity = headlightsOn ? (input.isNight ? 2.85 : input.timeOfDay === 'sunset' ? 2.0 : 1.75) : 0.16;
  const beamOpacity = headlightsOn ? (input.isNight ? 0.24 : input.timeOfDay === 'sunset' ? 0.11 : 0.05) : 0;

  const braking =
    (input.backwardPressed && input.speed > 0.8) ||
    (input.forwardPressed && input.backwardPressed) ||
    (input.forwardPressed && input.speed < -0.8);

  const reversing = !braking && (input.speed < -0.45 || (input.backwardPressed && input.speed <= 0.45));

  const turnSignal: TurnSignalState =
    input.steerAngle > 0.14 ? 'left' : input.steerAngle < -0.14 ? 'right' : 'off';

  const blinkOn = Math.floor(input.elapsed * 3.8) % 2 === 0;
  const amberBase = headlightsOn ? 0.52 : 0.16;
  const leftSignalIntensity = turnSignal === 'left' && blinkOn ? 2.5 : amberBase;
  const rightSignalIntensity = turnSignal === 'right' && blinkOn ? 2.5 : amberBase;

  const tailBase = headlightsOn ? (input.isNight ? 1.45 : 0.92) : 0.22;
  const taillightIntensity = braking ? 3.2 : tailBase;
  const reverseIntensity = reversing ? 2.45 : headlightsOn ? 0.22 : 0.08;

  return {
    headlightsOn,
    highBeam,
    headlightIntensity,
    beamOpacity,
    braking,
    reversing,
    turnSignal,
    blinkOn,
    leftSignalIntensity,
    rightSignalIntensity,
    taillightIntensity,
    reverseIntensity,
  };
}

/**
 * Cycles headlight mode cleanly: auto -> on -> off -> auto.
 */
export function cycleHeadlightMode(current: HeadlightMode): HeadlightMode {
  if (current === 'auto') return 'on';
  if (current === 'on') return 'off';
  return 'auto';
}

/**
 * Computes wiper arm oscillation angle (radians) given active remaining wiper timer.
 */
export function computeWiperSweepAngle(elapsed: number, wiperTimer: number): number {
  if (wiperTimer <= 0) return -0.12;
  const fade = Math.min(1, wiperTimer / 0.5);
  const wave = 0.5 - 0.5 * Math.cos(elapsed * 7.2);
  return -0.12 + wave * 1.18 * fade;
}
