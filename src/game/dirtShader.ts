import * as THREE from 'three';

/**
 * Shared GPU uniforms for player vehicle biome-matched dirt, mud, dust & frost buildup.
 * Updating these 3 uniforms per frame costs zero allocations and zero extra render passes.
 */
export const vehicleDirtUniforms = {
  uDirtAmount: { value: 0.0 },
  uDirtColor: { value: new THREE.Color(0x4b3624) },
  uDirtWetness: { value: 0.0 },
};

export interface BiomeDirtShaderOptions {
  /** Local object Y where heavy lower splatter starts (full coating below this height). */
  heightStart?: number;
  /** Local object Y where splatter fades out cleanly. */
  heightEnd?: number;
  /** Maximum blend strength (0..1) so paint underneath still reads realistically. */
  maxStrength?: number;
  /** Set true on rubber tires to coat treads heavily across full wheel radius. */
  fullHeight?: boolean;
  /** Unique shader program cache suffix. */
  cacheKey: string;
}

/**
 * Chains a lightweight bottom-up procedural dirt/mud/frost overlay onto any
 * MeshStandardMaterial or MeshPhysicalMaterial without clobbering existing
 * `onBeforeCompile` hooks (such as `applyFresnelRimLight`).
 */
export function applyBiomeDirtShader<
  T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
>(material: T, opts: BiomeDirtShaderOptions): T {
  const heightStart = opts.heightStart ?? 0.9;
  const heightEnd = opts.heightEnd ?? 2.35;
  const maxStrength = opts.maxStrength ?? 0.78;
  const fullHeight = opts.fullHeight ? 1.0 : 0.0;

  const prevCacheKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : () => '';
  material.customProgramCacheKey = () => `${prevCacheKey()}|bdirt_${opts.cacheKey}`;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uDirtAmount = vehicleDirtUniforms.uDirtAmount;
    shader.uniforms.uDirtColor = vehicleDirtUniforms.uDirtColor;
    shader.uniforms.uDirtWetness = vehicleDirtUniforms.uDirtWetness;
    shader.uniforms.uDirtHStart = { value: heightStart };
    shader.uniforms.uDirtHEnd = { value: heightEnd };
    shader.uniforms.uDirtMax = { value: maxStrength };
    shader.uniforms.uDirtFull = { value: fullHeight };

    if (!shader.vertexShader.includes('varying vec3 vDirtLocalPos;')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vDirtLocalPos;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vDirtLocalPos = position;`
      );
    }

    if (!shader.fragmentShader.includes('uniform float uDirtAmount;')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform float uDirtAmount;
uniform vec3 uDirtColor;
uniform float uDirtWetness;
uniform float uDirtHStart;
uniform float uDirtHEnd;
uniform float uDirtMax;
uniform float uDirtFull;
varying vec3 vDirtLocalPos;

float dirtHash( vec2 p ) {
  return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453123 );
}
float dirtNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( dirtHash( i ), dirtHash( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( dirtHash( i + vec2( 0.0, 1.0 ) ), dirtHash( i + vec2( 1.0, 1.0 ) ), f.x ),
    f.y
  );
}`
      );
    }

    // Blend biome dirt into base color before lighting so shadows & highlights stay natural.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float dirtMask = 0.0;
if ( uDirtAmount > 0.005 ) {
  float n1 = dirtNoise( vDirtLocalPos.xz * 2.4 + vec2( vDirtLocalPos.y * 1.9, 1.7 ) );
  float n2 = dirtNoise( vDirtLocalPos.xy * 5.8 + vec2( vDirtLocalPos.z * 3.1, 4.3 ) );
  float splatter = n1 * 0.62 + n2 * 0.38;
  float hBand = mix( 1.0 - smoothstep( uDirtHStart, uDirtHEnd, vDirtLocalPos.y ), 0.92, uDirtFull );
  float coverage = ( hBand * 0.85 + 0.15 ) * uDirtAmount * 1.45;
  dirtMask = clamp( smoothstep( 0.28, 0.72, coverage + splatter * 0.42 - 0.16 ) * uDirtMax, 0.0, uDirtMax );
  vec3 dampDirt = mix( uDirtColor, uDirtColor * 0.56, uDirtWetness * 0.75 );
  diffuseColor.rgb = mix( diffuseColor.rgb, dampDirt, dirtMask );
}`
    );

    // Dry mud/dust turns matte; wet paint/mud gains realistic slick sheen.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
if ( uDirtAmount > 0.005 ) {
  float targetRough = mix( 0.92, 0.28, uDirtWetness * 0.8 );
  roughnessFactor = mix( roughnessFactor, targetRough, dirtMask * 0.88 );
}
if ( uDirtWetness > 0.01 ) {
  roughnessFactor = mix( roughnessFactor, 0.18, uDirtWetness * 0.45 );
}`
    );
  };

  material.needsUpdate = true;
  return material;
}

export function setVehicleDirtUniforms(
  amount: number,
  r: number,
  g: number,
  b: number,
  wetness: number
): void {
  vehicleDirtUniforms.uDirtAmount.value = THREE.MathUtils.clamp(amount, 0, 1);
  vehicleDirtUniforms.uDirtColor.value.setRGB(r, g, b, THREE.SRGBColorSpace);
  vehicleDirtUniforms.uDirtWetness.value = THREE.MathUtils.clamp(wetness, 0, 1);
}
