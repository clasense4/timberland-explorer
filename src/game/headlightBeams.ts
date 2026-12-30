import * as THREE from 'three';
import type { VehicleLightOutput } from './vehicleRealism';

export interface HeadlightBeamRig {
  group: THREE.Group;
  setLightOutput: (state: VehicleLightOutput, nightBoost: boolean) => void;
  setSpread: (halfWidth: number, y: number, zFront: number) => void;
  dispose: () => void;
}

function createBeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 256);

  // Longitudinal fade from bright lamp origin (bottom) to feathered soft horizon edge (top)
  const vGrad = ctx.createLinearGradient(0, 256, 0, 0);
  vGrad.addColorStop(0.0, 'rgba(255, 248, 224, 0.95)');
  vGrad.addColorStop(0.18, 'rgba(255, 244, 210, 0.58)');
  vGrad.addColorStop(0.55, 'rgba(255, 240, 196, 0.22)');
  vGrad.addColorStop(1.0, 'rgba(255, 240, 196, 0.0)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(52, 256);
  ctx.lineTo(76, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft lateral vignette so edges never read as hard triangles
  const hGrad = ctx.createRadialGradient(64, 248, 6, 64, 150, 96);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  hGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.72)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Ultra-lightweight dual volumetric beam cones + single non-shadow SpotLight
 * attached to the player vehicle. Costs zero extra render passes and stays crisp at high FPS.
 */
export function createHeadlightBeamRig(isSoftwareGl: boolean): HeadlightBeamRig {
  const group = new THREE.Group();
  const tex = createBeamGradientTexture();

  // Horizontal ground-angled beam cone planes (oriented forward along -Z)
  const coneGeo = new THREE.PlaneGeometry(4.4, 13.5);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, -6.75);

  const sideGeo = new THREE.PlaneGeometry(2.6, 10.5);
  sideGeo.rotateX(-Math.PI / 2);
  sideGeo.rotateZ(Math.PI / 2);
  sideGeo.translate(0, 0, -5.25);

  const beamMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: 0xfff5d6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const leftCone = new THREE.Group();
  const rightCone = new THREE.Group();

  const lh = new THREE.Mesh(coneGeo, beamMat);
  lh.rotation.x = -0.14;
  leftCone.add(lh);
  const lv = new THREE.Mesh(sideGeo, beamMat);
  lv.rotation.x = -0.11;
  leftCone.add(lv);

  const rh = new THREE.Mesh(coneGeo, beamMat);
  rh.rotation.x = -0.14;
  rightCone.add(rh);
  const rv = new THREE.Mesh(sideGeo, beamMat);
  rv.rotation.x = -0.11;
  rightCone.add(rv);

  leftCone.visible = false;
  rightCone.visible = false;
  group.add(leftCone, rightCone);

  // Single non-shadow SpotLight illuminates terrain, trees, rocks, and props smoothly on GPU
  let spot: THREE.SpotLight | null = null;
  let spotTarget: THREE.Object3D | null = null;
  if (!isSoftwareGl) {
    spot = new THREE.SpotLight(0xfff1cf, 0, 52, Math.PI * 0.24, 0.62, 1.35);
    spot.castShadow = false;
    spot.position.set(0, 1.8, -2.1);
    spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -0.4, -18);
    group.add(spot);
    group.add(spotTarget);
    spot.target = spotTarget;
  }

  const setSpread = (halfWidth: number, y: number, zFront: number) => {
    leftCone.position.set(-halfWidth, y, zFront);
    rightCone.position.set(halfWidth, y, zFront);
    if (spot && spotTarget) {
      spot.position.set(0, y + 0.15, zFront + 0.1);
      spotTarget.position.set(0, -0.35, zFront - 18);
    }
  };

  const setLightOutput = (state: VehicleLightOutput, nightBoost: boolean) => {
    const show = state.headlightsOn && state.beamOpacity > 0.005;
    leftCone.visible = show;
    rightCone.visible = show;
    if (show) {
      const highScale = state.highBeam ? 1.24 : 0.92;
      beamMat.opacity = Math.min(0.52, state.beamOpacity * (nightBoost ? 1.95 : 1.15));
      leftCone.scale.set(state.highBeam ? 1.14 : 0.96, 1, highScale);
      rightCone.scale.set(state.highBeam ? 1.14 : 0.96, 1, highScale);
    }
    if (spot) {
      spot.intensity = show ? (nightBoost ? (state.highBeam ? 48 : 30) : 16) : 0;
      spot.distance = state.highBeam ? 60 : 42;
      spot.angle = state.highBeam ? Math.PI * 0.27 : Math.PI * 0.22;
    }
  };

  return {
    group,
    setLightOutput,
    setSpread,
    dispose: () => {
      coneGeo.dispose();
      sideGeo.dispose();
      beamMat.dispose();
      tex.dispose();
    },
  };
}
