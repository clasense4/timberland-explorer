import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export interface PostFxUpdateParams {
  camera: THREE.PerspectiveCamera;
  sunLight: THREE.DirectionalLight;
  fogColor: number | THREE.Color;
  fogDensity: number;
  elapsed: number;
  waterLevel: number;
  isNight: boolean;
  isSunset: boolean;
  exposure?: number;
  volumetricFog?: boolean;
  emissiveBloom?: boolean;
  filmicToneMapping?: boolean;
}

const VOLUMETRIC_FOG_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.DepthTexture | null },
    uInvProjection: { value: new THREE.Matrix4() },
    uCameraMatrixWorld: { value: new THREE.Matrix4() },
    uCameraPos: { value: new THREE.Vector3() },
    uSunDirWorld: { value: new THREE.Vector3(0.45, 0.72, 0.52) },
    uSunColor: { value: new THREE.Color(0xfff4d8) },
    uFogColor: { value: new THREE.Color(0xaedcf5) },
    uFogDensity: { value: 0.0014 },
    uBaseHeight: { value: 0.0 },
    uHeightFalloff: { value: 0.036 },
    uTime: { value: 0.0 },
    uShaftStrength: { value: 0.34 },
    uMaxDist: { value: 380.0 },
    uEnabled: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform mat4 uInvProjection;
    uniform mat4 uCameraMatrixWorld;
    uniform vec3 uCameraPos;
    uniform vec3 uSunDirWorld;
    uniform vec3 uSunColor;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uBaseHeight;
    uniform float uHeightFalloff;
    uniform float uTime;
    uniform float uShaftStrength;
    uniform float uMaxDist;
    uniform float uEnabled;
    varying vec2 vUv;

    float vfogHash( vec2 p ) {
      return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
    }

    float vfogWisp( vec3 p, float t ) {
      float w1 = sin( p.x * 0.018 + t * 0.22 ) * cos( p.z * 0.016 - t * 0.17 );
      float w2 = sin( ( p.x + p.z ) * 0.031 - t * 0.14 + p.y * 0.06 );
      return 0.78 + 0.22 * ( 0.6 * w1 + 0.4 * w2 );
    }

    void main() {
      vec4 sceneCol = texture2D( tDiffuse, vUv );
      if ( uEnabled < 0.5 ) {
        gl_FragColor = sceneCol;
        return;
      }
      float depth = texture2D( tDepth, vUv ).x;

      // Reconstruct world-space ray and hit distance from hardware depth buffer
      vec4 clipPos = vec4( vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0 );
      vec4 viewPos = uInvProjection * clipPos;
      viewPos /= max( viewPos.w, 1e-5 );
      vec3 worldPos = ( uCameraMatrixWorld * viewPos ).xyz;
      vec3 rayVec = worldPos - uCameraPos;
      float rawDist = length( rayVec );
      vec3 rayDir = rayVec / max( rawDist, 1e-4 );
      bool isSky = depth >= 0.9999;

      // Henyey-Greenstein Mie forward sun-scattering phase function (g = 0.66)
      vec3 sunDir = normalize( uSunDirWorld );
      float cosTheta = clamp( dot( rayDir, sunDir ), -1.0, 1.0 );
      float g = 0.66;
      float g2 = g * g;
      float phase = ( 1.0 - g2 ) / ( 4.0 * 3.14159 * pow( max( 1.0 + g2 - 2.0 * g * cosTheta, 0.02 ), 1.5 ) );
      float sunHalo = clamp( phase * 0.62, 0.0, 2.2 );

      if ( isSky ) {
        // Soft atmospheric sun glow & aerial horizon scattering on sky dome
        float horizon = pow( 1.0 - clamp( abs( rayDir.y ), 0.0, 1.0 ), 3.4 );
        vec3 skyScatter = uSunColor * ( sunHalo * uShaftStrength * 0.42 ) + mix( uFogColor, uSunColor, 0.35 ) * horizon * 0.14;
        gl_FragColor = vec4( sceneCol.rgb + skyScatter, sceneCol.a );
        return;
      }

      float marchDist = min( rawDist, uMaxDist );
      const int STEPS = 8;
      float stepLen = marchDist / float( STEPS );
      // Subtle screen-space dither to eliminate visible volumetric banding
      float jitter = vfogHash( gl_FragCoord.xy + fract( uTime * 0.37 ) );

      float densitySum = 0.0;
      for ( int i = 0; i < STEPS; i++ ) {
        float t = ( float( i ) + jitter ) * stepLen;
        vec3 samplePos = uCameraPos + rayDir * t;
        float hAbove = max( samplePos.y - uBaseHeight, 0.0 );
        float hWeight = exp( -hAbove * uHeightFalloff );
        float wisp = vfogWisp( samplePos, uTime );
        densitySum += hWeight * wisp * stepLen;
      }

      float opticalDepth = densitySum * ( uFogDensity * 0.92 );
      float fogAmt = clamp( 1.0 - exp( -opticalDepth ), 0.0, 0.56 );

      vec3 scatterColor = uFogColor + uSunColor * ( sunHalo * uShaftStrength * 1.1 );
      vec3 finalRgb = mix( sceneCol.rgb, scatterColor, fogAmt );

      // Add forward sun-shaft glow through near/mid valley air along ray
      finalRgb += uSunColor * ( sunHalo * ( 0.14 + fogAmt ) * uShaftStrength * 0.34 );

      gl_FragColor = vec4( finalRgb, sceneCol.a );
    }
  `,
};

const FILMIC_TONE_MAP_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.05 },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.04 },
    uVignette: { value: 0.16 },
    uTint: { value: new THREE.Color(0xffffff) },
    uFilmicEnabled: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    uniform vec3 uTint;
    uniform float uFilmicEnabled;
    varying vec2 vUv;

    // ACES Filmic RRT+ODT approximation (Stephen Hill matrices)
    vec3 acesRRTAndODTFit( vec3 v ) {
      vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
      vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
      return a / b;
    }

    vec3 acesFilmicToneMap( vec3 color ) {
      const mat3 inputMat = mat3(
        0.59719, 0.07600, 0.02840,
        0.35458, 0.90834, 0.13383,
        0.04823, 0.01566, 0.83777
      );
      const mat3 outputMat = mat3(
        1.60475, -0.10208, -0.00327,
        -0.53108, 1.10813, -0.07276,
        -0.07367, -0.00605, 1.07602
      );
      color = inputMat * color;
      color = acesRRTAndODTFit( color );
      color = outputMat * color;
      return clamp( color, 0.0, 1.0 );
    }

    vec3 linearToSRGBExact( vec3 lin ) {
      vec3 lo = lin * 12.92;
      vec3 hi = 1.055 * pow( max( lin, vec3( 0.0 ) ), vec3( 1.0 / 2.4 ) ) - 0.055;
      return mix( lo, hi, step( vec3( 0.0031308 ), lin ) );
    }

    void main() {
      vec4 texel = texture2D( tDiffuse, vUv );
      if ( uFilmicEnabled < 0.5 ) {
        gl_FragColor = vec4( linearToSRGBExact( clamp( texel.rgb, 0.0, 1.0 ) ), texel.a );
        return;
      }
      vec3 col = max( texel.rgb, vec3( 0.0 ) ) * uExposure;

      // Filmic ACES tone mapping (rolls bright HDR emissives smoothly without clipping)
      col = acesFilmicToneMap( col );

      // Gentle filmic saturation & contrast polish
      float luma = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
      col = mix( vec3( luma ), col, uSaturation );
      col = clamp( ( col - 0.5 ) * uContrast + 0.5, 0.0, 1.0 );
      col *= uTint;

      // Subtle cinema vignette framing the edges without darkening center viewport
      vec2 vc = vUv - 0.5;
      float vig = 1.0 - dot( vc, vc ) * uVignette;
      col *= clamp( vig, 0.72, 1.0 );

      gl_FragColor = vec4( linearToSRGBExact( clamp( col, 0.0, 1.0 ) ), texel.a );
    }
  `,
};

