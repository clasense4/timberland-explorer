import * as THREE from 'three';

/**
 * Shared real-time optics uniforms updated once per frame from the active
 * directional sun light, hemisphere sky fill, camera, and elapsed clock.
 *
 * All shader extensions preserve `#include <common>`, `#include <project_vertex>`,
 * and `#include <opaque_fragment>` so multiple effects (SSS + Fresnel Rim +
 * Caustics + Planar Reflections) compose cleanly in any order.
 */
export const opticsGlobalUniforms = {
  uOpticsTime: { value: 0 },
  uOpticsWaterLevel: { value: -0.45 },
  uOpticsSunDirView: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
  uOpticsSunColor: { value: new THREE.Color(0xfff4d8) },
  uOpticsSkyColor: { value: new THREE.Color(0x87ceeb) },
  uOpticsSunStrength: { value: 1.0 },
  uReflTexture: { value: null as THREE.Texture | null },
  uReflTextureMatrix: { value: new THREE.Matrix4() },
  uReflEnabled: { value: 0.0 },
  uRimEnabled: { value: 1.0 },
  uCausticsEnabled: { value: 1.0 },
};

export function setFresnelRimEnabled(enabled: boolean): void {
  opticsGlobalUniforms.uRimEnabled.value = enabled ? 1.0 : 0.0;
}

export function setWaterCausticsEnabled(enabled: boolean): void {
  opticsGlobalUniforms.uCausticsEnabled.value = enabled ? 1.0 : 0.0;
}

const _sunDirWorld = new THREE.Vector3();
const _sunDirView = new THREE.Vector3();

/**
 * Updates shared optics uniforms once per frame after positioning sun & camera.
 */
export function updateOpticsLighting(
  sunLight: THREE.DirectionalLight,
  hemiLight: THREE.HemisphereLight,
  camera: THREE.Camera,
  elapsed: number,
  waterLevel: number,
  isNight: boolean
): void {
  camera.updateMatrixWorld();
  _sunDirWorld.subVectors(sunLight.position, sunLight.target.position);
  if (_sunDirWorld.lengthSq() < 1e-6) {
    _sunDirWorld.set(0.45, 0.72, 0.52);
  } else {
    _sunDirWorld.normalize();
  }
  _sunDirView.copy(_sunDirWorld).transformDirection(camera.matrixWorldInverse);

  opticsGlobalUniforms.uOpticsTime.value = elapsed;
  opticsGlobalUniforms.uOpticsWaterLevel.value = waterLevel;
  opticsGlobalUniforms.uOpticsSunDirView.value.copy(_sunDirView);
  opticsGlobalUniforms.uOpticsSunColor.value.copy(sunLight.color);
  opticsGlobalUniforms.uOpticsSkyColor.value.copy(hemiLight.color);

  const rawStrength = THREE.MathUtils.clamp(sunLight.intensity / 2.2, 0.0, 1.35);
  opticsGlobalUniforms.uOpticsSunStrength.value = isNight ? Math.max(0.28, rawStrength * 0.45) : rawStrength;
}

/**
 * Helper to chain `onBeforeCompile` and `customProgramCacheKey` safely.
 */
function chainCompile<T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(
  material: T,
  cacheTag: string,
  patch: (shader: THREE.WebGLProgramParametersWithUniforms) => void
): T {
  const prevCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : () => '';
  material.customProgramCacheKey = () => `${prevCacheKey()}|${cacheTag}`;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    patch(shader);
  };
  material.needsUpdate = true;
  return material;
}

function injectUniqueCommon(glsl: string, decls: string[]): string {
  const missing = decls.filter((line) => !glsl.includes(line.trim()));
  if (missing.length === 0) return glsl;
  return glsl.replace('#include <common>', `#include <common>\n${missing.join('\n')}`);
}

// ============================================================================
// 1. Fresnel Rim Light
// ============================================================================
export interface FresnelRimOptions {
  /** Tint blended with active sun/sky colors (default warm white). */
  color?: number | THREE.Color;
  /** Rim brightness multiplier (0.0 – 1.5). */
  intensity?: number;
  /** Grazing-angle exponent (higher = tighter, crisper silhouette edge). */
  power?: number;
  /** Blend ratio between hemisphere sky color and sun color (0 = pure sun, 1 = pure sky). */
  skyMix?: number;
  /** Unique suffix for `customProgramCacheKey`. */
  cacheKey: string;
}

