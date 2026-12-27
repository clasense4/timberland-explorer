import React, { useEffect, useRef } from 'react';
import { Maximize2 } from 'lucide-react';
import {
  WATER_LEVEL,
  WORLD_RADIUS,
  creekSignedDistance,
  getGrandBiomeWeights,
  getMapBounds,
  getMapBridges,
  getMapRamps,
  groundHeightAt,
  trailFactorAt,
} from '../game/terrain';
import type { MapId, NpcMarker, RemotePlayerMarker } from '../game/types';

interface MiniMapRadarProps {
  mapId: MapId;
  truckX: number;
  truckZ: number;
  truckYaw: number;
  uncollectedStars: { x: number; z: number }[];
  npcMarkers?: NpcMarker[];
  remotePlayers?: RemotePlayerMarker[];
  helperMode: boolean;
  onOpenBigMap: () => void;
}

function getRadarDims(mapId: MapId) {
  const bounds = getMapBounds(mapId);
  if (bounds.shape === 'rect') {
    const halfX = bounds.halfX + 60;
    const halfZ = bounds.halfZ + 60;
    const offW = 320;
    const offH = 240;
    return {
      halfX,
      halfZ,
      spanX: halfX * 2,
      spanZ: halfZ * 2,
      offW,
      offH,
      pxPerM: offW / (halfX * 2),
      viewRadiusM: 235,
    };
  }
  const half = WORLD_RADIUS + 40;
  const off = 260;
  return {
    halfX: half,
    halfZ: half,
    spanX: half * 2,
    spanZ: half * 2,
    offW: off,
    offH: off,
    pxPerM: off / (half * 2),
    viewRadiusM: 185,
  };
}

