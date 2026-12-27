import * as THREE from 'three';

/**
 * Shared real-time Subsurface Scattering (SSS) uniforms updated once per frame
 * from the active directional sun light and camera.
 *
 * Uses Three.js view-space normals and `vViewPosition` inside `onBeforeCompile`
 * so the effect works seamlessly with `InstancedMesh`, `DoubleSide`, `normalMap`,
 * `alphaTest` foliage cutouts, and standard PBR shadows/fog without extra varyings.
 */
export interface SSSGlobalUniforms {
  uSssSunDirView: { value: THREE.Vector3 };
  uSssSunColor: { value: THREE.Color };
  uSssSunStrength: { value: number };
  uSssEnabled: { value: number };
}

export const sssGlobalUniforms: SSSGlobalUniforms = {
  uSssSunDirView: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
  uSssSunColor: { value: new THREE.Color(0xfff4d8) },
  uSssSunStrength: { value: 1.0 },
  uSssEnabled: { value: 1.0 },
};

export function setSSSEnabled(enabled: boolean): void {
  sssGlobalUniforms.uSssEnabled.value = enabled ? 1.0 : 0.0;
}

const _sunDirWorld = new THREE.Vector3();
const _sunDirView = new THREE.Vector3();

/**
 * Syncs global subsurface scattering uniforms to the active sun light & camera.
 * Call once per frame after positioning the sun light and camera.
 */
export function updateSSSLighting(
  sunLight: THREE.DirectionalLight,
  camera: THREE.Camera,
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
  sssGlobalUniforms.uSssSunDirView.value.copy(_sunDirView);
  sssGlobalUniforms.uSssSunColor.value.copy(sunLight.color);

  const rawStrength = THREE.MathUtils.clamp(sunLight.intensity / 2.2, 0.0, 1.3);
  sssGlobalUniforms.uSssSunStrength.value = isNight ? rawStrength * 0.22 : rawStrength;
}

export interface SSSOptions {
  /** Scatter tint color (multiplied by surface albedo when `useAlbedo` is true). */
  color: number | THREE.Color;
  /** Overall scatter strength (0.0 – 1.5). */
  intensity?: number;
  /** How strongly surface normals distort the backlit transmission vector. */
  distortion?: number;
  /** Specular sharpness of the backlit sun glow lobe (lower = broader). */
  power?: number;
  /** Wrap-diffuse terminator lift so shaded backsides glow softly. */
  wrap?: number;
  /** Subtle ambient translucency bleed at oblique angles. */
  ambient?: number;
  /** Multiply scatter tint by fragment albedo / instance color. */
  useAlbedo?: boolean;
  /** Unique suffix for `customProgramCacheKey` to avoid WebGL shader collisions. */
  cacheKey: string;
}

/**
 * Extends a `MeshStandardMaterial` or `MeshPhysicalMaterial` with fast,
 * view-dependent translucent subsurface scattering (Barre-Brisebois approximation).
 */
export function applySubsurfaceScattering<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(material: T, opts: SSSOptions): T {
  const tint = opts.color instanceof THREE.Color ? opts.color.clone() : new THREE.Color(opts.color);
  const intensity = opts.intensity ?? 0.8;
  const distortion = opts.distortion ?? 0.42;
  const power = opts.power ?? 3.0;
  const wrap = opts.wrap ?? 0.6;
  const ambient = opts.ambient ?? 0.16;
  const useAlbedo = opts.useAlbedo ?? true;

  const prevCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : () => '';

  material.customProgramCacheKey = () =>
    `${prevCacheKey()}|sss_${opts.cacheKey}_${useAlbedo ? 'alb' : 'abs'}`;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uSssSunDirView = sssGlobalUniforms.uSssSunDirView;
    shader.uniforms.uSssSunColor = sssGlobalUniforms.uSssSunColor;
    shader.uniforms.uSssSunStrength = sssGlobalUniforms.uSssSunStrength;
    shader.uniforms.uSssEnabled = sssGlobalUniforms.uSssEnabled;
    shader.uniforms.uSssTint = { value: tint };
    shader.uniforms.uSssIntensity = { value: intensity };
    shader.uniforms.uSssDistortion = { value: distortion };
    shader.uniforms.uSssPower = { value: power };
    shader.uniforms.uSssWrap = { value: wrap };
    shader.uniforms.uSssAmbient = { value: ambient };

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uSssSunDirView;
uniform vec3 uSssSunColor;
uniform float uSssSunStrength;
uniform float uSssEnabled;
uniform vec3 uSssTint;
uniform float uSssIntensity;
uniform float uSssDistortion;
uniform float uSssPower;
uniform float uSssWrap;
uniform float uSssAmbient;`
    );

    const sssBlock = `
if ( uSssEnabled > 0.5 ) {
  vec3 sssViewDir = normalize( vViewPosition );
  vec3 sssNormal = normalize( normal );
  vec3 sssLightDir = normalize( uSssSunDirView );
  vec3 sssHalfBack = normalize( sssLightDir + sssNormal * uSssDistortion );
  float sssBack = pow( clamp( dot( sssViewDir, -sssHalfBack ), 0.0, 1.0 ), uSssPower );
  float sssWrapTerm = clamp( ( -dot( sssNormal, sssLightDir ) + uSssWrap ) / ( 1.0 + uSssWrap ), 0.0, 1.0 );
  float sssTotal = min( ( sssBack * 0.62 + sssWrapTerm * 0.14 + uSssAmbient * 0.05 ) * uSssIntensity * uSssSunStrength, 0.36 );
  vec3 sssBase = ${useAlbedo ? 'diffuseColor.rgb * uSssTint' : 'uSssTint'};
  outgoingLight += sssBase * uSssSunColor * sssTotal;
}
#include <opaque_fragment>`;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      sssBlock
    );
  };

  material.needsUpdate = true;
  return material;
}