export function applyFresnelRimLight<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(material: T, opts: FresnelRimOptions): T {
  const tint = opts.color !== undefined
    ? (opts.color instanceof THREE.Color ? opts.color.clone() : new THREE.Color(opts.color))
    : new THREE.Color(0xffffff);
  const intensity = opts.intensity ?? 0.55;
  const power = opts.power ?? 3.2;
  const skyMix = opts.skyMix ?? 0.35;

  return chainCompile(material, `rim_${opts.cacheKey}`, (shader) => {
    shader.uniforms.uOpticsSunDirView = opticsGlobalUniforms.uOpticsSunDirView;
    shader.uniforms.uOpticsSunColor = opticsGlobalUniforms.uOpticsSunColor;
    shader.uniforms.uOpticsSkyColor = opticsGlobalUniforms.uOpticsSkyColor;
    shader.uniforms.uOpticsSunStrength = opticsGlobalUniforms.uOpticsSunStrength;
    shader.uniforms.uRimEnabled = opticsGlobalUniforms.uRimEnabled;
    shader.uniforms.uRimTint = { value: tint };
    shader.uniforms.uRimIntensity = { value: intensity };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimSkyMix = { value: skyMix };

    shader.fragmentShader = injectUniqueCommon(shader.fragmentShader, [
      'uniform vec3 uOpticsSunDirView;',
      'uniform vec3 uOpticsSunColor;',
      'uniform vec3 uOpticsSkyColor;',
      'uniform float uOpticsSunStrength;',
      'uniform float uRimEnabled;',
      'uniform vec3 uRimTint;',
      'uniform float uRimIntensity;',
      'uniform float uRimPower;',
      'uniform float uRimSkyMix;',
    ]);

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `if ( uRimEnabled > 0.5 ) {
  vec3 rimViewDir = normalize( vViewPosition );
  vec3 rimNormal = normalize( normal );
  float rimNdotV = clamp( abs( dot( rimNormal, rimViewDir ) ), 0.0, 1.0 );
  float rimFactor = pow( 1.0 - rimNdotV, uRimPower );
  float rimSunAlign = smoothstep( -0.15, 0.92, dot( rimNormal, -normalize( uOpticsSunDirView ) ) );
  float rimWeight = min( rimFactor * ( 0.18 + 0.82 * rimSunAlign ) * uRimIntensity * uOpticsSunStrength, 0.24 );
  vec3 rimLightColor = mix( uOpticsSunColor, uOpticsSkyColor, uRimSkyMix ) * uRimTint;
  outgoingLight += rimLightColor * rimWeight;
}
#include <opaque_fragment>`
    );
  });
}

// ============================================================================
// 2. Animated Dual-Layer Water Caustics (Terrain Bed + Water Surface)
// ============================================================================
const CAUSTICS_GLSL = `
float opticsCausticCell( vec2 uv, float t ) {
  vec2 p = uv;
  vec2 i = floor( p );
  vec2 f = fract( p );
  float minDist = 1.0;
  for ( int y = -1; y <= 1; y++ ) {
    for ( int x = -1; x <= 1; x++ ) {
      vec2 nb = vec2( float( x ), float( y ) );
      vec2 h = fract( sin( vec2( dot( i + nb, vec2( 127.1, 311.7 ) ), dot( i + nb, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 );
      vec2 pt = 0.5 + 0.42 * sin( t + 6.2831 * h );
      vec2 diff = nb + pt - f;
      minDist = min( minDist, dot( diff, diff ) );
    }
  }
  return minDist;
}
float opticsCaustics( vec2 worldXZ, float t ) {
  float c1 = opticsCausticCell( worldXZ * 0.22 + vec2( t * 0.08, -t * 0.06 ), t * 1.15 );
  float c2 = opticsCausticCell( worldXZ * 0.31 + vec2( -t * 0.09, t * 0.07 ) + 3.7, t * 1.45 );
  float web = pow( clamp( min( c1, c2 ) * 1.15, 0.0, 1.0 ), 2.4 );
  return smoothstep( 0.08, 0.85, web );
}
`;

export interface CausticsOptions {
  color?: number | THREE.Color;
  intensity?: number;
  /** 'bed' projects caustics onto submerged terrain below WATER_LEVEL; 'surface' adds sparkling wave caustics. */
  mode: 'bed' | 'surface';
  cacheKey: string;
}

