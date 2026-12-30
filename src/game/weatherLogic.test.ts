import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WEATHER_PROFILES,
  createInitialWeatherState,
  cycleWeatherMode,
  isWeatherMode,
  resolveBiomeWeather,
  stepWeatherState,
} from './weatherLogic';

test('resolveBiomeWeather matches each biome automatically in auto mode', () => {
  assert.equal(resolveBiomeWeather('timberland', 'auto'), 'rain');
  assert.equal(resolveBiomeWeather('village', 'auto'), 'clear');
  assert.equal(resolveBiomeWeather('canyon', 'auto'), 'dust');
  assert.equal(resolveBiomeWeather('city', 'auto'), 'rain');
  assert.equal(resolveBiomeWeather('ice', 'auto'), 'snow');
});

test('resolveBiomeWeather honors manual overrides regardless of biome', () => {
  assert.equal(resolveBiomeWeather('ice', 'dust'), 'dust');
  assert.equal(resolveBiomeWeather('canyon', 'snow'), 'snow');
  assert.equal(resolveBiomeWeather('timberland', 'clear'), 'clear');
  assert.equal(resolveBiomeWeather('village', 'rain'), 'rain');
});

test('resolveBiomeWeather picks dominant quadrant in Grand Frontier', () => {
  assert.equal(
    resolveBiomeWeather('grand', 'auto', { forest: 0.1, canyon: 0.7, city: 0.1, ice: 0.1 }),
    'dust'
  );
  assert.equal(
    resolveBiomeWeather('grand', 'auto', { forest: 0.1, canyon: 0.1, city: 0.1, ice: 0.7 }),
    'snow'
  );
  assert.equal(
    resolveBiomeWeather('grand', 'auto', { forest: 0.65, canyon: 0.2, city: 0.1, ice: 0.05 }),
    'rain'
  );
});

test('stepWeatherState raises wetness in rain and dries out in clear weather', () => {
  let state = createInitialWeatherState('clear');
  const initialWetness = state.wetness;
  for (let i = 0; i < 40; i++) {
    state = stepWeatherState(state, 'rain', 'morning', 0.1);
  }
  assert.ok(state.wetness > initialWetness + 0.6, `expected rain wetness rise, got ${state.wetness}`);
  assert.equal(state.wiperActive, true);
  assert.ok(state.fogDensityMul > 1.3);

  const peakWetness = state.wetness;
  for (let i = 0; i < 60; i++) {
    state = stepWeatherState(state, 'clear', 'morning', 0.1);
  }
  assert.ok(state.wetness < peakWetness - 0.35, `expected drying trend, got ${state.wetness}`);
  assert.equal(state.wiperActive, false);
});

test('stepWeatherState only triggers subtle lightning during rainy dusk or night', () => {
  let dayState = createInitialWeatherState('rain');
  dayState.lightningCooldown = 0.01;
  dayState = stepWeatherState(dayState, 'rain', 'morning', 0.05);
  assert.equal(dayState.lightningFlash, 0);

  let nightState = createInitialWeatherState('rain');
  nightState.lightningCooldown = 0.01;
  nightState = stepWeatherState(nightState, 'rain', 'starlight', 0.05);
  assert.ok(nightState.lightningFlash > 0.4);
  assert.ok(nightState.lightningCooldown >= 14);
});

test('cycleWeatherMode and isWeatherMode validate all options cleanly', () => {
  assert.equal(isWeatherMode('auto'), true);
  assert.equal(isWeatherMode('dust'), true);
  assert.equal(isWeatherMode('tornado'), false);
  assert.equal(cycleWeatherMode('auto'), 'clear');
  assert.equal(cycleWeatherMode('dust'), 'auto');
  assert.ok(WEATHER_PROFILES.dust.dirtBuildMul > WEATHER_PROFILES.clear.dirtBuildMul);
});
