import * as THREE from 'three';
import { EMOTE_OPTIONS, type EmoteId, type RoofTopperId } from './types';

export interface RoofTopperRig {
  group: THREE.Group;
  update: (elapsed: number, speed: number) => void;
  dispose: () => void;
}

export function buildRoofTopper(topper: RoofTopperId): RoofTopperRig {
  const group = new THREE.Group();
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

  let updateFn = (_elapsed: number, _speed: number) => {};

  if (topper === 'crown') {
    const goldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.72,
        roughness: 0.24,
        emissive: 0x713f12,
        emissiveIntensity: 0.25,
      })
    );
    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.54, 0.46, 0.28, 12)),
      goldMat
    );
    band.position.y = 0.14;
    band.castShadow = true;
    group.add(band);

    const gemColors = [0xef4444, 0x38bdf8, 0x22c55e, 0xf472b6, 0x38bdf8, 0xef4444];
    const pointGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.46, 6));
    const gemGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 8));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const px = Math.cos(ang) * 0.42;
      const pz = Math.sin(ang) * 0.42;
      const spike = new THREE.Mesh(pointGeo, goldMat);
      spike.position.set(px, 0.44, pz);
      spike.rotation.z = -Math.cos(ang) * 0.2;
      spike.rotation.x = Math.sin(ang) * 0.2;
      spike.castShadow = true;
      group.add(spike);

      const gemMat = trackMat(
        new THREE.MeshBasicMaterial({ color: gemColors[i % gemColors.length], toneMapped: false })
      );
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(Math.cos(ang) * 0.49, 0.16, Math.sin(ang) * 0.49);
      group.add(gem);
    }

    updateFn = (elapsed) => {
      group.rotation.y = elapsed * 0.85;
    };
  } else if (topper === 'flag') {
    const poleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })
    );
    const base = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.12, 10)),
      poleMat
    );
    base.position.y = 0.06;
    group.add(base);

    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 1.85, 8)),
      poleMat
    );
    pole.position.y = 0.96;
    pole.castShadow = true;
    group.add(pole);

    const tip = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.075, 10, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.25 }))
    );
    tip.position.y = 1.9;
    group.add(tip);

    // Bright red/white checkered pennant waving behind the vehicle (+Z)
    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 128;
    flagCanvas.height = 64;
    const fCtx = flagCanvas.getContext('2d');
    if (fCtx) {
      fCtx.fillStyle = '#ef4444';
      fCtx.fillRect(0, 0, 128, 64);
      fCtx.fillStyle = '#f8fafc';
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if ((x + y) % 2 === 0) {
            fCtx.fillRect(x * 16, y * 16, 16, 16);
          }
        }
      }
      fCtx.fillStyle = '#facc15';
      fCtx.beginPath();
      fCtx.moveTo(64, 0);
      fCtx.lineTo(128, 32);
      fCtx.lineTo(64, 64);
      fCtx.closePath();
      fCtx.fill();
    }
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    const flagGeo = trackGeo(new THREE.PlaneGeometry(1.12, 0.56, 6, 1));
    flagGeo.translate(0.56, 0, 0);
    flagGeo.rotateY(-Math.PI / 2); // Extend backward toward +Z
    const flagMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: flagTex,
        side: THREE.DoubleSide,
        roughness: 0.6,
      })
    );
    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(0, 1.54, 0);
    flagMesh.castShadow = true;
    group.add(flagMesh);

    const posAttr = flagGeo.attributes.position;
    const baseX = new Float32Array(posAttr.count);
    const baseZ = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      baseX[i] = posAttr.getX(i);
      baseZ[i] = posAttr.getZ(i);
    }

    updateFn = (elapsed, speed) => {
      const windAmp = 0.08 + Math.min(0.16, Math.abs(speed) * 0.006);
      const windFreq = 6.5 + Math.min(10, Math.abs(speed) * 0.35);
      for (let i = 0; i < posAttr.count; i++) {
        const dist = baseZ[i] / 1.12;
        posAttr.setX(i, baseX[i] + Math.sin(elapsed * windFreq - dist * 4.2) * windAmp * dist);
      }
      posAttr.needsUpdate = true;
      pole.rotation.x = Math.min(0.28, Math.abs(speed) * 0.008);
    };

    const origDispose = () => {
      flagTex.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    };
    return { group, update: updateFn, dispose: origDispose };
  } else if (topper === 'siren') {
    const barMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.45 })
    );
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.14, 0.44)), barMat);
    bar.position.y = 0.07;
    bar.castShadow = true;
    group.add(bar);

    const redMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xff2b2b, toneMapped: false })
    );
    const blueMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x2563eb, toneMapped: false })
    );
    const domeGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.24, 0.36));
    const redDome = new THREE.Mesh(domeGeo, redMat);
    redDome.position.set(-0.42, 0.24, 0);
    group.add(redDome);
    const blueDome = new THREE.Mesh(domeGeo, blueMat);
    blueDome.position.set(0.42, 0.24, 0);
    group.add(blueDome);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.26, 0.38)), barMat);
    cap.position.set(0, 0.24, 0);
    group.add(cap);

    updateFn = (elapsed) => {
      const flash = Math.sin(elapsed * 14) > 0;
      redMat.color.setHex(flash ? 0xff3b30 : 0x5f1515);
      blueMat.color.setHex(flash ? 0x13265e : 0x38bdf8);
    };
  }

  return {
    group,
    update: updateFn,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export function createEmoteBubble(emote: EmoteId): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  mat: THREE.SpriteMaterial;
} {
  const option = EMOTE_OPTIONS.find((e) => e.id === emote) ?? EMOTE_OPTIONS[0];
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 160, 160);
    // Crisp speech bubble backing
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(80, 72, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small tail triangle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.moveTo(64, 118);
    ctx.lineTo(80, 148);
    ctx.lineTo(96, 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cover inner seam line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fillRect(62, 108, 36, 18);

    ctx.font = '72px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(option.emoji, 80, 76);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 2.8, 1);
  sprite.renderOrder = 30;
  return { sprite, texture, mat };
}

export function createSoccerBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);

    // Classic playful black pentagon panels + vibrant amber/cyan seam stripes
    ctx.fillStyle = '#111827';
    const spots = [
      [64, 64],
      [192, 64],
      [320, 64],
      [448, 64],
      [0, 192],
      [128, 192],
      [256, 192],
      [384, 192],
      [512, 192],
      [256, 128],
    ];
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    spots.forEach(([cx, cy], idx) => {
      ctx.fillStyle = idx % 3 === 0 ? '#0f172a' : idx % 3 === 1 ? '#f59e0b' : '#0ea5e9';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const r = 34;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