export const MiniMapRadar: React.FC<MiniMapRadarProps> = ({
  mapId,
  truckX,
  truckZ,
  truckYaw,
  uncollectedStars,
  npcMarkers = [],
  remotePlayers = [],
  helperMode,
  onOpenBigMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const terrainBitmapRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render static terrain, trails, water, ramps & bridges whenever mapId changes
  useEffect(() => {
    const dims = getRadarDims(mapId);
    const bounds = getMapBounds(mapId);
    const off = document.createElement('canvas');
    off.width = dims.offW;
    off.height = dims.offH;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    const img = ctx.createImageData(dims.offW, dims.offH);
    const data = img.data;

    const isCanyon = mapId === 'canyon';
    const isCity = mapId === 'city';
    const isIce = mapId === 'ice';
    const isVillage = mapId === 'village';
    const isGrand = mapId === 'grand';
    for (let py = 0; py < dims.offH; py++) {
      const wz = -dims.halfZ + (py / dims.offH) * dims.spanZ;
      for (let px = 0; px < dims.offW; px++) {
        const wx = -dims.halfX + (px / dims.offW) * dims.spanX;
        const idx = (py * dims.offW + px) * 4;

        const rDist = Math.hypot(wx, wz);
        const h = groundHeightAt(wx, wz, mapId);
        const creekD = creekSignedDistance(wx, wz, mapId);
        const trail = trailFactorAt(wx, wz, mapId);

        let r = isIce ? 220 : isCity ? 142 : isCanyon ? 218 : isVillage ? 84 : 56;
        let g = isIce ? 238 : isCity ? 152 : isCanyon ? 168 : isVillage ? 152 : 112;
        let b = isIce ? 250 : isCity ? 166 : isCanyon ? 112 : isVillage ? 72 : 58;

        if (isGrand) {
          const w = getGrandBiomeWeights(wx, wz);
          r = Math.round(w.wood * 60 + w.desert * 218 + w.city * 144 + w.ice * 204);
          g = Math.round(w.wood * 124 + w.desert * 168 + w.city * 154 + w.ice * 234);
          b = Math.round(w.wood * 64 + w.desert * 112 + w.city * 168 + w.ice * 250);
          if (h < WATER_LEVEL + 0.05 || creekD < 8.5) {
            r = 52;
            g = 178;
            b = 216;
          } else if (trail > 0.28) {
            r = 62;
            g = 72;
            b = 88;
          } else if (bounds.shape === 'rect' && (Math.abs(wx) > bounds.halfX || Math.abs(wz) > bounds.halfZ)) {
            r = 88;
            g = 104;
            b = 122;
          }
        } else if (h < WATER_LEVEL + 0.05 || creekD < 8.5) {
          r = isIce ? 46 : isCity ? 43 : isCanyon ? 45 : 56;
          g = isIce ? 168 : isCity ? 149 : isCanyon ? 204 : 178;
          b = isIce ? 218 : isCity ? 196 : isCanyon ? 190 : 216;
        } else if (isVillage) {
          if (Math.abs(wx) <= 58 && wz >= -146 && wz <= -16 && Math.abs(wx) > 10) {
            r = 198;
            g = 184;
            b = 158;
          } else if (trail > 0.25) {
            r = 54;
            g = 62;
            b = 74;
          } else if (Math.hypot(wx - 245, wz + 240) < 62) {
            r = 214;
            g = 178;
            b = 82;
          } else if (h > 20 || rDist > WORLD_RADIUS) {
            r = 108;
            g = 118;
            b = 114;
          } else if (h > 9) {
            r = 62;
            g = 118;
            b = 58;
          }
        } else if (isIce) {
          if (trail > 0.28) {
            r = 92;
            g = 114;
            b = 136;
          } else if (h > 15 || rDist > WORLD_RADIUS) {
            r = 116;
            g = 148;
            b = 176;
          }
        } else if (isCity) {
          const inPark = Math.hypot(wx + 225, wz + 145) < 76;
          if (inPark) {
            r = 74;
            g = 142;
            b = 72;
          } else if (trail > 0.3) {
            r = 52;
            g = 62;
            b = 78;
          } else if (rDist > WORLD_RADIUS) {
            r = 88;
            g = 102;
            b = 112;
          }
        } else if (trail > 0.32) {
          r = isCanyon ? 158 : 166;
          g = isCanyon ? 88 : 130;
          b = isCanyon ? 56 : 92;
        } else if (isCanyon && (h > 10 || rDist > WORLD_RADIUS)) {
          r = 180;
          g = 78;
          b = 52;
        } else if (!isCanyon && (h > 24 || rDist > WORLD_RADIUS)) {
          r = 110;
          g = 120;
          b = 128;
        } else if (!isCanyon && h > 11) {
          r = 46;
          g = 92;
          b = 52;
        }

        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    getMapBridges(mapId).forEach((br) => {
      const bx = (br.x + dims.halfX) * dims.pxPerM;
      const bz = (br.z + dims.halfZ) * dims.pxPerM;
      ctx.save();
      ctx.translate(bx, bz);
      ctx.rotate(-br.yaw);
      ctx.fillStyle = isIce || isCity || isGrand ? '#38bdf8' : '#d97706';
      ctx.fillRect(
        (-br.width * dims.pxPerM) / 2,
        (-br.length * dims.pxPerM) / 2,
        Math.max(2.5, br.width * dims.pxPerM),
        Math.max(4, br.length * dims.pxPerM)
      );
      ctx.restore();
    });

    getMapRamps(mapId).forEach((rmp) => {
      const rx = (rmp.x + dims.halfX) * dims.pxPerM;
      const rz = (rmp.z + dims.halfZ) * dims.pxPerM;
      ctx.fillStyle = isIce ? '#38bdf8' : isCity || isGrand ? '#facc15' : isCanyon ? '#ef4444' : '#fb923c';
      ctx.beginPath();
      ctx.arc(rx, rz, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });

    terrainBitmapRef.current = off;
  }, [mapId]);

  // Redraw radar frame whenever truck, stars, or helperMode update
  useEffect(() => {
    const canvas = canvasRef.current;
    const terrainBmp = terrainBitmapRef.current;
    if (!canvas || !terrainBmp) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims = getRadarDims(mapId);
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = cx - 4;
    const screenPxPerMeter = radius / dims.viewRadiusM;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#182b20';
    ctx.fillRect(0, 0, w, h);

    const truckMapX = (truckX + dims.halfX) * dims.pxPerM;
    const truckMapZ = (truckZ + dims.halfZ) * dims.pxPerM;
    const bmpScale = screenPxPerMeter / dims.pxPerM;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(truckYaw);
    ctx.scale(bmpScale, bmpScale);
    ctx.drawImage(terrainBmp, -truckMapX, -truckMapZ);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    const fx = -Math.sin(truckYaw);
    const fz = -Math.cos(truckYaw);
    const rx = Math.cos(truckYaw);
    const rz = -Math.sin(truckYaw);

    let nearestIdx = -1;
    let nearestDistSq = Infinity;
    if (helperMode && uncollectedStars.length > 0) {
      for (let i = 0; i < uncollectedStars.length; i++) {
        const st = uncollectedStars[i];
        const dSq = (st.x - truckX) * (st.x - truckX) + (st.z - truckZ) * (st.z - truckZ);
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestIdx = i;
        }
      }
    }

    for (let i = 0; i < uncollectedStars.length; i++) {
      const st = uncollectedStars[i];
      const dx = st.x - truckX;
      const dz = st.z - truckZ;
      const localRight = dx * rx + dz * rz;
      const localAhead = dx * fx + dz * fz;

      let px = localRight * screenPxPerMeter;
      let py = -localAhead * screenPxPerMeter;
      const pxDist = Math.hypot(px, py);
      const edgeR = radius - 6;
      const isFar = pxDist > edgeR;
      if (isFar && pxDist > 0.001) {
        px = (px / pxDist) * edgeR;
        py = (py / pxDist) * edgeR;
      }

      if (i === nearestIdx) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + px, cy + py);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx + px, cy + py);
      if (i === nearestIdx) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.95)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, isFar ? 3.5 : 4.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw nearby AI traffic & roaming friends
    for (let i = 0; i < npcMarkers.length; i++) {
      const m = npcMarkers[i];
      const dx = m.x - truckX;
      const dz = m.z - truckZ;
      const localRight = dx * rx + dz * rz;
      const localAhead = dx * fx + dz * fz;
      const px = localRight * screenPxPerMeter;
      const py = -localAhead * screenPxPerMeter;
      if (Math.hypot(px, py) > radius - 4) continue;
      ctx.save();
      ctx.translate(cx + px, cy + py);
      if (m.role === 'friend') {
        if (m.following) {
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#083344';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw online multiplayer players (clamped to radar edge if far away so you can find each other!)
    for (let i = 0; i < remotePlayers.length; i++) {
      const rp = remotePlayers[i];
      const dx = rp.x - truckX;
      const dz = rp.z - truckZ;
      const localRight = dx * rx + dz * rz;
      const localAhead = dx * fx + dz * fz;
      let px = localRight * screenPxPerMeter;
      let py = -localAhead * screenPxPerMeter;
      const dist = Math.hypot(px, py);
      const maxEdge = radius - 7;
      if (dist > maxEdge) {
        const s = maxEdge / dist;
        px *= s;
        py *= s;
      }
      ctx.save();
      ctx.translate(cx + px, cy + py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
      ctx.restore();
    }

    ctx.restore();

    ctx.strokeStyle = helperMode ? 'rgba(250, 204, 21, 0.72)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    const nAngle = truckYaw - Math.PI / 2;
    const nx = cx + Math.cos(nAngle) * (radius - 2);
    const ny = cy + Math.sin(nAngle) * (radius - 2);
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f1813';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [mapId, truckX, truckZ, truckYaw, uncollectedStars, npcMarkers, remotePlayers, helperMode]);

  return (
    <button
      type="button"
      onClick={onOpenBigMap}
      className="pointer-events-auto group relative h-[72px] w-[72px] shrink-0 cursor-pointer rounded-full border border-white/12 shadow-xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-400 [@media(max-height:480px)]:h-[78px] [@media(max-height:480px)]:w-[78px] sm:h-[108px] sm:w-[108px]"
      style={{ backgroundColor: 'rgba(11, 18, 15, 0.88)' }}
      aria-label="Open full map"
      title="Tap to open big map (M)"
    >
      <canvas
        ref={canvasRef}
        width={120}
        height={120}
        className="h-full w-full rounded-full"
      />
      <span
        className="pointer-events-none absolute -bottom-1 right-0 flex items-center gap-0.5 rounded-md border border-white/18 px-1.5 py-0.5 text-[9px] font-semibold text-stone-100 shadow"
        style={{ backgroundColor: 'rgba(11, 18, 15, 0.94)' }}
      >
        <Maximize2 className="h-2.5 w-2.5 text-amber-300" />
        <span>Map</span>
      </span>
    </button>
  );
};
