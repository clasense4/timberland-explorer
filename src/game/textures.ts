import * as THREE from 'three';

import scannedWoodUrl from '../assets/images/scanned_wood_planks_1798408329911.jpg';
import scannedBarkUrl from '../assets/images/scanned_bark_1798408330326.jpg';
import scannedRockUrl from '../assets/images/scanned_rock_1798408331838.jpg';
import foliageLeafUrl from '../assets/images/foliage_leaf_cluster_1798408331431.jpg';
import foliagePineUrl from '../assets/images/foliage_pine_branch_1798408331210.jpg';

export interface ProceduralTextureSet {
  terrainDetailMap: THREE.CanvasTexture;
  terrainNormalMap: THREE.CanvasTexture;
  terrainRoughnessMap: THREE.CanvasTexture;
  terrainAOMap: THREE.CanvasTexture;
  carPaintNoiseMap: THREE.CanvasTexture;
  carPaintNormalMap: THREE.CanvasTexture;
  carPaintRoughnessMap: THREE.CanvasTexture;
  carPaintAOMap: THREE.CanvasTexture;
  chassisNoiseMap: THREE.CanvasTexture;
  chassisNormalMap: THREE.CanvasTexture;
  chassisRoughnessMap: THREE.CanvasTexture;
  chassisAOMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  tireTreadNormalMap: THREE.CanvasTexture;
  tireTreadRoughnessMap: THREE.CanvasTexture;
  tireTreadAOMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodNormalMap: THREE.CanvasTexture;
  woodRoughnessMap: THREE.CanvasTexture;
  woodAOMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormalMap: THREE.CanvasTexture;
  barkRoughnessMap: THREE.CanvasTexture;
  barkAOMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockNormalMap: THREE.CanvasTexture;
  rockRoughnessMap: THREE.CanvasTexture;
  rockAOMap: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  pineBranchMap: THREE.CanvasTexture;
  pineFrostBranchMap: THREE.CanvasTexture;
  pineBranchTintMap: THREE.CanvasTexture;
  waterRippleMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  waterRoughnessMap: THREE.CanvasTexture;
  waterAOMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleMap: THREE.CanvasTexture;
  cityWindowMap: THREE.CanvasTexture;
  cityWindowNormalMap: THREE.CanvasTexture;
  cityWindowRoughnessMap: THREE.CanvasTexture;
  cityWindowAOMap: THREE.CanvasTexture;
  cityWindowEmissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSolidCanvas(size: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/**
 * Generates tileable tangent-space Sobel Normal, Roughness, and Cavity Ambient Occlusion
 * maps directly from any heightfield luminance canvas. Reusable across scanned photos and
 * procedural textures (roads, sidewalks, cobblestones, city windows, tire treads).
 */
export function buildPBRMapsFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  aoMin = 0.42,
  aoMax = 1.0
): { normalCanvas: HTMLCanvasElement; roughCanvas: HTMLCanvasElement; aoCanvas: HTMLCanvasElement } {
  const sCtx = sourceCanvas.getContext('2d')!;
  const srcData = sCtx.getImageData(0, 0, size, size).data;

  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    lum[i] = (0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2]) / 255;
  }

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const nData = nImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);
  const rData = rImg.data;

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aCtx = aoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);
  const aData = aImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return lum[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;
      const dZ = 1.0;
      const invLen = 1.0 / Math.hypot(dX, dY, dZ);

      const idx = (y * size + x) * 4;
      nData[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      nData[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      nData[idx + 2] = Math.round(((dZ * invLen) * 0.5 + 0.5) * 255);
      nData[idx + 3] = 255;

      const h = lum[y * size + x];
      // Roughness: deep crevices matte (roughMax), raised ridges pick up soft sheen (roughMin)
      const roughVal = Math.max(0, Math.min(1, roughMax - (roughMax - roughMin) * h));
      const rv = Math.round(roughVal * 255);
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;

      // Ambient Occlusion: blend height cavity against neighborhood mean (2px & 5px radius)
      const nearMean = (tl + t + tr + l + r + bl + b + br) * 0.125;
      const wideMean =
        (sample(x - 3, y) + sample(x + 3, y) + sample(x, y - 3) + sample(x, y + 3)) * 0.25;
      const cavity = Math.max(0, (nearMean * 0.6 + wideMean * 0.4) - h);
      const aoNorm = Math.max(0, Math.min(1, h * 0.55 + 0.45 - cavity * 1.35));
      const av = Math.round((aoMin + (aoMax - aoMin) * aoNorm) * 255);
      aData[idx] = av;
      aData[idx + 1] = av;
      aData[idx + 2] = av;
      aData[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);
  return { normalCanvas, roughCanvas, aoCanvas };
}

function buildNormalAndRoughnessFromImage(
  img: HTMLImageElement,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  aoMin = 0.4,
  aoMax = 1.0
): {
  albedoCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughCanvas: HTMLCanvasElement;
  aoCanvas: HTMLCanvasElement;
} {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.drawImage(img, 0, 0, size, size);
  const { normalCanvas, roughCanvas, aoCanvas } = buildPBRMapsFromCanvas(
    albedoCanvas,
    size,
    normalStrength,
    roughMin,
    roughMax,
    aoMin,
    aoMax
  );
  return { albedoCanvas, normalCanvas, roughCanvas, aoCanvas };
}

/**
 * Dilates foreground RGB colors into adjacent transparent pixels so WebGL mipmaps
 * never introduce white halo fringes around alpha-cutout leaves or pine needles.
 */
function dilateTransparentRGB(imageData: ImageData, size: number, passes = 4): void {
  const data = imageData.data;
  const total = size * size;
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    mask[i] = data[i * 4 + 3] > 20 ? 1 : 0;
  }

  const rgbBuf = new Uint8ClampedArray(data);
  const nextMask = new Uint8Array(mask);

  for (let pass = 0; pass < passes; pass++) {
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        if (mask[i] === 1) continue;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let count = 0;
        const ns = [i - 1, i + 1, i - size, i + size, i - size - 1, i - size + 1, i + size - 1, i + size + 1];
        for (let k = 0; k < ns.length; k++) {
          const ni = ns[k];
          if (mask[ni] === 1) {
            const np = ni * 4;
            sr += data[np];
            sg += data[np + 1];
            sb += data[np + 2];
            count++;
          }
        }
        if (count > 0) {
          const p = i * 4;
          rgbBuf[p] = Math.round(sr / count);
          rgbBuf[p + 1] = Math.round(sg / count);
          rgbBuf[p + 2] = Math.round(sb / count);
          nextMask[i] = 1;
        }
      }
    }
    data.set(rgbBuf);
    mask.set(nextMask);
  }
}

