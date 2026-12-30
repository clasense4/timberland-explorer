import * as THREE from 'three';
import type { VehicleType } from './types';
import {
  computeWiperSweepAngle,
  type VehicleLightOutput,
} from './vehicleRealism';

export interface CockpitTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number;
  steerAngle: number;
  lights: VehicleLightOutput;
  dirtLevel: number;
  dirtCssHex: string;
  wiperTimer: number;
  elapsed: number;
  accentHex: string;
}

export interface CockpitRig {
  group: THREE.Group;
  eyeLocalOffset: THREE.Vector3;
  setVisible: (visible: boolean) => void;
  setAccentColor: (hex: string) => void;
  setPaintColor: (hex: string) => void;
  update: (t: CockpitTelemetry) => void;
  dispose: () => void;
}

const COCKPIT_LAYOUT: Record<
  VehicleType,
  {
    rootY: number;
    rootZ: number;
    width: number;
    pillarTopY: number;
    pillarHeight: number;
    hoodColor: number;
    hoodY: number;
    hoodZ: number;
    hoodW: number;
    hoodLen: number;
    grabBar?: boolean;
    rollTube?: boolean;
    shiftLight?: boolean;
  }
> = {
  truck: {
    rootY: 1.98,
    rootZ: -0.92,
    width: 1.88,
    pillarTopY: 0.72,
    pillarHeight: 0.88,
    hoodColor: 0xd93829,
    hoodY: 0.04,
    hoodZ: -0.96,
    hoodW: 1.66,
    hoodLen: 1.05,
  },
  buggy: {
    rootY: 1.46,
    rootZ: -0.66,
    width: 1.54,
    pillarTopY: 0.66,
    pillarHeight: 0.82,
    hoodColor: 0xd93829,
    hoodY: -0.02,
    hoodZ: -0.82,
    hoodW: 1.08,
    hoodLen: 0.85,
    rollTube: true,
  },
  crawler: {
    rootY: 2.08,
    rootZ: -0.88,
    width: 1.78,
    pillarTopY: 0.76,
    pillarHeight: 0.9,
    hoodColor: 0xd93829,
    hoodY: 0.04,
    hoodZ: -0.98,
    hoodW: 1.56,
    hoodLen: 1.05,
    grabBar: true,
  },
  rally: {
    rootY: 1.32,
    rootZ: -0.78,
    width: 1.64,
    pillarTopY: 0.56,
    pillarHeight: 0.72,
    hoodColor: 0xd93829,
    hoodY: 0.02,
    hoodZ: -0.88,
    hoodW: 1.46,
    hoodLen: 0.98,
    shiftLight: true,
  },
};

/**
 * Lightweight first-person cockpit interior rig (hidden automatically in chase/wide view).
 * Features a vehicle-matched dashboard cowl, animated steering wheel, live digital/analog
 * gauge cluster CanvasTexture (throttled to ~12 Hz), A-pillar framing, and animated wipers.
 */