/**
 * Full HDR post-processing pipeline combining:
 * 1. Height-based ray-marched Volumetric Fog with Mie sun scattering
 * 2. Selective Emissive Bloom (`UnrealBloomPass`, threshold > 1.0)
 * 3. ACES Filmic Tone Mapping + subtle contrast/saturation grading
 */
export class PostFxPipeline {
  private sceneRT: THREE.WebGLRenderTarget;
  private composerRT: THREE.WebGLRenderTarget;
  private composer: EffectComposer;
  private fogPass: ShaderPass;
  private bloomPass: UnrealBloomPass;
  private filmicPass: ShaderPass;
  private _sunDir = new THREE.Vector3();

  constructor(private renderer: THREE.WebGLRenderer, width: number, height: number) {
    const dpr = renderer.getPixelRatio();
    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));

    const depthTex = new THREE.DepthTexture(rw, rh);
    depthTex.type = THREE.UnsignedIntType;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.sceneRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: depthTex,
    });

    this.composerRT = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });

    this.composer = new EffectComposer(renderer, this.composerRT);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    // 1. Feed raw linear HDR scene into composer
    const sceneInputPass = new TexturePass(this.sceneRT.texture);
    this.composer.addPass(sceneInputPass);

    // 2. Half-res selective emissive bloom BEFORE fog so volumetric sun halos never bloom trees or sky
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
      0.26,
      0.38,
      1.65
    );
    this.composer.addPass(this.bloomPass);

    // 3. Height-based ray-marched Volumetric Fog using the raw scene hardware depth buffer
    this.fogPass = new ShaderPass(VOLUMETRIC_FOG_SHADER);
    this.fogPass.uniforms.tDepth.value = this.sceneRT.depthTexture;
    this.composer.addPass(this.fogPass);

    // 4. ACES Filmic Tone Mapping + grading + linear->sRGB output
    this.filmicPass = new ShaderPass(FILMIC_TONE_MAP_SHADER);
    this.composer.addPass(this.filmicPass);
  }

  public resize(width: number, height: number): void {
    const dpr = this.renderer.getPixelRatio();
    const rw = Math.max(1, Math.floor(width * dpr));
    const rh = Math.max(1, Math.floor(height * dpr));
    this.sceneRT.setSize(rw, rh);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(
      Math.max(1, Math.floor(width * 0.5)),
      Math.max(1, Math.floor(height * 0.5))
    );
  }

  public render(scene: THREE.Scene, params: PostFxUpdateParams): void {
    const {
      camera,
      sunLight,
      fogColor,
      fogDensity,
      elapsed,
      waterLevel,
      isNight,
      isSunset,
      exposure,
      volumetricFog = true,
      emissiveBloom = true,
      filmicToneMapping = true,
    } = params;

    camera.updateMatrixWorld();

    // Update Volumetric Fog uniforms
    this._sunDir.subVectors(sunLight.position, sunLight.target.position);
    if (this._sunDir.lengthSq() < 1e-6) {
      this._sunDir.set(0.45, 0.72, 0.52);
    } else {
      this._sunDir.normalize();
    }

    const fu = this.fogPass.uniforms;
    fu.uEnabled.value = volumetricFog ? 1.0 : 0.0;
    fu.uInvProjection.value.copy(camera.projectionMatrixInverse);
    fu.uCameraMatrixWorld.value.copy(camera.matrixWorld);
    fu.uCameraPos.value.copy(camera.position);
    fu.uSunDirWorld.value.copy(this._sunDir);
    fu.uSunColor.value.copy(sunLight.color);
    if (fogColor instanceof THREE.Color) {
      fu.uFogColor.value.copy(fogColor);
    } else {
      fu.uFogColor.value.setHex(fogColor);
    }
    fu.uFogDensity.value = fogDensity;
    fu.uBaseHeight.value = waterLevel + 1.2;
    fu.uHeightFalloff.value = isNight ? 0.028 : isSunset ? 0.032 : 0.04;
    fu.uTime.value = elapsed;
    fu.uShaftStrength.value = isNight ? 0.22 : isSunset ? 0.56 : 0.34;

    // Update selective Emissive Bloom intensity per time of day
    // High thresholds (> 1.25) ensure trees, snow, sky, and normal sunlit surfaces NEVER bloom.
    this.bloomPass.enabled = emissiveBloom;
    if (isNight) {
      this.bloomPass.strength = 0.56;
      this.bloomPass.threshold = 1.25;
      this.bloomPass.radius = 0.5;
    } else if (isSunset) {
      this.bloomPass.strength = 0.36;
      this.bloomPass.threshold = 1.48;
      this.bloomPass.radius = 0.44;
    } else {
      this.bloomPass.strength = 0.26;
      this.bloomPass.threshold = 1.65;
      this.bloomPass.radius = 0.38;
    }

    // Update Filmic Tone Mapping exposure & subtle grade
    const tu = this.filmicPass.uniforms;
    tu.uFilmicEnabled.value = filmicToneMapping ? 1.0 : 0.0;
    tu.uExposure.value = exposure ?? (isNight ? 1.18 : isSunset ? 1.06 : 1.02);
    tu.uSaturation.value = isSunset ? 1.12 : isNight ? 1.08 : 1.06;
    tu.uContrast.value = isNight ? 1.06 : 1.04;
    tu.uVignette.value = isNight ? 0.24 : 0.14;
    if (isSunset) {
      tu.uTint.value.setRGB(1.02, 0.99, 0.96);
    } else if (isNight) {
      tu.uTint.value.setRGB(0.96, 0.99, 1.04);
    } else {
      tu.uTint.value.setRGB(1.0, 1.0, 1.0);
    }

    // Step 1: Render linear un-tonemapped HDR scene + hardware depth buffer
    const prevTarget = this.renderer.getRenderTarget();
    const prevToneMapping = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.clear(true, true, false);
    this.renderer.render(scene, camera);

    // Step 2: Run Emissive Bloom -> Volumetric Fog -> ACES Filmic Tone Mapping
    this.renderer.setRenderTarget(prevTarget);
    this.composer.render();

    this.renderer.toneMapping = prevToneMapping;
  }

  public dispose(): void {
    this.sceneRT.depthTexture?.dispose();
    this.sceneRT.dispose();
    this.composerRT.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