/**
 * Chroma-keys a pure white background botanical image into a clean RGBA canvas.
 */
function keyOutWhiteBackground(
  img: HTMLImageElement,
  size: number,
  whiteHigh: number,
  whiteLow: number,
  maxSat: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);
  const imageData = ctx.getImageData(0, 0, size, size);
  const data = imageData.data;

  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);

    if (sat < maxSat && lum > whiteLow) {
      const t = Math.max(0, Math.min(1, (whiteHigh - lum) / (whiteHigh - whiteLow)));
      const satBoost = Math.max(0, (sat - 12) / Math.max(1, maxSat - 12));
      data[p + 3] = Math.round(Math.min(1, t + satBoost * 0.7) * 255);
    } else {
      data[p + 3] = 255;
    }
  }

  dilateTransparentRGB(imageData, size, 2);
  ctx.putImageData(imageData, 0, 0);
  return c;
}

/**
 * Builds a **dense, natural, organic leaf cluster** by layering rotated & slightly scaled
 * stamps of the keyed leaf image onto a single canvas — eliminating the hollow circular
 * wreath look and creating rich interior ambient occlusion depth!
 */
function buildCompositeLeafClusterCanvas(img: HTMLImageElement, size = 512): HTMLCanvasElement {
  const keyed = keyOutWhiteBackground(img, size, 246, 224, 34);
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Back shaded layer fills hollow center & creates natural botanical depth
  const backStamps = [
    { x: 0, y: 0, s: 0.62, rot: 0.4, tint: 0.62 },
    { x: -0.14, y: -0.12, s: 0.64, rot: 1.5, tint: 0.68 },
    { x: 0.15, y: -0.09, s: 0.62, rot: 2.7, tint: 0.68 },
    { x: -0.11, y: 0.14, s: 0.64, rot: 3.9, tint: 0.64 },
    { x: 0.12, y: 0.13, s: 0.62, rot: 5.1, tint: 0.66 },
  ];

  // Offscreen tinted helper for shaded interior foliage
  const tinted = document.createElement('canvas');
  tinted.width = size;
  tinted.height = size;
  const tCtx = tinted.getContext('2d')!;
  tCtx.drawImage(keyed, 0, 0);
  tCtx.globalCompositeOperation = 'source-atop';
  tCtx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  tCtx.fillRect(0, 0, size, size);
  tCtx.globalCompositeOperation = 'source-over';

  for (const st of backStamps) {
    ctx.save();
    ctx.translate(cx + st.x * size, cy + st.y * size);
    ctx.rotate(st.rot);
    const drawS = size * st.s;
    ctx.drawImage(tinted, -drawS * 0.5, -drawS * 0.5, drawS, drawS);
    ctx.restore();
  }

  // Mid layer builds lush natural organic outline (breaks symmetry!)
  const midStamps = [
    { x: -0.1, y: -0.02, s: 0.72, rot: 0.85 },
    { x: 0.08, y: 0.04, s: 0.7, rot: 2.15 },
    { x: 0.02, y: -0.09, s: 0.68, rot: 4.35 },
  ];
  for (const st of midStamps) {
    ctx.save();
    ctx.translate(cx + st.x * size, cy + st.y * size);
    ctx.rotate(st.rot);
    const drawS = size * st.s;
    ctx.drawImage(keyed, -drawS * 0.5, -drawS * 0.5, drawS, drawS);
    ctx.restore();
  }

  // Crisp sunlit front leaf crown layer
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.18);
  const frontS = size * 0.6;
  ctx.drawImage(keyed, -frontS * 0.5, -frontS * 0.5, frontS, frontS);
  ctx.restore();

  // Gently brighten slightly toward neutral white so instanceColor tints vividly
  const outImg = ctx.getImageData(0, 0, size, size);
  const d = outImg.data;
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    if (d[p + 3] > 20) {
      d[p] = Math.min(255, Math.round(d[p] * 1.14));
      d[p + 1] = Math.min(255, Math.round(d[p + 1] * 1.14));
      d[p + 2] = Math.min(255, Math.round(d[p + 2] * 1.12));
    }
  }
  dilateTransparentRGB(outImg, size, 4);
  ctx.putImageData(outImg, 0, 0);
  return out;
}

/**
 * Builds dense, lush evergreen pine bough canvases (natural green + snow-frosted + tintable)
 * by layering slightly offset overlapping branch sprays so fine needles don't vanish into
 * spiky silhouettes under WebGL alphaTest + mipmapping.
 */