export function applyWaterCaustics<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(material: T, opts: CausticsOptions): T {
  const tint = opts.color !== undefined
    ? (opts.color instanceof THREE.Color ? opts.color.clone() : new THREE.Color(opts.color))
    : new THREE.Color(0x9ff7ff);
  const intensity = opts.intensity ?? (opts.mode === 'bed' ? 0.9 : 0.36);

  return chainCompile(material, `caust_${opts.mode}_${opts.cacheKey}`, (shader) => {
    shader.uniforms.uOpticsTime = opticsGlobalUniforms.uOpticsTime;
    shader.uniforms.uOpticsWaterLevel = opticsGlobalUniforms.uOpticsWaterLevel;
    shader.uniforms.uOpticsSunColor = opticsGlobalUniforms.uOpticsSunColor;
    shader.uniforms.uOpticsSunStrength = opticsGlobalUniforms.uOpticsSunStrength;
    shader.uniforms.uCausticsEnabled = opticsGlobalUniforms.uCausticsEnabled;
    shader.uniforms.uCaustTint = { value: tint };
    shader.uniforms.uCaustIntensity = { value: intensity };

    shader.vertexShader = injectUniqueCommon(shader.vertexShader, [
      'varying vec3 vOpticsWorldPos;',
      'varying vec3 vOpticsWorldNormal;',
    ]);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vec4 opticsWp = modelMatrix * vec4( transformed, 1.0 );
vOpticsWorldPos = opticsWp.xyz;
vOpticsWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
    );

    shader.fragmentShader = injectUniqueCommon(shader.fragmentShader, [
      'uniform float uOpticsTime;',
      'uniform float uOpticsWaterLevel;',
      'uniform vec3 uOpticsSunColor;',
      'uniform float uOpticsSunStrength;',
      'uniform float uCausticsEnabled;',
      'uniform vec3 uCaustTint;',
      'uniform float uCaustIntensity;',
      'varying vec3 vOpticsWorldPos;',
      'varying vec3 vOpticsWorldNormal;',
    ]);
    if (!shader.fragmentShader.includes('float opticsCaustics(')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>\n${CAUSTICS_GLSL}`
      );
    }

    const fragPatch =
      opts.mode === 'bed'
        ? `if ( uCausticsEnabled > 0.5 ) {
  float caustDepth = uOpticsWaterLevel - vOpticsWorldPos.y;
  if ( caustDepth > -0.04 && caustDepth < 3.6 ) {
    float caustShallow = smoothstep( -0.04, 0.22, caustDepth ) * ( 1.0 - smoothstep( 1.2, 3.6, caustDepth ) );
    float caustUp = smoothstep( 0.2, 0.85, vOpticsWorldNormal.y );
    float caustVal = opticsCaustics( vOpticsWorldPos.xz, uOpticsTime );
    outgoingLight += uCaustTint * uOpticsSunColor * ( caustVal * caustShallow * caustUp * uCaustIntensity * uOpticsSunStrength );
  }
}
#include <opaque_fragment>`
        : `if ( uCausticsEnabled > 0.5 ) {
  float surfCaust = opticsCaustics( vOpticsWorldPos.xz + normal.xy * 2.2, uOpticsTime * 1.25 );
  float surfView = clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 );
  outgoingLight += uCaustTint * uOpticsSunColor * ( surfCaust * ( 0.45 + 0.55 * surfView ) * uCaustIntensity * uOpticsSunStrength );
}
#include <opaque_fragment>`;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      fragPatch
    );
  });
}

// ============================================================================
// 3. Planar Water Reflections (Half-Res Mirror RenderTarget + Oblique Clip)
// ============================================================================
export function applyPlanarWaterReflection<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(material: T, reflectivity = 0.72): T {
  return chainCompile(material, 'planar_refl', (shader) => {
    shader.uniforms.uReflTexture = opticsGlobalUniforms.uReflTexture;
    shader.uniforms.uReflTextureMatrix = opticsGlobalUniforms.uReflTextureMatrix;
    shader.uniforms.uReflEnabled = opticsGlobalUniforms.uReflEnabled;
    shader.uniforms.uReflStrength = { value: reflectivity };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform mat4 uReflTextureMatrix;
varying vec4 vReflCoord;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vReflCoord = uReflTextureMatrix * ( modelMatrix * vec4( transformed, 1.0 ) );`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform sampler2D uReflTexture;
uniform float uReflEnabled;
uniform float uReflStrength;
varying vec4 vReflCoord;`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `if ( uReflEnabled > 0.5 && vReflCoord.w > 0.001 ) {
  vec2 reflUv = vReflCoord.xy / vReflCoord.w;
  vec2 reflDistort = clamp( normal.xy * 0.038, vec2( -0.035 ), vec2( 0.035 ) );
  reflUv = clamp( reflUv + reflDistort, vec2( 0.002 ), vec2( 0.998 ) );
  vec3 reflSample = texture2D( uReflTexture, reflUv ).rgb;
  float reflNdotV = clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 );
  float reflFresnel = 0.14 + 0.86 * pow( 1.0 - reflNdotV, 3.4 );
  float reflBlend = clamp( reflFresnel * uReflStrength, 0.0, 0.85 );
  outgoingLight = mix( outgoingLight, reflSample, reflBlend );
}
#include <opaque_fragment>`
    );
  });
}

