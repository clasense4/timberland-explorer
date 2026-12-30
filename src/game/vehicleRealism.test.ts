import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_DIRT_PROFILES,
  computeVehicleLightState,
  computeWiperSweepAngle,
  cycleHeadlightMode,
  resolveBiomeDirt,
  stepDirtAccumulation,
} from './vehicleRealism';

test('resolveBiomeDirt matches each biome and blends grand frontier weights', () => {
  const canyon = resolveBiomeDirt('canyon');
  assert.equal(canyon.label, BIOME_DIRT_PROFILES.canyon.label);
  assert.ok(canyon.r > canyon.b, 'canyon dust should be red-warm');

  const ice = resolveBiomeDirt('ice');
  assert.equal(ice.label, 'Frost');
  assert.ok(ice.b > 0.85, 'ice frost should be bright cool white-blue');

  const grandMix = resolveBiomeDirt('grand', { forest: 0, canyon: 0.75, city: 0, ice: 0.25 });
  assert.equal(grandMix.label, 'Red Dust');
  assert.ok(grandMix.r > 0.55 && grandMix.r < 0.85, 'grand mix should interpolate red channel');
});

test('stepDirtAccumulation builds dirt while driving and washes rapidly in water', () => {
  let state = { dirt: 0, wetness: 0, justSplashed: false };
  for (let i = 0; i < 60; i++) {
    state = stepDirtAccumulation({
      dt: 0.05,
      speed: 22,
      steerAbs: 0.3,
      groundedRatio: 1,
      inWater: false,
      buildupRate: 1.2,
      currentDirt: state.dirt,
      currentWetness: state.wetness,
    });
  }
  assert.ok(state.dirt > 0.05, `expected dirt buildup > 0.05, got ${state.dirt}`);
  assert.ok(state.dirt <= 1);

  const dirtyBeforeWash = state.dirt;
  const washed = stepDirtAccumulation({
    dt: 0.05,
    speed: 12,
    steerAbs: 0,
    groundedRatio: 1,
    inWater: true,
    buildupRate: 1,
    currentDirt: dirtyBeforeWash,
    currentWetness: 0,
  });
  assert.ok(washed.dirt < dirtyBeforeWash, 'water should wash dirt down');
  assert.ok(washed.wetness > 0, 'water should wet panels');
  assert.equal(washed.justSplashed, true, 'moving in water should trigger wiper splash');
});

test('stepDirtAccumulation does not build dirt while stationary or airborne', () => {
  const stationary = stepDirtAccumulation({
    dt: 0.05,
    speed: 0,
    steerAbs: 0.5,
    groundedRatio: 1,
    inWater: false,
    buildupRate: 1.5,
    currentDirt: 0.2,
    currentWetness: 0,
  });
  assert.equal(stationary.dirt, 0.2);

  const airborne = stepDirtAccumulation({
    dt: 0.05,
    speed: 30,
    steerAbs: 0,
    groundedRatio: 0,
    inWater: false,
    buildupRate: 1.5,
    currentDirt: 0.2,
    currentWetness: 0,
  });
  assert.equal(airborne.dirt, 0.2);
});

test('computeVehicleLightState handles auto/on/off modes, braking, reverse, and turn signals', () => {
  const dayAuto = computeVehicleLightState({
    mode: 'auto',
    timeOfDay: 'morning',
    isNight: false,
    speed: 12,
    backwardPressed: false,
    forwardPressed: true,
    steerAngle: 0,
    elapsed: 0.1,
  });
  assert.equal(dayAuto.headlightsOn, false);
  assert.equal(dayAuto.braking, false);
  assert.equal(dayAuto.reversing, false);

  const nightAuto = computeVehicleLightState({
    mode: 'auto',
    timeOfDay: 'starlight',
    isNight: true,
    speed: 12,
    backwardPressed: true,
    forwardPressed: false,
    steerAngle: 0.28,
    elapsed: 0.05,
  });
  assert.equal(nightAuto.headlightsOn, true);
  assert.equal(nightAuto.highBeam, true);
  assert.equal(nightAuto.braking, true);
  assert.equal(nightAuto.reversing, false);
  assert.equal(nightAuto.turnSignal, 'left');
  assert.ok(nightAuto.taillightIntensity > 2.5, 'braking flares taillights brightly');
  assert.ok(nightAuto.leftSignalIntensity > nightAuto.rightSignalIntensity);

  const reversing = computeVehicleLightState({
    mode: 'off',
    timeOfDay: 'starlight',
    isNight: true,
    speed: -3,
    backwardPressed: true,
    forwardPressed: false,
    steerAngle: -0.25,
    elapsed: 0.05,
  });
  assert.equal(reversing.headlightsOn, false, 'manual off overrides night auto');
  assert.equal(reversing.reversing, true);
  assert.ok(reversing.reverseIntensity > 2.0, 'reverse lamps shine white when backing up');
  assert.equal(reversing.turnSignal, 'right');
});

test('cycleHeadlightMode loops auto -> on -> off -> auto', () => {
  assert.equal(cycleHeadlightMode('auto'), 'on');
  assert.equal(cycleHeadlightMode('on'), 'off');
  assert.equal(cycleHeadlightMode('off'), 'auto');
});

test('computeWiperSweepAngle parks cleanly at 0 and sweeps when active', () => {
  assert.equal(computeWiperSweepAngle(3.0, 0), -0.12);
  const swept = computeWiperSweepAngle(Math.PI / 7.2, 2.0);
  assert.ok(swept > 0.8, `expected swept wiper angle > 0.8, got ${swept}`);
});
