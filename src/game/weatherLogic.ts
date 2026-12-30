import type { MapId, TimeOfDay } from './types';

export type WeatherMode = 'auto' | 'clear' | 'rain' | 'snow' | 'dust';
export type ActiveWeather = 'clear' | 'rain' | 'snow' | 'dust';

export interface WeatherOption {
  id: WeatherMode;
  label: string;
}

export const WEATHER_OPTIONS: WeatherOption[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'snow', label: 'Snow' },
  { id: 'dust', label: 'Dust' },
];

export interface WeatherProfile {
  id: ActiveWeather;
  label: string;
  fogDensityMul: number;
  fogTintHex: number;
  fogTintMix: number;
  sunMul: number;
  ambientMul: number;
  targetWetness: number;
  dirtBuildMul: number;
  windStrength: number;
  fallSpeed: number;
  runsWipers: boolean;
}

export const WEATHER_PROFILES: Record<ActiveWeather, WeatherProfile> = {
  clear: {
    id: 'clear',
    label: 'Clear',
    fogDensityMul: 1.0,
    fogTintHex: 0xffffff,
    fogTintMix: 0,
    sunMul: 1.0,
    ambientMul: 1.0,
    targetWetness: 0,
    dirtBuildMul: 1.0,
    windStrength: 0.25,
    fallSpeed: 0.45,
    runsWipers: false,
  },
  rain: {
    id: 'rain',
    label: 'Rain',
    fogDensityMul: 1.55,
    fogTintHex: 0x6b7f96,
    fogTintMix: 0.34,
    sunMul: 0.62,
    ambientMul: 0.88,
    targetWetness: 0.92,
    dirtBuildMul: 1.35,
    windStrength: 0.72,
    fallSpeed: 24.0,
    runsWipers: true,
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    fogDensityMul: 1.48,
    fogTintHex: 0xdbeafe,
    fogTintMix: 0.36,
    sunMul: 0.78,
    ambientMul: 1.08,
    targetWetness: 0.35,
    dirtBuildMul: 0.95,
    windStrength: 0.6,
    fallSpeed: 3.4,
    runsWipers: true,
  },
  dust: {
    id: 'dust',
    label: 'Dust',
    fogDensityMul: 1.82,
    fogTintHex: 0xcf8b52,
    fogTintMix: 0.42,
    sunMul: 0.84,
    ambientMul: 0.96,
    targetWetness: 0,
    dirtBuildMul: 1.65,
    windStrength: 1.35,
    fallSpeed: 2.2,
    runsWipers: false,
  },
};

export interface BiomeWeights {
  forest: number;
  canyon: number;
  city: number;
  ice: number;
}

export interface WeatherState {
  active: ActiveWeather;
  intensity: number; // 0..1 visual precipitation strength
  wetness: number; // 0..1 surface rain wetness
  fogDensityMul: number;
  sunMul: number;
  ambientMul: number;
  windStrength: number;
  wiperActive: boolean;
  lightningCooldown: number;
  lightningFlash: number; // 0..1 brief soft pulse
}

export function createInitialWeatherState(active: ActiveWeather): WeatherState {
  const p = WEATHER_PROFILES[active];
  return {
    active,
    intensity: active === 'clear' ? 0.35 : 0.85,
    wetness: active === 'rain' ? 0.65 : p.targetWetness * 0.5,
    fogDensityMul: p.fogDensityMul,
    sunMul: p.sunMul,
    ambientMul: p.ambientMul,
    windStrength: p.windStrength,
    wiperActive: p.runsWipers,
    lightningCooldown: 14,
    lightningFlash: 0,
  };
}

/**
 * Resolves the active weather condition for a map and user override mode.
 * In `auto` mode, each biome naturally adopts its signature atmosphere.
 */
export function resolveBiomeWeather(
  mapId: MapId,
  mode: WeatherMode,
  grandWeights?: BiomeWeights
): ActiveWeather {
  if (mode !== 'auto') return mode;
  if (mapId === 'timberland') return 'rain';
  if (mapId === 'village') return 'clear';
  if (mapId === 'canyon') return 'dust';
  if (mapId === 'city') return 'rain';
  if (mapId === 'ice') return 'snow';

  // Grand Frontier: match the dominant quadrant biome
  if (grandWeights) {
    let best: ActiveWeather = 'rain';
    let bestW = grandWeights.forest;
    if (grandWeights.canyon > bestW) {
      best = 'dust';
      bestW = grandWeights.canyon;
    }
    if (grandWeights.city > bestW) {
      best = 'rain';
      bestW = grandWeights.city;
    }
    if (grandWeights.ice > bestW) {
      best = 'snow';
    }
    return best;
  }
  return 'clear';
}

export function isWeatherMode(value: string | null | undefined): value is WeatherMode {
  return (
    value === 'auto' ||
    value === 'clear' ||
    value === 'rain' ||
    value === 'snow' ||
    value === 'dust'
  );
}

/**
 * Pure per-tick weather transition step. Smoothly interpolates atmosphere multipliers,
 * surface wetness, and optional rare distant lightning during rainy dusk/night.
 */
export function stepWeatherState(
  prev: WeatherState,
  target: ActiveWeather,
  timeOfDay: TimeOfDay,
  dt: number
): WeatherState {
  const safeDt = Math.max(0, Math.min(dt, 0.25));
  const profile = WEATHER_PROFILES[target];
  const transitionRate = Math.min(1, safeDt * 1.45);
  const dryRate = Math.min(1, safeDt * (target === 'rain' ? 0.55 : 0.14));

  const targetIntensity = target === 'clear' ? 0.28 : 1.0;
  const intensity = prev.intensity + (targetIntensity - prev.intensity) * transitionRate;
  const wetness = prev.wetness + (profile.targetWetness - prev.wetness) * dryRate;
  const fogDensityMul =
    prev.fogDensityMul + (profile.fogDensityMul - prev.fogDensityMul) * transitionRate;
  const sunMul = prev.sunMul + (profile.sunMul - prev.sunMul) * transitionRate;
  const ambientMul = prev.ambientMul + (profile.ambientMul - prev.ambientMul) * transitionRate;
  const windStrength =
    prev.windStrength + (profile.windStrength - prev.windStrength) * transitionRate;

  // Gentle distant lightning only during rain at sunset/starlight (never bright strobing in daylight)
  let lightningCooldown = prev.lightningCooldown;
  let lightningFlash = Math.max(0, prev.lightningFlash - safeDt * 3.2);
  const stormAllowed =
    target === 'rain' && (timeOfDay === 'starlight' || timeOfDay === 'sunset');
  if (stormAllowed) {
    lightningCooldown -= safeDt;
    if (lightningCooldown <= 0) {
      lightningFlash = timeOfDay === 'starlight' ? 0.65 : 0.35;
      // Deterministic pleasant cadence between 14s and 22s
      lightningCooldown = 14 + ((prev.wetness * 13.7 + prev.windStrength * 9.3) % 8);
    }
  } else {
    lightningCooldown = Math.max(lightningCooldown, 10);
  }

  return {
    active: target,
    intensity: Math.max(0, Math.min(1, intensity)),
    wetness: Math.max(0, Math.min(1, wetness)),
    fogDensityMul,
    sunMul,
    ambientMul,
    windStrength,
    wiperActive: profile.runsWipers,
    lightningCooldown,
    lightningFlash,
  };
}

/**
 * Cycles the player's weather mode preference in predictable UI order.
 */
export function cycleWeatherMode(current: WeatherMode): WeatherMode {
  const order: WeatherMode[] = ['auto', 'clear', 'rain', 'snow', 'dust'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
