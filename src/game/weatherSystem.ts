import * as THREE from 'three';
import type { TimeOfDay } from './types';
import type { WeatherState } from './weatherLogic';

export interface WeatherSystem {
  group: THREE.Group;
  update: (
    state: WeatherState,
    timeOfDay: TimeOfDay,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    velX: number,
    velZ: number,
    elapsed: number,
    dt: number
  ) => void;
  snapTo: (state: WeatherState, timeOfDay: TimeOfDay) => void;
  dispose: () => void;
}

function createSoftDotTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const size = 64;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.42, midRgba);
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight single-draw-call-per-weather GPU particle system wrapping smoothly
 * around the moving camera/vehicle. Costs zero extra render passes and zero per-frame allocations.
 */
export function createWeatherSystem(isSoftwareGl: boolean): WeatherSystem {
  const group = new THREE.Group();
  group.renderOrder = 4;

  const rainCount = isSoftwareGl ? 320 : 900;
  const snowCount = isSoftwareGl ? 260 : 700;
  const dustCount = isSoftwareGl ? 420 : 1150;
  const moteCount = isSoftwareGl ? 48 : 110;

  const boxW = 58;
  const boxH = 24;
  const dustBoxW = 46;
  const dustH = 7.5;

  const wrap = (val: number, center: number, span: number): number => {
    const min = center - span * 0.5;
    let d = (val - min) % span;
    if (d < 0) d += span;
    return min + d;
  };

  // --- 1. Rain Streaks (LineSegments, single draw call) ---
  const rainPositions = new Float32Array(rainCount * 2 * 3);
  const rainSeeds = new Float32Array(rainCount * 3); // x, y, z offsets
  for (let i = 0; i < rainCount; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * boxW;
    rainSeeds[i * 3 + 1] = Math.random() * boxH;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * boxW;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe4ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  group.add(rainLines);

  // --- 2. Snow Flakes (Points, single draw call) ---
  const snowTex = createSoftDotTexture('rgba(255,255,255,0.95)', 'rgba(225,242,255,0.58)');
  const snowPositions = new Float32Array(snowCount * 3);
  const snowPhase = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * boxW;
    snowPositions[i * 3 + 1] = Math.random() * boxH;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * boxW;
    snowPhase[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: snowTex,
    color: 0xffffff,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  snowPoints.visible = false;
  group.add(snowPoints);

  // --- 3. Fine Wind-Blown Canyon Sand Grains (Points, single draw call) ---
  const dustTex = createSoftDotTexture('rgba(246,204,148,1.0)', 'rgba(218,162,102,0.52)');
  const dustPositions = new Float32Array(dustCount * 3);
  const dustPhase = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * dustBoxW;
    dustPositions[i * 3 + 1] = 0.25 + Math.random() * dustH;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * dustBoxW;
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTex,
    color: 0xebb980,
    size: 0.14,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  dustPoints.visible = false;
  group.add(dustPoints);

  // --- 4. Clear-weather Living Motes (sunlit pollen / evening fireflies) ---
  const moteTex = createSoftDotTexture('rgba(255,244,185,0.92)', 'rgba(255,214,120,0.42)');
  const motePositions = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 44;
    motePositions[i * 3 + 1] = 0.8 + Math.random() * 8.5;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: 0xffe8a3,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  motePoints.visible = false;
  group.add(motePoints);

  let rainOpacity = 0;
  let snowOpacity = 0;
  let dustOpacity = 0;
  let moteOpacity = 0;

  return {
    group,
    update: (state, timeOfDay, anchorX, anchorY, anchorZ, velX, velZ, elapsed, dt) => {
      const safeDt = Math.max(0, Math.min(dt, 0.1));
      const fade = Math.min(1, safeDt * 3.0);

      const targetRain = state.active === 'rain' ? (timeOfDay === 'starlight' ? 0.5 : 0.62) : 0;
      const targetSnow = state.active === 'snow' ? 0.88 : 0;
      const targetDust = state.active === 'dust' ? (timeOfDay === 'starlight' ? 0.46 : 0.72) : 0;
      const targetMote =
        state.active === 'clear' ? (timeOfDay === 'starlight' ? 0.78 : 0.36) : 0;

      rainOpacity += (targetRain - rainOpacity) * fade;
      snowOpacity += (targetSnow - snowOpacity) * fade;
      dustOpacity += (targetDust - dustOpacity) * fade;
      moteOpacity += (targetMote - moteOpacity) * fade;

      // 1. Update Rain Streaks
      rainLines.visible = rainOpacity > 0.01;
      if (rainLines.visible) {
        rainMat.opacity = rainOpacity;
        const windX = 2.8 * state.windStrength;
        const windZ = 1.4 * state.windStrength;
        const slantX = (windX - velX * 0.18) * 0.055;
        const slantZ = (windZ - velZ * 0.18) * 0.055;
        const streakLen = 1.65;
        const fall = 27.5;
        const minY = anchorY - 2.0;
        const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;

        for (let i = 0; i < rainCount; i++) {
          const idx3 = i * 3;
          let x = rainSeeds[idx3] + windX * safeDt;
          let y = rainSeeds[idx3 + 1] - fall * safeDt;
          let z = rainSeeds[idx3 + 2] + windZ * safeDt;

          x = wrap(x, anchorX, boxW);
          z = wrap(z, anchorZ, boxW);
          if (y < minY) y = minY + boxH - ((minY - y) % boxH);
          else if (y > minY + boxH) y = minY + ((y - minY) % boxH);

          rainSeeds[idx3] = x;
          rainSeeds[idx3 + 1] = y;
          rainSeeds[idx3 + 2] = z;

          const p = i * 6;
          rainPositions[p] = x;
          rainPositions[p + 1] = y;
          rainPositions[p + 2] = z;
          rainPositions[p + 3] = x + slantX;
          rainPositions[p + 4] = y - streakLen;
          rainPositions[p + 5] = z + slantZ;
        }
        attr.needsUpdate = true;
      }

      // 2. Update Snow Flakes
      snowPoints.visible = snowOpacity > 0.01;
      if (snowPoints.visible) {
        snowMat.opacity = snowOpacity;
        const windX = 1.6 * state.windStrength;
        const windZ = 0.9 * state.windStrength;
        const minY = anchorY - 1.5;
        const attr = snowGeo.getAttribute('position') as THREE.BufferAttribute;

        for (let i = 0; i < snowCount; i++) {
          const idx3 = i * 3;
          const ph = snowPhase[i];
          const swayX = Math.sin(elapsed * 1.15 + ph) * 1.3;
          const swayZ = Math.cos(elapsed * 0.92 + ph * 1.3) * 1.1;

          let x = snowPositions[idx3] + (windX + swayX) * safeDt;
          let y = snowPositions[idx3 + 1] - (3.1 + (ph % 1.4)) * safeDt;
          let z = snowPositions[idx3 + 2] + (windZ + swayZ) * safeDt;

          x = wrap(x, anchorX, boxW);
          z = wrap(z, anchorZ, boxW);
          if (y < minY) y = minY + boxH - ((minY - y) % boxH);
          else if (y > minY + boxH) y = minY + ((y - minY) % boxH);

          snowPositions[idx3] = x;
          snowPositions[idx3 + 1] = y;
          snowPositions[idx3 + 2] = z;
        }
        attr.needsUpdate = true;
      }

      // 3. Update Fine Wind-Blown Canyon Sand Grains
      dustPoints.visible = dustOpacity > 0.01;
      if (dustPoints.visible) {
        dustMat.opacity = dustOpacity;
        dustMat.color.setHex(timeOfDay === 'starlight' ? 0xa67c5c : 0xebb980);
        const blowX = 11.5 * state.windStrength;
        const blowZ = 4.2 * state.windStrength;
        const minY = anchorY - 0.3;
        const attr = dustGeo.getAttribute('position') as THREE.BufferAttribute;

        for (let i = 0; i < dustCount; i++) {
          const idx3 = i * 3;
          const ph = dustPhase[i];
          let x = dustPositions[idx3] + (blowX + Math.sin(elapsed * 1.4 + ph) * 1.6) * safeDt;
          let y = dustPositions[idx3 + 1] + Math.sin(elapsed * 2.1 + ph) * 0.45 * safeDt;
          let z = dustPositions[idx3 + 2] + blowZ * safeDt;

          x = wrap(x, anchorX, dustBoxW);
          z = wrap(z, anchorZ, dustBoxW);
          if (y < minY) y = minY + dustH;
          else if (y > minY + dustH) y = minY + 0.25;

          dustPositions[idx3] = x;
          dustPositions[idx3 + 1] = y;
          dustPositions[idx3 + 2] = z;
        }
        attr.needsUpdate = true;
      }

      // 4. Update Clear-weather Living Motes (pollen / starlight fireflies)
      motePoints.visible = moteOpacity > 0.01;
      if (motePoints.visible) {
        moteMat.opacity = moteOpacity;
        moteMat.size = timeOfDay === 'starlight' ? 0.44 : 0.28;
        moteMat.color.setHex(timeOfDay === 'starlight' ? 0xffdd78 : 0xfef3c7);
        const span = 44;
        const minY = anchorY + 0.2;
        const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;

        for (let i = 0; i < moteCount; i++) {
          const idx3 = i * 3;
          const ph = motePhase[i];
          let x = motePositions[idx3] + Math.sin(elapsed * 0.7 + ph) * 0.85 * safeDt;
          let y = motePositions[idx3 + 1] + Math.cos(elapsed * 0.55 + ph * 1.4) * 0.55 * safeDt;
          let z = motePositions[idx3 + 2] + Math.cos(elapsed * 0.62 + ph) * 0.85 * safeDt;

          x = wrap(x, anchorX, span);
          z = wrap(z, anchorZ, span);
          if (y < minY) y = minY + 7.5;
          else if (y > minY + 8.5) y = minY + 0.6;

          motePositions[idx3] = x;
          motePositions[idx3 + 1] = y;
          motePositions[idx3 + 2] = z;
        }
        attr.needsUpdate = true;
      }
    },
    snapTo: (state, timeOfDay) => {
      rainOpacity = state.active === 'rain' ? (timeOfDay === 'starlight' ? 0.5 : 0.62) : 0;
      snowOpacity = state.active === 'snow' ? 0.88 : 0;
      dustOpacity = state.active === 'dust' ? (timeOfDay === 'starlight' ? 0.46 : 0.72) : 0;
      moteOpacity = state.active === 'clear' ? (timeOfDay === 'starlight' ? 0.78 : 0.36) : 0;
      rainMat.opacity = rainOpacity;
      rainLines.visible = rainOpacity > 0.01;
      snowMat.opacity = snowOpacity;
      snowPoints.visible = snowOpacity > 0.01;
      dustMat.opacity = dustOpacity;
      dustPoints.visible = dustOpacity > 0.01;
      moteMat.opacity = moteOpacity;
      motePoints.visible = moteOpacity > 0.01;
    },
    dispose: () => {
      rainGeo.dispose();
      rainMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      snowTex.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      dustTex.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      moteTex.dispose();
    },
  };
}