function buildCompositePineBoughs(
  img: HTMLImageElement,
  size = 512
): { naturalCanvas: HTMLCanvasElement; frostCanvas: HTMLCanvasElement; tintCanvas: HTMLCanvasElement } {
  const keyed = keyOutWhiteBackground(img, size, 244, 212, 52);

  // Compose a richer fuller evergreen bough spray from the keyed scanned pine branch
  const naturalCanvas = document.createElement('canvas');
  naturalCanvas.width = size;
  naturalCanvas.height = size;
  const ctx = naturalCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const stamps = [
    // Deep lush rear fan fill (prevents hollow spiky gaps)
    { dx: -0.05, dy: 0.02, rot: -0.16, sx: 1.02, sy: 0.96, alpha: 0.96 },
    { dx: 0.05, dy: 0.02, rot: 0.16, sx: 1.02, sy: 0.96, alpha: 0.96 },
    { dx: 0.0, dy: 0.08, rot: 0.0, sx: 0.88, sy: 0.82, alpha: 0.95 },
    // Slight cross sprays near stem base so bough attaches richly to the wooden log
    { dx: -0.03, dy: 0.12, rot: -0.34, sx: 0.72, sy: 0.68, alpha: 0.92 },
    { dx: 0.03, dy: 0.12, rot: 0.34, sx: 0.72, sy: 0.68, alpha: 0.92 },
    // Crisp primary foreground branch right on top
    { dx: 0.0, dy: 0.0, rot: 0.0, sx: 0.98, sy: 0.98, alpha: 1.0 },
  ];

  // Pivot around the woody stem bottom-center (0.5, 0.96)
  for (const st of stamps) {
    ctx.save();
    ctx.globalAlpha = st.alpha;
    ctx.translate(size * (0.5 + st.dx), size * (0.96 + st.dy));
    ctx.rotate(st.rot);
    ctx.scale(st.sx, st.sy);
    ctx.drawImage(keyed, -size * 0.5, -size * 0.96, size, size);
    ctx.restore();
  }
  ctx.globalAlpha = 1.0;

  // Lift needle brightness slightly while keeping rich dark twigs so daylight reads fresh
  const natImg = ctx.getImageData(0, 0, size, size);
  const nd = natImg.data;
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    if (nd[p + 3] > 20) {
      nd[p] = Math.min(255, Math.round(nd[p] * 1.12));
      nd[p + 1] = Math.min(255, Math.round(nd[p + 1] * 1.18));
      nd[p + 2] = Math.min(255, Math.round(nd[p + 2] * 1.08));
    }
  }
  dilateTransparentRGB(natImg, size, 4);
  ctx.putImageData(natImg, 0, 0);

  // Build snow-frosted evergreen bough canvas directly from naturalCanvas
  const frostCanvas = document.createElement('canvas');
  frostCanvas.width = size;
  frostCanvas.height = size;
  const fCtx = frostCanvas.getContext('2d')!;
  const fImg = fCtx.createImageData(size, size);
  const fd = fImg.data;

  for (let y = 0; y < size; y++) {
    // Tips (top of image, y near 0) accumulate crisp bright snow; stem stays dark woody spruce
    const tipFactor = Math.max(0, Math.min(1, 1 - y / (size * 0.88)));
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const p = i * 4;
      const a = nd[p + 3];
      fd[p + 3] = a;
      if (a > 16) {
        const lum = (0.299 * nd[p] + 0.587 * nd[p + 1] + 0.114 * nd[p + 2]) / 255;
        // Frost settles on upper sunlit needles
        const snowNoise = Math.sin(x * 0.11 + y * 0.07) * 0.12 + Math.cos(x * 0.05 - y * 0.13) * 0.08;
        const snow = Math.max(0, Math.min(0.92, (tipFactor * 0.72 + lum * 0.42 - 0.18 + snowNoise) * 1.18));
        // Base cools slightly toward blue-spruce green, blended with crisp icy snow white
        const baseR = nd[p] * 0.72;
        const baseG = nd[p + 1] * 0.88;
        const baseB = Math.min(255, nd[p + 2] * 1.15 + 16);
        fd[p] = Math.round(baseR + (236 - baseR) * snow);
        fd[p + 1] = Math.round(baseG + (246 - baseG) * snow);
        fd[p + 2] = Math.round(baseB + (255 - baseB) * snow);
      } else {
        fd[p] = nd[p];
        fd[p + 1] = nd[p + 1];
        fd[p + 2] = nd[p + 2];
      }
    }
  }
  dilateTransparentRGB(fImg, size, 3);
  fCtx.putImageData(fImg, 0, 0);

  // Build neutral bright tintable copy (used for palm fronds & flexible tinting)
  const tintCanvas = document.createElement('canvas');
  tintCanvas.width = size;
  tintCanvas.height = size;
  const tCtx = tintCanvas.getContext('2d')!;
  const tImg = tCtx.createImageData(size, size);
  const td = tImg.data;
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    td[p + 3] = nd[p + 3];
    if (nd[p + 3] > 16) {
      const lum = (0.299 * nd[p] + 0.587 * nd[p + 1] + 0.114 * nd[p + 2]) / 255;
      const v = Math.min(255, Math.max(95, Math.round(Math.pow(lum, 0.65) * 255)));
      td[p] = v;
      td[p + 1] = v;
      td[p + 2] = v;
    } else {
      td[p] = nd[p];
      td[p + 1] = nd[p + 1];
      td[p + 2] = nd[p + 2];
    }
  }
  dilateTransparentRGB(tImg, size, 3);
  tCtx.putImageData(tImg, 0, 0);

  return { naturalCanvas, frostCanvas, tintCanvas };
}

/**
 * Generates an instant clean procedural leaf cluster silhouette so frame 0 renders lush trees.
 */
function makeFallbackLeafCluster(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2 + (i % 3) * 0.3;
    const rad = size * (0.04 + (i % 5) * 0.085);
    const lx = cx + Math.cos(ang) * rad;
    const ly = cy + Math.sin(ang) * rad;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    const shade = 165 + (i % 4) * 24;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.14, size * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

/**
 * Generates an instant lush procedural pine bough spray so frame 0 renders full evergreens.
 */
function makeFallbackPineBranch(size = 256, mode: 'natural' | 'frost' | 'tint' = 'natural'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = mode === 'tint' ? '#b0b4b0' : '#563e2a';
  ctx.fillRect(size * 0.47, size * 0.08, size * 0.06, size * 0.9);
  for (let i = 0; i < 36; i++) {
    const t = i / 35;
    const y = size * (0.94 - t * 0.84);
    const spread = Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.88) * size * 0.44 + size * 0.04;
    if (mode === 'frost') {
      ctx.strokeStyle = t > 0.45 ? '#e4f2fb' : '#52808e';
    } else if (mode === 'tint') {
      ctx.strokeStyle = i % 2 === 0 ? '#e6eae6' : '#c8ccc8';
    } else {
      ctx.strokeStyle = i % 2 === 0 ? '#408238' : '#2e6628';
    }
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.5 - spread, y - size * 0.09);
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.5 + spread, y - size * 0.09);
    ctx.stroke();
  }
  return c;
}

