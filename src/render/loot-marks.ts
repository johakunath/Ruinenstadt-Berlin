// Rarity signal of ground loot: a ring with its own drawing per rarity and a beam of light for rare and better.
// Both are one instanced quad each, drawn in the shader (no textures): 2 draw calls for all drops together.
// Blending adds the light and also darkens the ground below the ring, so it reads on bright paving too.
import {
  AddEquation, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial,
  OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ZeroFactor,
} from 'three';
import { FX_LAYER } from './world';

/** Ring drawings: thin ring (materials, common), quarters, ring with ticks, clock with cog teeth, linked arcs (sets). */
export const MARK = { plain: 0, magic: 1, rare: 2, legendary: 3, set: 4 } as const;
export function markOf(rarity: number, set: boolean): number {
  return set ? MARK.set : rarity >= 3 ? MARK.legendary : rarity === 2 ? MARK.rare : rarity === 1 ? MARK.magic : MARK.plain;
}

/** Seconds from landing until ring and beam stand. */
const RISE = 0.45;
/** Size of ring and beam at `age` seconds after landing: shoots past its size once, then settles at 1. */
export function rise(age: number): number {
  const k = Math.min(1, Math.max(0, age / RISE)) - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
}
/** Brightness on top right after landing, 1 to 0. */
export const landFlash = (age: number): number => Math.max(0, 1 - age / (RISE * 2)) ** 2;

const uTime = { value: 0 };
export function setMarkTime(t: number): void { uTime.value = t; }

