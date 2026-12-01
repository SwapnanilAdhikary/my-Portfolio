// The PS1 look: one ShaderMaterial with vertex snapping, affine texture mapping,
// per-pixel point lights + flashlight spot, exp² fog and 15-bit Bayer-dithered colour.
import * as THREE from 'three';
import { tex } from './textures.ts';

// Colours are authored in display space and output untouched (no gamma pipeline on a PS1).
THREE.ColorManagement.enabled = false;

export const MAX_LIGHTS = 8;

export const shared = {
  uSnap: { value: new THREE.Vector2(160, 120) },
  uAmbient: { value: new THREE.Color() },
  uSky: { value: new THREE.Color() },
  uGround: { value: new THREE.Color() },
  uLightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
  uLightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Color()) },
  uLightCount: { value: 0 },
  uSpotPos: { value: new THREE.Vector3() },
  uSpotDir: { value: new THREE.Vector3(1, 0, 0) },
  uSpotCol: { value: new THREE.Color(0, 0, 0) },
  uFogColor: { value: new THREE.Color() },
  uFogDensity: { value: 0.06 },
};

const vert = /* glsl */ `
uniform vec2 uSnap;
uniform float uScale;
uniform vec4 uUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUvW;
varying float vW;
varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vec4 cp = projectionMatrix * mv;
  cp.xy = floor(cp.xy / cp.w * uSnap + 0.5) / uSnap * cp.w;   // vertex wobble
  gl_Position = cp;
#ifdef WORLD_UV
  vec3 an = abs(vNormal);
  vec2 tuv = an.y > 0.6 ? wp.xz : (an.x > an.z ? wp.zy : wp.xy);
  tuv *= uScale;
#else
  vec2 tuv = uv * uUv.zw + uUv.xy;   // sprite sheets pick their frame here
#endif
  vUvW = tuv * cp.w;   // divided by w in the fragment shader → screen-linear (affine) UVs
  vW = cp.w;
  vDepth = -mv.z;
}`;

const frag = /* glsl */ `
uniform sampler2D map;
uniform vec3 uColor;
uniform float uEmissive;
uniform vec3 uAmbient, uSky, uGround;
uniform vec4 uLightPos[${MAX_LIGHTS}];
uniform vec3 uLightCol[${MAX_LIGHTS}];
uniform int uLightCount;
uniform vec3 uSpotPos, uSpotDir, uSpotCol;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUvW;
varying float vW;
varying float vDepth;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  vec4 t = texture2D(map, vUvW / vW);
  if (t.a < 0.5) discard;
  vec3 base = t.rgb * uColor;
  vec3 n = normalize(vNormal);
  vec3 light = uAmbient + mix(uGround, uSky, n.y * 0.5 + 0.5);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec3 L = uLightPos[i].xyz - vWorld;
    float d = length(L);
    float a = clamp(1.0 - d / uLightPos[i].w, 0.0, 1.0);
    light += uLightCol[i] * a * a * (max(dot(n, L / d), 0.0) * 0.65 + 0.35);
  }
  vec3 S = vWorld - uSpotPos;
  float sd = max(length(S), 0.001);
  float cone = smoothstep(0.80, 0.93, dot(S / sd, uSpotDir));
  float sa = clamp(1.0 - sd / 11.0, 0.0, 1.0);
  light += uSpotCol * cone * sa * (max(dot(n, -S / sd), 0.0) * 0.6 + 0.4);
  vec3 col = base * (light + uEmissive);
  float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
  col = mix(col, uFogColor, clamp(f, 0.0, 1.0));
  ivec2 p = ivec2(mod(gl_FragCoord.xy, 4.0));
  col = floor(clamp(col, 0.0, 1.0) * 31.0 + BAYER[p.y * 4 + p.x] / 16.0) / 31.0;
  gl_FragColor = vec4(col, 1.0);
}`;

const mats = new Map<string, THREE.ShaderMaterial>();
const cached = new Set<THREE.Material>();
/** Dispose a material unless it is one of the shared, cached ones. */
export function disposeOwned(m: THREE.Material | THREE.Material[]) {
  for (const x of Array.isArray(m) ? m : [m]) if (!cached.has(x)) x.dispose();
}

export type MatOpts = { map?: THREE.Texture | string; color?: THREE.ColorRepresentation; emissive?: number; worldUV?: boolean; scale?: number; side?: THREE.Side; unique?: boolean };

/** PS1 material. Cached by options so the whole scene shares a handful of programs. */
export function mat(o: MatOpts = {}) {
  const map = typeof o.map === 'string' ? tex(o.map) : o.map ?? tex('white');
  const worldUV = o.worldUV ?? typeof o.map === 'string';
  const key = `${map.uuid}|${new THREE.Color(o.color ?? '#fff').getHexString()}|${o.emissive ?? 0}|${worldUV}|${o.scale ?? 0.5}|${o.side ?? 0}`;
  if (!o.unique && mats.has(key)) return mats.get(key)!;
  const m = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    defines: worldUV ? { WORLD_UV: '' } : {},
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      ...shared,
      map: { value: map },
      uColor: { value: new THREE.Color(o.color ?? '#fff') },
      uEmissive: { value: o.emissive ?? 0 },
      uScale: { value: o.scale ?? 0.5 },
      uUv: { value: new THREE.Vector4(0, 0, 1, 1) },
    },
  });
  if (!o.unique) { mats.set(key, m); cached.add(m); }
  return m;
}

/** Additive glow (flashlight cone, neon halos, sun). Not fogged, still wobbles. */
/** fade = true: brightest at uv.y = 1 (the cone apex), gone at uv.y = 0, so beams have no hard far edge. */
export function glow(color: THREE.ColorRepresentation, opacity = 0.3, fade = false) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uSnap: shared.uSnap, uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uFade: { value: fade ? 1 : 0 } },
    vertexShader: /* glsl */ `uniform vec2 uSnap; varying float vY; void main(){ vec4 cp = projectionMatrix * modelViewMatrix * vec4(position,1.0); cp.xy = floor(cp.xy/cp.w*uSnap+0.5)/uSnap*cp.w; gl_Position = cp; vY = uv.y; }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uOpacity; uniform float uFade; varying float vY; void main(){ gl_FragColor = vec4(uColor * uOpacity * mix(0.35 + 0.65 * vY, vY * vY * vY, uFade), 1.0); }`,
  });
}

export const MOODS = {
  night: { ambient: 0x0a0d14, sky: 0x1a2233, ground: 0x07080a, fog: 0x0b0f17, density: 0.075 },
  indoor: { ambient: 0x120e0b, sky: 0x1c1712, ground: 0x0a0807, fog: 0x090706, density: 0.06 },
  dark: { ambient: 0x0a0a0e, sky: 0x10121a, ground: 0x050506, fog: 0x030305, density: 0.09 },
  dawn: { ambient: 0x4a3640, sky: 0xc98a8a, ground: 0x3a2a30, fog: 0xd69a92, density: 0.028 },
} as const;