function loadImage(url: string, onLoad: (img: HTMLImageElement) => void): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => onLoad(img);
  img.src = url;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  let disposed = false;

  // Deterministic tileable integer hash for seamless periodic value noise
  const hash2 = (x: number, y: number, period: number, seed: number): number => {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    let h = Math.imul(px, 374761393) ^ Math.imul(py, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };

  const smoothstep01 = (t: number): number => t * t * (3 - 2 * t);

  const samplePeriodicNoise = (u: number, v: number, period: number, seed: number): number => {
    const gx = u * period;
    const gy = v * period;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = smoothstep01(gx - ix);
    const fy = smoothstep01(gy - iy);

    const v00 = hash2(ix, iy, period, seed);
    const v10 = hash2(ix + 1, iy, period, seed);
    const v01 = hash2(ix, iy + 1, period, seed);
    const v11 = hash2(ix + 1, iy + 1, period, seed);

    const top = v00 + (v10 - v00) * fx;
    const bot = v01 + (v11 - v01) * fx;
    return top + (bot - top) * fy;
  };

  const buildHeightfieldNormalCanvas = (
    heights: Float32Array,
    size: number,
    strength: number
  ): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const at = (x: number, y: number) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))) * strength;
        const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))) * strength;
        const inv = 1 / Math.hypot(dx, dy, 1);
        const i = (y * size + x) * 4;
        d[i] = Math.round(((-dx * inv) * 0.5 + 0.5) * 255);
        d[i + 1] = Math.round(((-dy * inv) * 0.5 + 0.5) * 255);
        d[i + 2] = Math.round(((1 * inv) * 0.5 + 0.5) * 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  };

  // 1. Multi-octave seamless procedural fBM noise for terrain ground (albedo + normal + roughness)
  const gSize = 256;
  const gHeights = new Float32Array(gSize * gSize);
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = gSize;
  terrainCanvas.height = gSize;
  const tCtx = terrainCanvas.getContext('2d')!;
  const tImg = tCtx.createImageData(gSize, gSize);
  const tData = tImg.data;

  const terrainRoughCanvas = document.createElement('canvas');
  terrainRoughCanvas.width = gSize;
  terrainRoughCanvas.height = gSize;
  const trCtx = terrainRoughCanvas.getContext('2d')!;
  const trImg = trCtx.createImageData(gSize, gSize);
  const trData = trImg.data;

  for (let y = 0; y < gSize; y++) {
    const v = y / gSize;
    for (let x = 0; x < gSize; x++) {
      const u = x / gSize;
      // 4-octave periodic fBM + high-freq soil/pebble grit
      const n1 = samplePeriodicNoise(u, v, 8, 101);
      const n2 = samplePeriodicNoise(u, v, 16, 202);
      const n3 = samplePeriodicNoise(u, v, 32, 303);
      const n4 = samplePeriodicNoise(u, v, 64, 404);
      const grit = hash2(x, y, gSize, 505);
      const h = n1 * 0.42 + n2 * 0.28 + n3 * 0.16 + n4 * 0.08 + grit * 0.06;
      const idx = y * gSize + x;
      gHeights[idx] = h;

      // Gentle luminance range preserves vertex colors across all biomes while adding rich organic mottling
      const albedoVal = Math.round((0.78 + h * 0.26) * 255);
      const p = idx * 4;
      tData[p] = Math.min(255, albedoVal);
      tData[p + 1] = Math.min(255, albedoVal);
      tData[p + 2] = Math.min(255, Math.round(albedoVal * 0.985));
      tData[p + 3] = 255;

      // Low crevices rougher (0.98), exposed pebbles/grass ridges slightly softer (0.76)
      const rv = Math.round((0.98 - h * 0.22) * 255);
      trData[p] = rv;
      trData[p + 1] = rv;
      trData[p + 2] = rv;
      trData[p + 3] = 255;
    }
  }
  tCtx.putImageData(tImg, 0, 0);
  trCtx.putImageData(trImg, 0, 0);
  const terrainNormalCanvas = buildHeightfieldNormalCanvas(gHeights, gSize, 2.2);

  const terrainDetailMap = new THREE.CanvasTexture(terrainCanvas);
  terrainDetailMap.wrapS = THREE.RepeatWrapping;
  terrainDetailMap.wrapT = THREE.RepeatWrapping;
  terrainDetailMap.repeat.set(64, 64);
  terrainDetailMap.colorSpace = THREE.SRGBColorSpace;
  terrainDetailMap.anisotropy = maxAnisotropy;

  const terrainNormalMap = new THREE.CanvasTexture(terrainNormalCanvas);
  terrainNormalMap.wrapS = THREE.RepeatWrapping;
  terrainNormalMap.wrapT = THREE.RepeatWrapping;
  terrainNormalMap.repeat.set(64, 64);
  terrainNormalMap.anisotropy = maxAnisotropy;

  const terrainRoughnessMap = new THREE.CanvasTexture(terrainRoughCanvas);
  terrainRoughnessMap.wrapS = THREE.RepeatWrapping;
  terrainRoughnessMap.wrapT = THREE.RepeatWrapping;
  terrainRoughnessMap.repeat.set(64, 64);

  const terrainAOCanvas = document.createElement('canvas');
  terrainAOCanvas.width = gSize;
  terrainAOCanvas.height = gSize;
  const taoCtx = terrainAOCanvas.getContext('2d')!;
  const taoImg = taoCtx.createImageData(gSize, gSize);
  const taoData = taoImg.data;
  for (let i = 0; i < gSize * gSize; i++) {
    const v = Math.round((0.52 + gHeights[i] * 0.48) * 255);
    const p = i * 4;
    taoData[p] = v;
    taoData[p + 1] = v;
    taoData[p + 2] = v;
    taoData[p + 3] = 255;
  }
  taoCtx.putImageData(taoImg, 0, 0);
  const terrainAOMap = new THREE.CanvasTexture(terrainAOCanvas);
  terrainAOMap.wrapS = THREE.RepeatWrapping;
  terrainAOMap.wrapT = THREE.RepeatWrapping;
  terrainAOMap.repeat.set(64, 64);
  terrainAOMap.channel = 0;

  // 1b. Procedural automotive paint metallic-flake & subtle clearcoat wear noise
  const cSize = 256;
  const paintHeights = new Float32Array(cSize * cSize);
  const paintCanvas = document.createElement('canvas');
  paintCanvas.width = cSize;
  paintCanvas.height = cSize;
  const pntCtx = paintCanvas.getContext('2d')!;
  const pntImg = pntCtx.createImageData(cSize, cSize);
  const pntData = pntImg.data;

  const paintRoughCanvas = document.createElement('canvas');
  paintRoughCanvas.width = cSize;
  paintRoughCanvas.height = cSize;
  const prCtx = paintRoughCanvas.getContext('2d')!;
  const prImg = prCtx.createImageData(cSize, cSize);
  const prData = prImg.data;

  for (let y = 0; y < cSize; y++) {
    const v = y / cSize;
    for (let x = 0; x < cSize; x++) {
      const u = x / cSize;
      const macro = samplePeriodicNoise(u, v, 6, 701);
      const mid = samplePeriodicNoise(u, v, 18, 709);
      const flake = hash2(x, y, cSize, 733);
      const micro = macro * 0.45 + mid * 0.35 + flake * 0.2;
      const idx = y * cSize + x;
      paintHeights[idx] = macro * 0.3 + mid * 0.3 + flake * 0.4;

      // Bright subtle flake range (224..255) keeps vehicle colors vibrant while breaking flat shading
      const av = Math.round(224 + micro * 31);
      const p = idx * 4;
      pntData[p] = av;
      pntData[p + 1] = av;
      pntData[p + 2] = Math.min(255, av + (flake > 0.86 ? 4 : 0));
      pntData[p + 3] = 255;

      // Natural satin automotive paint roughness breakup (0.38..0.56)
      const rv = Math.round((0.38 + (1 - micro) * 0.18) * 255);
      prData[p] = rv;
      prData[p + 1] = rv;
      prData[p + 2] = rv;
      prData[p + 3] = 255;
    }
  }
  pntCtx.putImageData(pntImg, 0, 0);
  prCtx.putImageData(prImg, 0, 0);
  const paintNormalCanvas = buildHeightfieldNormalCanvas(paintHeights, cSize, 1.4);

  const carPaintNoiseMap = new THREE.CanvasTexture(paintCanvas);
  carPaintNoiseMap.wrapS = THREE.RepeatWrapping;
  carPaintNoiseMap.wrapT = THREE.RepeatWrapping;
  carPaintNoiseMap.repeat.set(3, 3);
  carPaintNoiseMap.colorSpace = THREE.SRGBColorSpace;
  carPaintNoiseMap.anisotropy = maxAnisotropy;

  const carPaintNormalMap = new THREE.CanvasTexture(paintNormalCanvas);
  carPaintNormalMap.wrapS = THREE.RepeatWrapping;
  carPaintNormalMap.wrapT = THREE.RepeatWrapping;
  carPaintNormalMap.repeat.set(3, 3);
  carPaintNormalMap.anisotropy = maxAnisotropy;

  const carPaintRoughnessMap = new THREE.CanvasTexture(paintRoughCanvas);
  carPaintRoughnessMap.wrapS = THREE.RepeatWrapping;
  carPaintRoughnessMap.wrapT = THREE.RepeatWrapping;
  carPaintRoughnessMap.repeat.set(3, 3);

  const carPaintAOCanvas = document.createElement('canvas');
  carPaintAOCanvas.width = cSize;
  carPaintAOCanvas.height = cSize;
  const cpaoCtx = carPaintAOCanvas.getContext('2d')!;
  const cpaoImg = cpaoCtx.createImageData(cSize, cSize);
  const cpaoData = cpaoImg.data;
  for (let i = 0; i < cSize * cSize; i++) {
    const v = Math.round((0.8 + paintHeights[i] * 0.2) * 255);
    const p = i * 4;
    cpaoData[p] = v;
    cpaoData[p + 1] = v;
    cpaoData[p + 2] = v;
    cpaoData[p + 3] = 255;
  }
  cpaoCtx.putImageData(cpaoImg, 0, 0);
  const carPaintAOMap = new THREE.CanvasTexture(carPaintAOCanvas);
  carPaintAOMap.wrapS = THREE.RepeatWrapping;
  carPaintAOMap.wrapT = THREE.RepeatWrapping;
  carPaintAOMap.repeat.set(3, 3);
  carPaintAOMap.channel = 0;

  // 1c. Sandblasted powder-coat & rubber micro-grit noise for frames, cages, armor & tires
  const chHeights = new Float32Array(cSize * cSize);
  const chCanvas = document.createElement('canvas');
  chCanvas.width = cSize;
  chCanvas.height = cSize;
  const chCtx = chCanvas.getContext('2d')!;
  const chImg = chCtx.createImageData(cSize, cSize);
  const chData = chImg.data;
  const chRoughCanvas = document.createElement('canvas');
  chRoughCanvas.width = cSize;
  chRoughCanvas.height = cSize;
  const chrCtx = chRoughCanvas.getContext('2d')!;
  const chrImg = chrCtx.createImageData(cSize, cSize);
  const chrData = chrImg.data;
  const chAOCanvas = document.createElement('canvas');
  chAOCanvas.width = cSize;
  chAOCanvas.height = cSize;
  const chaoCtx = chAOCanvas.getContext('2d')!;
  const chaoImg = chaoCtx.createImageData(cSize, cSize);
  const chaoData = chaoImg.data;
  for (let y = 0; y < cSize; y++) {
    const v = y / cSize;
    for (let x = 0; x < cSize; x++) {
      const u = x / cSize;
      const n1 = samplePeriodicNoise(u, v, 10, 811);
      const n2 = samplePeriodicNoise(u, v, 28, 829);
      const grit = hash2(x, y, cSize, 853);
      const h = n1 * 0.3 + n2 * 0.3 + grit * 0.4;
      const idx = y * cSize + x;
      chHeights[idx] = h;
      const av = Math.round(186 + h * 69);
      const rv = Math.round((0.88 - h * 0.3) * 255);
      const ao = Math.round((0.62 + h * 0.38) * 255);
      const p = idx * 4;
      chData[p] = av;
      chData[p + 1] = av;
      chData[p + 2] = av;
      chData[p + 3] = 255;
      chrData[p] = rv;
      chrData[p + 1] = rv;
      chrData[p + 2] = rv;
      chrData[p + 3] = 255;
      chaoData[p] = ao;
      chaoData[p + 1] = ao;
      chaoData[p + 2] = ao;
      chaoData[p + 3] = 255;
    }
  }
  chCtx.putImageData(chImg, 0, 0);
  chrCtx.putImageData(chrImg, 0, 0);
  chaoCtx.putImageData(chaoImg, 0, 0);
  const chNormalCanvas = buildHeightfieldNormalCanvas(chHeights, cSize, 2.1);

  const chassisNoiseMap = new THREE.CanvasTexture(chCanvas);
  chassisNoiseMap.wrapS = THREE.RepeatWrapping;
  chassisNoiseMap.wrapT = THREE.RepeatWrapping;
  chassisNoiseMap.repeat.set(3, 3);
  chassisNoiseMap.colorSpace = THREE.SRGBColorSpace;
  chassisNoiseMap.anisotropy = maxAnisotropy;

  const chassisNormalMap = new THREE.CanvasTexture(chNormalCanvas);
  chassisNormalMap.wrapS = THREE.RepeatWrapping;
  chassisNormalMap.wrapT = THREE.RepeatWrapping;
  chassisNormalMap.repeat.set(3, 3);
  chassisNormalMap.anisotropy = maxAnisotropy;

  const chassisRoughnessMap = new THREE.CanvasTexture(chRoughCanvas);
  chassisRoughnessMap.wrapS = THREE.RepeatWrapping;
  chassisRoughnessMap.wrapT = THREE.RepeatWrapping;
  chassisRoughnessMap.repeat.set(3, 3);

  const chassisAOMap = new THREE.CanvasTexture(chAOCanvas);
  chassisAOMap.wrapS = THREE.RepeatWrapping;
  chassisAOMap.wrapT = THREE.RepeatWrapping;
  chassisAOMap.repeat.set(3, 3);
  chassisAOMap.channel = 0;

  // 2. Monster truck deep chevron tire tread albedo texture
  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 256;
  tireCanvas.height = 256;
  const tireCtx = tireCanvas.getContext('2d')!;
  tireCtx.fillStyle = '#1d1f22';
  tireCtx.fillRect(0, 0, 256, 256);
  tireCtx.fillStyle = '#33363b';
  for (let y = -32; y < 288; y += 32) {
    tireCtx.beginPath();
    tireCtx.moveTo(16, y);
    tireCtx.lineTo(120, y + 18);
    tireCtx.lineTo(120, y + 32);
    tireCtx.lineTo(16, y + 14);
    tireCtx.closePath();
    tireCtx.fill();

    tireCtx.beginPath();
    tireCtx.moveTo(240, y + 14);
    tireCtx.lineTo(136, y + 32);
    tireCtx.lineTo(136, y + 18);
    tireCtx.lineTo(240, y);
    tireCtx.closePath();
    tireCtx.fill();
  }
  const tireTreadMap = new THREE.CanvasTexture(tireCanvas);
  tireTreadMap.wrapS = THREE.RepeatWrapping;
  tireTreadMap.wrapT = THREE.RepeatWrapping;
  tireTreadMap.repeat.set(1, 3);
  tireTreadMap.colorSpace = THREE.SRGBColorSpace;
  tireTreadMap.anisotropy = maxAnisotropy;

  const tirePBR = buildPBRMapsFromCanvas(tireCanvas, 256, 3.8, 0.72, 0.98, 0.32, 1.0);
  const tireTreadNormalMap = new THREE.CanvasTexture(tirePBR.normalCanvas);
  tireTreadNormalMap.wrapS = THREE.RepeatWrapping;
  tireTreadNormalMap.wrapT = THREE.RepeatWrapping;
  tireTreadNormalMap.repeat.set(1, 3);
  tireTreadNormalMap.anisotropy = maxAnisotropy;

  const tireTreadRoughnessMap = new THREE.CanvasTexture(tirePBR.roughCanvas);
  tireTreadRoughnessMap.wrapS = THREE.RepeatWrapping;
  tireTreadRoughnessMap.wrapT = THREE.RepeatWrapping;
  tireTreadRoughnessMap.repeat.set(1, 3);

  const tireTreadAOMap = new THREE.CanvasTexture(tirePBR.aoCanvas);
  tireTreadAOMap.wrapS = THREE.RepeatWrapping;
  tireTreadAOMap.wrapT = THREE.RepeatWrapping;
  tireTreadAOMap.repeat.set(1, 3);
  tireTreadAOMap.channel = 0;

  // 3. Scanned weathered timber planks (albedo + Sobel normal + roughness)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#9c7858';
  wCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 8; p++) {
    const py = p * 64;
    wCtx.fillStyle = p % 2 === 0 ? '#a88464' : '#8e6b4d';
    wCtx.fillRect(0, py + 4, 512, 56);
    wCtx.fillStyle = '#4c3522';
    wCtx.fillRect(0, py, 512, 4);
  }
  const woodPlankMap = new THREE.CanvasTexture(woodCanvas);
  woodPlankMap.wrapS = THREE.RepeatWrapping;
  woodPlankMap.wrapT = THREE.RepeatWrapping;
  woodPlankMap.repeat.set(1, 1);
  woodPlankMap.colorSpace = THREE.SRGBColorSpace;
  woodPlankMap.anisotropy = maxAnisotropy;

  const woodNormalMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#8080ff'));
  woodNormalMap.wrapS = THREE.RepeatWrapping;
  woodNormalMap.wrapT = THREE.RepeatWrapping;
  woodNormalMap.anisotropy = maxAnisotropy;

  const woodRoughnessMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#d4d4d4'));
  woodRoughnessMap.wrapS = THREE.RepeatWrapping;
  woodRoughnessMap.wrapT = THREE.RepeatWrapping;

  const woodAOMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#ffffff'));
  woodAOMap.wrapS = THREE.RepeatWrapping;
  woodAOMap.wrapT = THREE.RepeatWrapping;
  woodAOMap.channel = 0;

  loadImage(scannedWoodUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas, aoCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      2.6,
      0.66,
      0.96,
      0.4,
      1.0
    );
    woodPlankMap.image = albedoCanvas;
    woodPlankMap.needsUpdate = true;
    woodNormalMap.image = normalCanvas;
    woodNormalMap.needsUpdate = true;
    woodRoughnessMap.image = roughCanvas;
    woodRoughnessMap.needsUpdate = true;
    woodAOMap.image = aoCanvas;
    woodAOMap.needsUpdate = true;
  });

  // 4. Scanned furrowed tree bark (albedo + Sobel normal + roughness)
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 512;
  barkCanvas.height = 512;
  const bCtx = barkCanvas.getContext('2d')!;
  bCtx.fillStyle = '#735742';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 360; i++) {
    bCtx.fillStyle = i % 2 === 0 ? '#523c2c' : '#8d6c53';
    bCtx.fillRect(Math.random() * 504, Math.random() * 480, 6, 36 + Math.random() * 64);
  }
  const barkMap = new THREE.CanvasTexture(barkCanvas);
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.repeat.set(1, 2);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.anisotropy = maxAnisotropy;

  const barkNormalMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#8080ff'));
  barkNormalMap.wrapS = THREE.RepeatWrapping;
  barkNormalMap.wrapT = THREE.RepeatWrapping;
  barkNormalMap.repeat.set(1, 2);
  barkNormalMap.anisotropy = maxAnisotropy;

  const barkRoughnessMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#e6e6e6'));
  barkRoughnessMap.wrapS = THREE.RepeatWrapping;
  barkRoughnessMap.wrapT = THREE.RepeatWrapping;
  barkRoughnessMap.repeat.set(1, 2);

  const barkAOMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#ffffff'));
  barkAOMap.wrapS = THREE.RepeatWrapping;
  barkAOMap.wrapT = THREE.RepeatWrapping;
  barkAOMap.repeat.set(1, 2);
  barkAOMap.channel = 0;

  loadImage(scannedBarkUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas, aoCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      3.4,
      0.78,
      0.98,
      0.34,
      1.0
    );
    barkMap.image = albedoCanvas;
    barkMap.needsUpdate = true;
    barkNormalMap.image = normalCanvas;
    barkNormalMap.needsUpdate = true;
    barkRoughnessMap.image = roughCanvas;
    barkRoughnessMap.needsUpdate = true;
    barkAOMap.image = aoCanvas;
    barkAOMap.needsUpdate = true;
  });

  // 5. Scanned fractured granite rock / stone (albedo + Sobel normal + roughness)
  const rockCanvas = document.createElement('canvas');
  rockCanvas.width = 512;
  rockCanvas.height = 512;
  const rCtx = rockCanvas.getContext('2d')!;
  rCtx.fillStyle = '#a4a09a';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const shade = 128 + Math.floor(Math.random() * 64);
    rCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 5})`;
    rCtx.fillRect(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 4, 4 + Math.random() * 4);
  }
  const rockMap = new THREE.CanvasTexture(rockCanvas);
  rockMap.wrapS = THREE.RepeatWrapping;
  rockMap.wrapT = THREE.RepeatWrapping;
  rockMap.colorSpace = THREE.SRGBColorSpace;
  rockMap.anisotropy = maxAnisotropy;

  const rockNormalMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#8080ff'));
  rockNormalMap.wrapS = THREE.RepeatWrapping;
  rockNormalMap.wrapT = THREE.RepeatWrapping;
  rockNormalMap.anisotropy = maxAnisotropy;

  const rockRoughnessMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#dedede'));
  rockRoughnessMap.wrapS = THREE.RepeatWrapping;
  rockRoughnessMap.wrapT = THREE.RepeatWrapping;

  const rockAOMap = new THREE.CanvasTexture(makeSolidCanvas(512, '#ffffff'));
  rockAOMap.wrapS = THREE.RepeatWrapping;
  rockAOMap.wrapT = THREE.RepeatWrapping;
  rockAOMap.channel = 0;

  loadImage(scannedRockUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas, aoCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      3.0,
      0.74,
      0.98,
      0.38,
      1.0
    );
    rockMap.image = albedoCanvas;
    rockMap.needsUpdate = true;
    rockNormalMap.image = normalCanvas;
    rockNormalMap.needsUpdate = true;
    rockRoughnessMap.image = roughCanvas;
    rockRoughnessMap.needsUpdate = true;
    rockAOMap.image = aoCanvas;
    rockAOMap.needsUpdate = true;
  });

  // 6. Dense composite alpha-cutout botanical leaf cluster (neutral for green/gold/blossom tinting)
  const leafClusterMap = new THREE.CanvasTexture(makeFallbackLeafCluster(256));
  leafClusterMap.wrapS = THREE.ClampToEdgeWrapping;
  leafClusterMap.wrapT = THREE.ClampToEdgeWrapping;
  leafClusterMap.colorSpace = THREE.SRGBColorSpace;
  leafClusterMap.anisotropy = maxAnisotropy;

  loadImage(foliageLeafUrl, (img) => {
    if (disposed) return;
    leafClusterMap.image = buildCompositeLeafClusterCanvas(img, 512);
    leafClusterMap.needsUpdate = true;
  });

  // 7. Dense composite alpha-cutout pine bough sprays (natural evergreen, snow-frosted, & tintable)
  const pineBranchMap = new THREE.CanvasTexture(makeFallbackPineBranch(256, 'natural'));
  pineBranchMap.wrapS = THREE.ClampToEdgeWrapping;
  pineBranchMap.wrapT = THREE.ClampToEdgeWrapping;
  pineBranchMap.colorSpace = THREE.SRGBColorSpace;
  pineBranchMap.anisotropy = maxAnisotropy;

  const pineFrostBranchMap = new THREE.CanvasTexture(makeFallbackPineBranch(256, 'frost'));
  pineFrostBranchMap.wrapS = THREE.ClampToEdgeWrapping;
  pineFrostBranchMap.wrapT = THREE.ClampToEdgeWrapping;
  pineFrostBranchMap.colorSpace = THREE.SRGBColorSpace;
  pineFrostBranchMap.anisotropy = maxAnisotropy;

  const pineBranchTintMap = new THREE.CanvasTexture(makeFallbackPineBranch(256, 'tint'));
  pineBranchTintMap.wrapS = THREE.ClampToEdgeWrapping;
  pineBranchTintMap.wrapT = THREE.ClampToEdgeWrapping;
  pineBranchTintMap.colorSpace = THREE.SRGBColorSpace;
  pineBranchTintMap.anisotropy = maxAnisotropy;

  loadImage(foliagePineUrl, (img) => {
    if (disposed) return;
    const { naturalCanvas, frostCanvas, tintCanvas } = buildCompositePineBoughs(img, 512);
    pineBranchMap.image = naturalCanvas;
    pineBranchMap.needsUpdate = true;
    pineFrostBranchMap.image = frostCanvas;
    pineFrostBranchMap.needsUpdate = true;
    pineBranchTintMap.image = tintCanvas;
    pineBranchTintMap.needsUpdate = true;
  });

  // 8. Shimmering tileable alpine water ripple texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const waCtx = waterCanvas.getContext('2d')!;
  waCtx.fillStyle = '#38a7c7';
  waCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const cx = Math.random() * 256;
    const cy = Math.random() * 256;
    const rx = 14 + Math.random() * 28;
    const ry = 4 + Math.random() * 8;
    waCtx.strokeStyle = i % 3 === 0 ? 'rgba(224, 247, 255, 0.34)' : 'rgba(125, 226, 248, 0.25)';
    waCtx.lineWidth = 2;
    waCtx.beginPath();
    waCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    waCtx.stroke();
  }
  const waterRippleMap = new THREE.CanvasTexture(waterCanvas);
  waterRippleMap.wrapS = THREE.RepeatWrapping;
  waterRippleMap.wrapT = THREE.RepeatWrapping;
  waterRippleMap.repeat.set(54, 54);
  waterRippleMap.colorSpace = THREE.SRGBColorSpace;
  waterRippleMap.anisotropy = maxAnisotropy;

  const waterPBR = buildPBRMapsFromCanvas(waterCanvas, 256, 2.0, 0.18, 0.38, 0.72, 1.0);
  const waterNormalMap = new THREE.CanvasTexture(waterPBR.normalCanvas);
  waterNormalMap.wrapS = THREE.RepeatWrapping;
  waterNormalMap.wrapT = THREE.RepeatWrapping;
  waterNormalMap.repeat.set(54, 54);
  waterNormalMap.anisotropy = maxAnisotropy;

  const waterRoughnessMap = new THREE.CanvasTexture(waterPBR.roughCanvas);
  waterRoughnessMap.wrapS = THREE.RepeatWrapping;
  waterRoughnessMap.wrapT = THREE.RepeatWrapping;
  waterRoughnessMap.repeat.set(54, 54);

  const waterAOMap = new THREE.CanvasTexture(waterPBR.aoCanvas);
  waterAOMap.wrapS = THREE.RepeatWrapping;
  waterAOMap.wrapT = THREE.RepeatWrapping;
  waterAOMap.repeat.set(54, 54);
  waterAOMap.channel = 0;

  // 9. Soft radial contact shadow beneath monster truck
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 63);
  sGrad.addColorStop(0, 'rgba(10, 16, 12, 0.72)');
  sGrad.addColorStop(0.32, 'rgba(10, 16, 12, 0.56)');
  sGrad.addColorStop(0.58, 'rgba(10, 16, 12, 0.3)');
  sGrad.addColorStop(0.82, 'rgba(10, 16, 12, 0.09)');
  sGrad.addColorStop(1, 'rgba(10, 16, 12, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 10. Soft dust / water splash particle sprite
  const partCanvas = document.createElement('canvas');
  partCanvas.width = 64;
  partCanvas.height = 64;
  const pCtx = partCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  pGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.45)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const particleMap = new THREE.CanvasTexture(partCanvas);
  particleMap.colorSpace = THREE.SRGBColorSpace;

  // 11. Architectural city facade window grid (albedo + emissive night map)
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 256;
  winCanvas.height = 256;
  const winCtx = winCanvas.getContext('2d')!;
  const emCanvas = document.createElement('canvas');
  emCanvas.width = 256;
  emCanvas.height = 256;
  const emCtx = emCanvas.getContext('2d')!;

  winCtx.fillStyle = '#c8d0d9';
  winCtx.fillRect(0, 0, 256, 256);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, 256, 256);

  const cols = 8;
  const rows = 16;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  let winSeed = 4219;
  const winRand = () => {
    winSeed = (winSeed * 1664525 + 1013904223) >>> 0;
    return winSeed / 4294967296;
  };

  for (let r = 0; r < rows; r++) {
    winCtx.fillStyle = 'rgba(70, 82, 96, 0.35)';
    winCtx.fillRect(0, r * cellH, 256, 2);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 4;
      const wy = r * cellH + 3;
      const ww = cellW - 8;
      const wh = cellH - 5;
      const litRoll = winRand();

      if (litRoll > 0.56) {
        const warm = winRand() > 0.38;
        winCtx.fillStyle = warm ? '#7ea2bf' : '#6b9ac0';
        winCtx.fillRect(wx, wy, ww, wh);
        emCtx.fillStyle = warm ? '#ffd89a' : '#bfe3ff';
        emCtx.fillRect(wx, wy, ww, wh);
      } else if (litRoll > 0.25) {
        winCtx.fillStyle = '#334c63';
        winCtx.fillRect(wx, wy, ww, wh);
      } else {
        winCtx.fillStyle = '#203142';
        winCtx.fillRect(wx, wy, ww, wh);
      }
      winCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      winCtx.fillRect(wx, wy, ww, 2);
    }
  }

  const cityWindowMap = new THREE.CanvasTexture(winCanvas);
  cityWindowMap.wrapS = THREE.RepeatWrapping;
  cityWindowMap.wrapT = THREE.RepeatWrapping;
  cityWindowMap.repeat.set(1, 2);
  cityWindowMap.colorSpace = THREE.SRGBColorSpace;
  cityWindowMap.anisotropy = maxAnisotropy;

  const cityPBR = buildPBRMapsFromCanvas(winCanvas, 256, 2.8, 0.14, 0.72, 0.48, 1.0);
  const cityWindowNormalMap = new THREE.CanvasTexture(cityPBR.normalCanvas);
  cityWindowNormalMap.wrapS = THREE.RepeatWrapping;
  cityWindowNormalMap.wrapT = THREE.RepeatWrapping;
  cityWindowNormalMap.repeat.set(1, 2);
  cityWindowNormalMap.anisotropy = maxAnisotropy;

  const cityWindowRoughnessMap = new THREE.CanvasTexture(cityPBR.roughCanvas);
  cityWindowRoughnessMap.wrapS = THREE.RepeatWrapping;
  cityWindowRoughnessMap.wrapT = THREE.RepeatWrapping;
  cityWindowRoughnessMap.repeat.set(1, 2);

  const cityWindowAOMap = new THREE.CanvasTexture(cityPBR.aoCanvas);
  cityWindowAOMap.wrapS = THREE.RepeatWrapping;
  cityWindowAOMap.wrapT = THREE.RepeatWrapping;
  cityWindowAOMap.repeat.set(1, 2);
  cityWindowAOMap.channel = 0;

  const cityWindowEmissiveMap = new THREE.CanvasTexture(emCanvas);
  cityWindowEmissiveMap.wrapS = THREE.RepeatWrapping;
  cityWindowEmissiveMap.wrapT = THREE.RepeatWrapping;
  cityWindowEmissiveMap.repeat.set(1, 2);
  cityWindowEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  cityWindowEmissiveMap.anisotropy = maxAnisotropy;

  return {
    terrainDetailMap,
    terrainNormalMap,
    terrainRoughnessMap,
    terrainAOMap,
    carPaintNoiseMap,
    carPaintNormalMap,
    carPaintRoughnessMap,
    carPaintAOMap,
    chassisNoiseMap,
    chassisNormalMap,
    chassisRoughnessMap,
    chassisAOMap,
    tireTreadMap,
    tireTreadNormalMap,
    tireTreadRoughnessMap,
    tireTreadAOMap,
    woodPlankMap,
    woodNormalMap,
    woodRoughnessMap,
    woodAOMap,
    barkMap,
    barkNormalMap,
    barkRoughnessMap,
    barkAOMap,
    rockMap,
    rockNormalMap,
    rockRoughnessMap,
    rockAOMap,
    leafClusterMap,
    pineBranchMap,
    pineFrostBranchMap,
    pineBranchTintMap,
    waterRippleMap,
    waterNormalMap,
    waterRoughnessMap,
    waterAOMap,
    contactShadowMap,
    particleMap,
    cityWindowMap,
    cityWindowNormalMap,
    cityWindowRoughnessMap,
    cityWindowAOMap,
    cityWindowEmissiveMap,
    dispose: () => {
      disposed = true;
      terrainDetailMap.dispose();
      terrainNormalMap.dispose();
      terrainRoughnessMap.dispose();
      terrainAOMap.dispose();
      carPaintNoiseMap.dispose();
      carPaintNormalMap.dispose();
      carPaintRoughnessMap.dispose();
      carPaintAOMap.dispose();
      chassisNoiseMap.dispose();
      chassisNormalMap.dispose();
      chassisRoughnessMap.dispose();
      chassisAOMap.dispose();
      tireTreadMap.dispose();
      tireTreadNormalMap.dispose();
      tireTreadRoughnessMap.dispose();
      tireTreadAOMap.dispose();
      woodPlankMap.dispose();
      woodNormalMap.dispose();
      woodRoughnessMap.dispose();
      woodAOMap.dispose();
      barkMap.dispose();
      barkNormalMap.dispose();
      barkRoughnessMap.dispose();
      barkAOMap.dispose();
      rockMap.dispose();
      rockNormalMap.dispose();
      rockRoughnessMap.dispose();
      rockAOMap.dispose();
      leafClusterMap.dispose();
      pineBranchMap.dispose();
      pineFrostBranchMap.dispose();
      pineBranchTintMap.dispose();
      waterRippleMap.dispose();
      waterNormalMap.dispose();
      waterRoughnessMap.dispose();
      waterAOMap.dispose();
      contactShadowMap.dispose();
      particleMap.dispose();
      cityWindowMap.dispose();
      cityWindowNormalMap.dispose();
      cityWindowRoughnessMap.dispose();
      cityWindowAOMap.dispose();
      cityWindowEmissiveMap.dispose();
    },
  };
}
