import * as THREE from 'three';

import scannedWoodUrl from '../assets/images/scanned_wood_planks_1798408329911.jpg';
import scannedBarkUrl from '../assets/images/scanned_bark_1798408330326.jpg';
import scannedRockUrl from '../assets/images/scanned_rock_1798408331838.jpg';
import foliageLeafUrl from '../assets/images/foliage_leaf_cluster_1798408331431.jpg';
import foliagePineUrl from '../assets/images/foliage_pine_branch_1798408331210.jpg';

export interface ProceduralTextureSet {
  terrainDetailMap: THREE.CanvasTexture;
  tireTreadMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodNormalMap: THREE.CanvasTexture;
  woodRoughnessMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormalMap: THREE.CanvasTexture;
  barkRoughnessMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockNormalMap: THREE.CanvasTexture;
  rockRoughnessMap: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  pineBranchMap: THREE.CanvasTexture;
  pineFrostBranchMap: THREE.CanvasTexture;
  pineBranchTintMap: THREE.CanvasTexture;
  waterRippleMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleMap: THREE.CanvasTexture;
  cityWindowMap: THREE.CanvasTexture;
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
 * Generates a tileable tangent-space Sobel normal map and roughness map directly
 * from a loaded scanned albedo image. Darker crevices become higher roughness.
 */
function buildNormalAndRoughnessFromImage(
  img: HTMLImageElement,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number
): { albedoCanvas: HTMLCanvasElement; normalCanvas: HTMLCanvasElement; roughCanvas: HTMLCanvasElement } {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.drawImage(img, 0, 0, size, size);
  const srcData = aCtx.getImageData(0, 0, size, size).data;

  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const r = srcData[i * 4];
    const g = srcData[i * 4 + 1];
    const b = srcData[i * 4 + 2];
    lum[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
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
      const roughVal = Math.max(0, Math.min(1, roughMax - (roughMax - roughMin) * h));
      const rv = Math.round(roughVal * 255);
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return { albedoCanvas, normalCanvas, roughCanvas };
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

  // 1. Subtle organic grass/earth detail texture for terrain
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = 256;
  terrainCanvas.height = 256;
  const tCtx = terrainCanvas.getContext('2d')!;
  tCtx.fillStyle = '#e5e5e5';
  tCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 205 + Math.floor(Math.random() * 48);
    tCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    tCtx.fillRect(x, y, 2, 2);
  }
  const terrainDetailMap = new THREE.CanvasTexture(terrainCanvas);
  terrainDetailMap.wrapS = THREE.RepeatWrapping;
  terrainDetailMap.wrapT = THREE.RepeatWrapping;
  terrainDetailMap.repeat.set(36, 36);
  terrainDetailMap.colorSpace = THREE.SRGBColorSpace;
  terrainDetailMap.anisotropy = maxAnisotropy;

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

  loadImage(scannedWoodUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      2.6,
      0.66,
      0.96
    );
    woodPlankMap.image = albedoCanvas;
    woodPlankMap.needsUpdate = true;
    woodNormalMap.image = normalCanvas;
    woodNormalMap.needsUpdate = true;
    woodRoughnessMap.image = roughCanvas;
    woodRoughnessMap.needsUpdate = true;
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

  loadImage(scannedBarkUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      3.4,
      0.78,
      0.98
    );
    barkMap.image = albedoCanvas;
    barkMap.needsUpdate = true;
    barkNormalMap.image = normalCanvas;
    barkNormalMap.needsUpdate = true;
    barkRoughnessMap.image = roughCanvas;
    barkRoughnessMap.needsUpdate = true;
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

  loadImage(scannedRockUrl, (img) => {
    if (disposed) return;
    const { albedoCanvas, normalCanvas, roughCanvas } = buildNormalAndRoughnessFromImage(
      img,
      512,
      3.0,
      0.74,
      0.98
    );
    rockMap.image = albedoCanvas;
    rockMap.needsUpdate = true;
    rockNormalMap.image = normalCanvas;
    rockNormalMap.needsUpdate = true;
    rockRoughnessMap.image = roughCanvas;
    rockRoughnessMap.needsUpdate = true;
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

  // 9. Soft radial contact shadow beneath monster truck
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(10, 16, 12, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(10, 16, 12, 0.34)');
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

  const cityWindowEmissiveMap = new THREE.CanvasTexture(emCanvas);
  cityWindowEmissiveMap.wrapS = THREE.RepeatWrapping;
  cityWindowEmissiveMap.wrapT = THREE.RepeatWrapping;
  cityWindowEmissiveMap.repeat.set(1, 2);
  cityWindowEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  cityWindowEmissiveMap.anisotropy = maxAnisotropy;

  return {
    terrainDetailMap,
    tireTreadMap,
    woodPlankMap,
    woodNormalMap,
    woodRoughnessMap,
    barkMap,
    barkNormalMap,
    barkRoughnessMap,
    rockMap,
    rockNormalMap,
    rockRoughnessMap,
    leafClusterMap,
    pineBranchMap,
    pineFrostBranchMap,
    pineBranchTintMap,
    waterRippleMap,
    contactShadowMap,
    particleMap,
    cityWindowMap,
    cityWindowEmissiveMap,
    dispose: () => {
      disposed = true;
      terrainDetailMap.dispose();
      tireTreadMap.dispose();
      woodPlankMap.dispose();
      woodNormalMap.dispose();
      woodRoughnessMap.dispose();
      barkMap.dispose();
      barkNormalMap.dispose();
      barkRoughnessMap.dispose();
      rockMap.dispose();
      rockNormalMap.dispose();
      rockRoughnessMap.dispose();
      leafClusterMap.dispose();
      pineBranchMap.dispose();
      pineFrostBranchMap.dispose();
      pineBranchTintMap.dispose();
      waterRippleMap.dispose();
      contactShadowMap.dispose();
      particleMap.dispose();
      cityWindowMap.dispose();
      cityWindowEmissiveMap.dispose();
    },
  };
}