export function createCockpitRig(
  vehicleType: VehicleType,
  initialAccentHex: string,
  initialPaintHex = '#d93829'
): CockpitRig {
  const layout = COCKPIT_LAYOUT[vehicleType];
  const group = new THREE.Group();
  group.position.set(0, layout.rootY, layout.rootZ);
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials
  const dashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.82,
      metalness: 0.08,
      envMapIntensity: 0.22,
    })
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262c36,
      roughness: 0.56,
      metalness: 0.32,
      envMapIntensity: 0.32,
    })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialAccentHex,
      roughness: 0.45,
      metalness: 0.28,
      envMapIntensity: 0.32,
    })
  );
  const wheelGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x13161b,
      roughness: 0.9,
      metalness: 0.04,
      envMapIntensity: 0.16,
    })
  );
  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.32,
      metalness: 0.72,
      envMapIntensity: 0.4,
    })
  );
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: initialPaintHex,
      roughness: 0.42,
      metalness: 0.24,
      clearcoat: 0.32,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.42,
    })
  );

  // 0. Sculpted painted hood bonnet & fender shoulders visible over the dash cowl
  const hoodMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(layout.hoodW, 0.14, layout.hoodLen)),
    paintMat
  );
  hoodMesh.position.set(0, layout.hoodY - 0.06, layout.hoodZ + 0.12);
  hoodMesh.rotation.x = 0.09;
  group.add(hoodMesh);

  // Raised hood ridge / scoop accent matching vehicle character
  const scoopW = vehicleType === 'rally' ? 0.52 : vehicleType === 'buggy' ? 0.44 : 0.74;
  const scoop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(scoopW, 0.09, layout.hoodLen * 0.62)),
    vehicleType === 'rally' ? trimMat : paintMat
  );
  scoop.position.set(0, layout.hoodY + 0.02, layout.hoodZ + 0.1);
  scoop.rotation.x = 0.09;
  group.add(scoop);

  // Center racing/hood accent stripe
  const hoodStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.02, layout.hoodLen * 0.96)),
    accentMat
  );
  hoodStripe.position.set(0, layout.hoodY + 0.068, layout.hoodZ + 0.12);
  hoodStripe.rotation.x = 0.09;
  group.add(hoodStripe);

  // 1. Sculpted dashboard main shell + top glare pad
  const hw = layout.width * 0.5;
  const dashBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(layout.width, 0.28, 0.42)),
    dashMat
  );
  dashBody.position.set(0, -0.1, -0.06);
  group.add(dashBody);

  const dashPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(layout.width * 0.98, 0.045, 0.48)),
    dashMat
  );
  dashPad.position.set(0, 0.045, -0.09);
  dashPad.rotation.x = 0.08;
  group.add(dashPad);

  // Stitched accent trim stripe across dashboard
  const stitch = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(layout.width * 0.92, 0.018, 0.025)),
    accentMat
  );
  stitch.position.set(0, -0.02, 0.155);
  group.add(stitch);

  // Side air vents
  [-hw + 0.18, hw - 0.18].forEach((vx) => {
    const vent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.075, 0.03)), trimMat);
    vent.position.set(vx, -0.03, 0.15);
    group.add(vent);
  });

  // Passenger grab bar for Rock Crawler
  if (layout.grabBar) {
    const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8)), metalMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0.42, -0.01, 0.2);
    group.add(bar);
    [-0.22, 0.22].forEach((ox) => {
      const mount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.035, 0.07)), trimMat);
      mount.position.set(0.42 + ox, -0.01, 0.165);
      group.add(mount);
    });
  }

  // Optional rally shift light bar perched on top of cluster cowl
  const shiftLightMat = layout.shiftLight
    ? trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
        })
      )
    : null;
  if (layout.shiftLight && shiftLightMat) {
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.022, 0.03)), shiftLightMat);
    bar.position.set(0, 0.275, 0.06);
    group.add(bar);
  }

  // 2. Sculpted instrument cluster bezel hood & live CanvasTexture display
  // Recessed rear housing sits well behind the tilted screen plane so zero Z-clipping occurs
  const binnacleBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.62, 0.24, 0.12)),
    dashMat
  );
  binnacleBack.position.set(0, 0.145, -0.05);
  group.add(binnacleBack);

  const binnacleTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.62, 0.028, 0.16)),
    dashMat
  );
  binnacleTop.position.set(0, 0.258, 0.02);
  binnacleTop.rotation.x = 0.06;
  group.add(binnacleTop);

  [-0.296, 0.296].forEach((cx) => {
    const cheek = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.22, 0.14)), dashMat);
    cheek.position.set(cx, 0.145, 0.015);
    group.add(cheek);
  });

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const dashTex = new THREE.CanvasTexture(canvas);
  dashTex.colorSpace = THREE.SRGBColorSpace;
  dashTex.anisotropy = 4;

  const screenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: dashTex,
    })
  );
  const screenMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.55, 0.205)), screenMat);
  screenMesh.position.set(0, 0.145, 0.052);
  screenMesh.rotation.x = -0.1;
  group.add(screenMesh);

  // 3. Steering column + animated rotating 3-spoke steering wheel
  const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.054, 0.28, 12)), trimMat);
  col.rotation.x = Math.PI / 2 - 0.24;
  col.position.set(0, -0.11, 0.22);
  group.add(col);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, -0.078, 0.35);
  steeringWheel.rotation.x = -0.24;

  const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.172, 0.021, 10, 28)), wheelGripMat);
  steeringWheel.add(rim);

  // Top-center motorsport alignment marker
  const topMarker = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.172, 0.023, 8, 8, 0.24)), accentMat);
  topMarker.rotation.z = Math.PI * 0.5 - 0.12;
  steeringWheel.add(topMarker);

  // Center horn hub
  const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.066, 0.036, 16)), trimMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheel.add(hub);

  const emblem = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.024, 14)), accentMat);
  emblem.position.z = 0.02;
  steeringWheel.add(emblem);

  // 3 spokes
  const spokeH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.038, 0.02)), metalMat);
  spokeH.position.y = -0.015;
  steeringWheel.add(spokeH);

  const spokeV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.16, 0.02)), metalMat);
  spokeV.position.y = -0.095;
  steeringWheel.add(spokeV);

  group.add(steeringWheel);

  // 4. Subtle A-pillar framing (wide apart so road visibility stays panoramic)
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.042, layout.pillarHeight, 8));
  [-1, 1].forEach((side) => {
    const pil = new THREE.Mesh(pillarGeo, layout.rollTube ? metalMat : dashMat);
    pil.position.set(side * (hw - 0.03), layout.pillarTopY * 0.52, -0.08);
    pil.rotation.z = side * 0.14;
    pil.rotation.x = -0.32;
    group.add(pil);
  });

  // Top roof visor strip (subtle framing at top edge)
  const visor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(layout.width * 1.02, 0.05, 0.12)),
    layout.rollTube ? metalMat : dashMat
  );
  visor.position.set(0, layout.pillarTopY + 0.06, 0.08);
  group.add(visor);

  // 5. Interior windshield wiper blades along bottom cowl edge
  const wiperPivots: THREE.Group[] = [];
  const wiperArmGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.014, 0.014));
  const wiperBladeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.018, 0.02));
  [-0.36, 0.24].forEach((wx) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.075, -0.33);
    pivot.rotation.z = -0.12;
    const arm = new THREE.Mesh(wiperArmGeo, wheelGripMat);
    arm.position.set(0.21, 0, 0);
    pivot.add(arm);
    const blade = new THREE.Mesh(wiperBladeGeo, trimMat);
    blade.position.set(0.27, 0.01, -0.01);
    pivot.add(blade);
    group.add(pivot);
    wiperPivots.push(pivot);
  });

  let lastDrawTime = -10;
  let currentAccent = initialAccentHex;

  const drawCluster = (t: CockpitTelemetry) => {
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, 512, 192);

    // Subtle bezel border
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 184);

    // RPM progress bar across top
    const maxRpm = 7500;
    const ratio = Math.max(0, Math.min(1, t.rpm / maxRpm));
    ctx.fillStyle = '#16202a';
    ctx.fillRect(28, 18, 456, 22);
    const segments = 24;
    const activeSegs = Math.round(ratio * segments);
    for (let i = 0; i < segments; i++) {
      const sx = 32 + i * 18.8;
      if (i < activeSegs) {
        ctx.fillStyle = i >= 20 ? '#ef4444' : i >= 15 ? '#f59e0b' : '#10b981';
      } else {
        ctx.fillStyle = '#1e293b';
      }
      ctx.fillRect(sx, 22, 14, 14);
    }

    // Left Turn Signal Arrow
    ctx.fillStyle =
      t.lights.turnSignal === 'left' && t.lights.blinkOn ? '#22c55e' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(42, 108);
    ctx.lineTo(74, 86);
    ctx.lineTo(74, 130);
    ctx.closePath();
    ctx.fill();

    // Right Turn Signal Arrow
    ctx.fillStyle =
      t.lights.turnSignal === 'right' && t.lights.blinkOn ? '#22c55e' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(470, 108);
    ctx.lineTo(438, 86);
    ctx.lineTo(438, 130);
    ctx.closePath();
    ctx.fill();

    // Center Digital Speedometer
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 74px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(Math.abs(t.speedKmh))), 240, 104);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('KM/H', 240, 152);

    // Gear badge
    const gearText = t.lights.reversing ? 'R' : t.speedKmh < 1 ? 'N' : String(t.gear);
    ctx.fillStyle = currentAccent;
    ctx.fillRect(322, 74, 58, 62);
    ctx.fillStyle = '#090d12';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(gearText, 351, 107);

    // Headlight beam icon (left lower)
    const beamColor = t.lights.headlightsOn
      ? t.lights.highBeam
        ? '#38bdf8'
        : '#4ade80'
      : '#334155';
    ctx.fillStyle = beamColor;
    ctx.beginPath();
    ctx.arc(138, 104, 13, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 3;
    [-9, 0, 9].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(144, 104 + dy);
      ctx.lineTo(158, 104 + dy + (t.lights.highBeam ? 0 : 2));
      ctx.stroke();
    });

    // Subtle Dirt / Wash bar along bottom
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(102, 166, 308, 10);
    ctx.fillStyle = t.dirtLevel > 0.08 ? t.dirtCssHex : '#10b981';
    ctx.fillRect(102, 166, Math.max(8, Math.round(308 * t.dirtLevel)), 10);

    dashTex.needsUpdate = true;
  };

  // Render initial neutral frame
  drawCluster({
    speedKmh: 0,
    rpm: 850,
    gear: 1,
    steerAngle: 0,
    lights: {
      headlightsOn: false,
      highBeam: false,
      headlightIntensity: 0.16,
      beamOpacity: 0,
      braking: false,
      reversing: false,
      turnSignal: 'off',
      blinkOn: false,
      leftSignalIntensity: 0.16,
      rightSignalIntensity: 0.16,
      taillightIntensity: 0.22,
      reverseIntensity: 0.08,
    },
    dirtLevel: 0,
    dirtCssHex: '#7c5a3c',
    wiperTimer: 0,
    elapsed: 0,
    accentHex: initialAccentHex,
  });

  // Driver eye offset in chassisGroup local space (clear view of full cluster + hood + road)
  const eyeLocalOffset = new THREE.Vector3(0, layout.rootY + 0.36, layout.rootZ + 0.78);

  return {
    group,
    eyeLocalOffset,
    setVisible: (visible: boolean) => {
      group.visible = visible;
    },
    setAccentColor: (hex: string) => {
      currentAccent = hex;
      accentMat.color.set(hex);
    },
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    update: (t: CockpitTelemetry) => {
      if (!group.visible) return;
      // Rotate steering wheel naturally opposite to visual yaw offset (left steer = CCW)
      steeringWheel.rotation.z = t.steerAngle * 1.95;

      // Sweep wipers cleanly when active
      const wiperAngle = computeWiperSweepAngle(t.elapsed, t.wiperTimer);
      for (let i = 0; i < wiperPivots.length; i++) {
        wiperPivots[i].rotation.z = wiperAngle;
      }

      // Optional rally RPM shift light bar
      if (shiftLightMat) {
        const ratio = t.rpm / 7500;
        shiftLightMat.color.setHex(
          ratio > 0.85 ? 0xef4444 : ratio > 0.68 ? 0xf59e0b : 0x22c55e
        );
      }

      // Throttle CanvasTexture redraw to ~12 Hz so CPU stays ice cold
      if (t.elapsed - lastDrawTime >= 0.08 || lastDrawTime < 0) {
        lastDrawTime = t.elapsed;
        drawCluster(t);
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      dashTex.dispose();
    },
  };
}
