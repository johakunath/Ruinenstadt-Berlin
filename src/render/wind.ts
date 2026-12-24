// Wind in the plant cards: ferns, leaves, reeds, flowers and ivy sway in gusts that cross the map, and low plants
// bend away from the hero's feet. Vertex shader only (no texture, no draw call), the same on every profile. The
// cards live on FX_LAYER, outside the outline pre-pass, so moving them leaves no ghost lines.
import { Vector2, Vector3 } from 'three';
import type { LitMaterial } from './materials';

/** Shared by every plant material: time and strength of the wind, and where the hero stands. */
export const WIND = { uWind: { value: new Vector2(0, 1) }, uWalker: { value: new Vector3(0, -99, 0) } };

export function setWind(time: number, strength: number, x: number, y: number, z: number): void {
  WIND.uWind.value.set(time, strength);
  WIND.uWalker.value.set(x, y, z);
}

/** GLSL: 0 at a card's foot, 1 at its tip. Just under `rows`, or `fract` would turn the top edge (uv.y = 1) into a foot. */
export const tipOf = (rows: number): string => `fract(uv.y * ${(rows * 0.9999).toFixed(4)})`;

/**
 * `rows`: rows of the card atlas (a card's foot stands still, its tip moves the full way). `reach`: metres the
 * tip moves; `bends`: gives way to the hero.
 */
export function sway(mat: LitMaterial, rows: number, reach: number, bends: boolean): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WIND);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform vec2 uWind;\nuniform vec3 uWalker;\nvoid main() {')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
  {
    vec4 at = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
    #endif
    vec3 wp = (modelMatrix * at).xyz;
    float tip = ${tipOf(rows)};
    // A gust front runs over the map; inside it every plant trembles at its own beat.
    float gust = 0.45 + 0.55 * sin(uWind.x * 0.9 - wp.x * 0.13 - wp.z * 0.07);
    float beat = sin(uWind.x * 2.7 + wp.x * 1.9 + wp.z * 1.3) * 0.6 + sin(uWind.x * 5.3 + wp.x * 4.1 - wp.z * 3.7) * 0.25;
    float push = (gust * 0.8 + beat * (0.35 + 0.65 * max(gust, 0.0))) * uWind.y * ${reach.toFixed(3)} * tip;
    transformed.x += push;
    transformed.z += push * 0.45;
    ${bends ? /* glsl */ `vec2 off = wp.xz - uWalker.xz;
    float d = length(off);
    float give = (1.0 - smoothstep(0.25, 1.15, d)) * tip * step(abs(wp.y - uWalker.y - 0.5), 1.1);
    transformed.xz += off / max(d, 0.05) * give * 0.45;
    transformed.y -= give * 0.3;` : ''}
  }`);
  };
  mat.customProgramCacheKey = () => `sway-${rows}-${reach}-${bends}`;
}