export class PlanarReflectionRig {
  private target: THREE.WebGLRenderTarget;
  private virtualCamera = new THREE.PerspectiveCamera();
  private clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private planeNormal = new THREE.Vector3(0, 1, 0);
  private reflectorPos = new THREE.Vector3();
  private viewVec = new THREE.Vector3();
  private lookAtPos = new THREE.Vector3();
  private targetVec = new THREE.Vector3();
  private rotMatrix = new THREE.Matrix4();
  private textureMatrix = new THREE.Matrix4();
  private prevClipPlanes: THREE.Plane[] = [];

  constructor(width: number, height: number) {
    const rw = Math.max(256, Math.min(512, Math.floor(width * 0.5)));
    const rh = Math.max(256, Math.min(512, Math.floor(height * 0.5)));
    this.target = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    opticsGlobalUniforms.uReflTexture.value = this.target.texture;
  }

  public resize(width: number, height: number): void {
    const rw = Math.max(256, Math.min(512, Math.floor(width * 0.5)));
    const rh = Math.max(256, Math.min(512, Math.floor(height * 0.5)));
    if (this.target.width !== rw || this.target.height !== rh) {
      this.target.setSize(rw, rh);
    }
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    waterMesh: THREE.Mesh,
    waterY: number,
    hideList?: THREE.Object3D[]
  ): void {
    if (!waterMesh.visible || camera.position.y <= waterY + 0.12) {
      opticsGlobalUniforms.uReflEnabled.value = 0.0;
      return;
    }

    // Build mirrored virtual camera across horizontal plane y = waterY
    this.reflectorPos.set(0, waterY, 0);
    this.viewVec.subVectors(this.reflectorPos, camera.position);
    this.viewVec.reflect(this.planeNormal).negate().add(this.reflectorPos);

    this.rotMatrix.extractRotation(camera.matrixWorld);
    this.lookAtPos.set(0, 0, -1).applyMatrix4(this.rotMatrix).add(camera.position);
    this.targetVec.subVectors(this.reflectorPos, this.lookAtPos);
    this.targetVec.reflect(this.planeNormal).negate().add(this.reflectorPos);

    this.virtualCamera.position.copy(this.viewVec);
    this.virtualCamera.up.set(0, 1, 0).applyMatrix4(this.rotMatrix).reflect(this.planeNormal);
    this.virtualCamera.lookAt(this.targetVec);
    this.virtualCamera.fov = camera.fov;
    this.virtualCamera.aspect = camera.aspect;
    this.virtualCamera.near = camera.near;
    this.virtualCamera.far = camera.far;
    this.virtualCamera.updateMatrixWorld();
    this.virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Build projective UV matrix (NDC [-1,1] -> UV [0,1])
    this.textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.textureMatrix.multiply(this.virtualCamera.projectionMatrix);
    this.textureMatrix.multiply(this.virtualCamera.matrixWorldInverse);
    opticsGlobalUniforms.uReflTextureMatrix.value.copy(this.textureMatrix);
    opticsGlobalUniforms.uReflTexture.value = this.target.texture;

    // Clip everything below the water plane so submerged banks never corrupt mirror
    this.clipPlane.set(this.planeNormal, -waterY + 0.06);

    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevToneMapping = renderer.toneMapping;
    const prevLocalClip = renderer.localClippingEnabled;
    this.prevClipPlanes = renderer.clippingPlanes;

    const prevHidden: { obj: THREE.Object3D; vis: boolean }[] = [];
    const hide = (o: THREE.Object3D) => {
      prevHidden.push({ obj: o, vis: o.visible });
      o.visible = false;
    };
    hide(waterMesh);
    if (hideList) {
      for (let i = 0; i < hideList.length; i++) hide(hideList[i]);
    }

    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.localClippingEnabled = false;
    renderer.clippingPlanes = [this.clipPlane];
    renderer.setRenderTarget(this.target);
    renderer.clear(true, true, false);
    renderer.render(scene, this.virtualCamera);

    // Restore renderer & visibility state immediately
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = this.prevClipPlanes;
    renderer.localClippingEnabled = prevLocalClip;
    renderer.toneMapping = prevToneMapping;
    renderer.shadowMap.autoUpdate = prevShadowAuto;

    for (let i = 0; i < prevHidden.length; i++) {
      prevHidden[i].obj.visible = prevHidden[i].vis;
    }

    opticsGlobalUniforms.uReflEnabled.value = 1.0;
  }

  public dispose(): void {
    opticsGlobalUniforms.uReflEnabled.value = 0.0;
    opticsGlobalUniforms.uReflTexture.value = null;
    this.target.dispose();
  }
}