/** `aMark`: drawing, a seed, the landing flash, the beam's height in metres. */
function material(vertex: string, fragment: string, key: string): MeshBasicMaterial {
  const mat = new MeshBasicMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    // Premultiplied: rgb is light, alpha takes light away from what lies below. The target's own alpha (the mirror mask) stays.
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  mat.onBeforeCompile = (s): void => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute vec4 aMark;\nvarying vec4 vMark;\nvarying vec2 vAt;\nvoid main() {\n  vMark = aMark;\n  vAt = uv * 2.0 - 1.0;')
      .replace('#include <project_vertex>', vertex);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform float uTime;\nvarying vec4 vMark;\nvarying vec2 vAt;\nfloat hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }\nvoid main() {`)
      .replace('#include <opaque_fragment>', `float light = 0.0, dark = 0.0;\n${fragment}\n  gl_FragColor = vec4(outgoingLight * light, dark);`);
  };
  mat.customProgramCacheKey = (): string => key;
  return mat;
}

const RING = /* glsl */ `
  float r = length(vAt), a = atan(vAt.y, vAt.x), px = fwidth(r) * 1.2, kind = vMark.x, turn = uTime * 0.35 + vMark.y;
  #define LINE(R, W) (1.0 - smoothstep(W, W + px, abs(r - (R))))
  #define BAND(R0, R1) (smoothstep(R0 - px, R0, r) * (1.0 - smoothstep(R1, R1 + px, r)))
  // Share of a repeating pattern of n around the circle, sharp at every distance from the middle.
  #define EVERY(N, W, T) (1.0 - smoothstep(W, W + px, abs(fract((a + (T)) * (N) / 6.28318 + 0.5) - 0.5) * 6.28318 / (N) * r))
  float ink = 0.0;
  if (kind < 0.5) ink = LINE(0.62, 0.012) * 0.75;
  else if (kind < 1.5) ink = LINE(0.62, 0.02) * (1.0 - EVERY(4.0, 0.07, turn)) + EVERY(4.0, 0.025, turn) * BAND(0.54, 0.7);
  else if (kind < 2.5) ink = LINE(0.66, 0.02) + LINE(0.52, 0.01) * 0.8 + EVERY(24.0, 0.009, turn) * BAND(0.57, 0.63) * 0.8;
  else if (kind < 3.5) {
    // A clock: cog teeth outside, twelve hours inside, and a hand of light that sweeps round.
    float cog = smoothstep(-0.25, 0.25, sin((a + turn) * 20.0) / max(0.4, 20.0 * px));
    ink = LINE(0.64, 0.024) + BAND(0.66, 0.73) * cog + LINE(0.47, 0.01) * 0.8 + EVERY(12.0, 0.014, 0.0) * BAND(0.51, 0.59);
    float hand = fract((a + uTime * 1.6 + vMark.y) / 6.28318);
    ink += pow(hand, 7.0) * BAND(0.2, 0.62) * 0.55;
  } else {
    ink = LINE(0.66, 0.02) * (1.0 - EVERY(3.0, 0.16, turn)) + LINE(0.54, 0.02) * (1.0 - EVERY(3.0, 0.14, -turn)) + EVERY(3.0, 0.03, turn) * BAND(0.6, 0.72);
  }
  float strong = step(0.5, kind);
  float glow = 0.34 * exp(-r * r * 5.0) + (0.1 + 0.14 * strong) * exp(-abs(r - 0.62) * 13.0);
  glow *= 1.0 - smoothstep(0.75, 1.0, r);
  light = ink * (0.85 + 0.35 * strong) + glow + vMark.z * (0.9 * exp(-r * r * 6.0) + ink);
  dark = (0.3 + 0.18 * strong) * (1.0 - smoothstep(0.45, 0.92, r));`;

const BEAM_HALF = 0.62;
/** The quad turns about its own vertical axis to face the camera. */
const BEAM_VERTEX = /* glsl */ `
  vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec4 mvPosition = viewMatrix * vec4(foot.xyz + side * position.x * ${(BEAM_HALF * 2).toFixed(2)} + vec3(0.0, position.y * aMark.w, 0.0), 1.0);
  gl_Position = projectionMatrix * mvPosition;`;
const BEAM = /* glsl */ `
  float x = vAt.x * ${BEAM_HALF.toFixed(2)}, k = vAt.y * 0.5 + 0.5, y = k * vMark.w, top = step(2.5, vMark.x) * step(vMark.x, 3.5);
  // Slow veils of light climb the shaft; the top frays instead of ending in a line.
  float veil = 0.75 + 0.25 * sin(y * 2.6 - uTime * 2.2 + vMark.y + sin(x * 11.0 + uTime * 0.7) * 1.3);
  float fade = pow(1.0 - k, 1.35) * (1.0 - smoothstep(0.55, 1.0, k + 0.12 * sin(x * 17.0 + vMark.y * 3.0)));
  float wide = mix(34.0, 20.0, top), core = exp(-x * x * mix(900.0, 420.0, top)), halo = exp(-x * x * wide);
  light = (core * mix(0.8, 1.25, top) + halo * veil * 0.42) * fade + halo * exp(-y * 3.2) * 0.35;
  // Sparks that rise and go out, two layers.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 q = vec2(x / 0.17 + fi * 0.5, y / 0.62 - uTime * (0.55 + 0.35 * fi)), id = floor(q);
    float h = hash1(id + vMark.y + fi * 17.0);
    vec2 d = (fract(q) - vec2(0.25 + 0.5 * h, 0.5)) * vec2(0.17, 0.62);
    light += step(0.62 - 0.2 * top, h) * (1.0 - smoothstep(0.008, 0.026, length(d))) * (1.0 - k) * exp(-x * x * 9.0) * (0.7 + 0.5 * sin(uTime * 7.0 + h * 40.0)) * 1.6;
  }
  light *= (1.0 + vMark.z * 1.5) * (1.0 - smoothstep(0.75, 1.0, abs(vAt.x)));`;

export interface Marks { mesh: InstancedMesh; mark: InstancedBufferAttribute }
function marks(geo: BufferGeometry, mat: MeshBasicMaterial, cap: number): Marks {
  const mark = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
  mark.setUsage(DynamicDrawUsage);
  geo.setAttribute('aMark', mark);
  const mesh = new InstancedMesh(geo, mat, cap);
  mesh.frustumCulled = false;
  mesh.layers.set(FX_LAYER);
  mesh.renderOrder = 3;
  return { mesh, mark };
}

/** Flat 1 × 1 m quad, scaled per drop. */
export function ringMarks(cap: number): Marks {
  const flat = new PlaneGeometry(1, 1);
  flat.rotateX(-Math.PI / 2);
  return marks(flat, material('#include <project_vertex>', RING, 'loot-ring'), cap);
}

/** Upright quad with its foot at y = 0; the shader gives it width and height. */
export function beamMarks(cap: number): Marks {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return marks(g, material(BEAM_VERTEX, BEAM, 'loot-beam'), cap);
}
