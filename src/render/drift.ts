// Leaves and torn paper that the wind drives along the ground: they slide, hop and tumble in the gusts of `WIND`.
// One instanced draw call on FX_LAYER inside a box that follows the hero: the path of each piece is worked out here,
// on the ground under it (slopes, terraces), hop and tumble in the vertex shader. The same
// count on Qualität and Ausgewogen, half on Leistung. Not in tunnels, the camp or the tower.
import { DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry } from 'three';
import { Rng } from '../sim/math';
import { groundY } from './ground';
import { FX_LAYER } from './layers';
import { WIND } from './wind';

const BOX_X = 34, BOX_Z = 30;

/** `v` brought into -size/2 to size/2. */
const wrap = (v: number, size: number): number => (((v + size / 2) % size) + size) % size - size / 2;

export class Drift {
  readonly mesh: InstancedMesh;
  private readonly seed: Float32Array;
  /** Where each piece lies: x, ground height, z, and its size share (0 at the rim of the box). */
  private readonly spot: InstancedBufferAttribute;

  /** `count` pieces, `paper` = share of them that is newspaper. */
  constructor(count: number, paper: number) {
    const geo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rng = new Rng(29);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seed.set([rng.next() * BOX_X, rng.next() * BOX_Z, rng.next(), i < count * paper ? 1 : 0], i * 4);
    geo.setAttribute('seed', new InstancedBufferAttribute(seed, 4));
    this.seed = seed;
    this.spot = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
    geo.setAttribute('spot', this.spot);
    const mat = new MeshLambertMaterial({ side: DoubleSide });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uWind: WIND.uWind });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute vec4 seed;\nattribute vec4 spot;\nuniform vec2 uWind;\nvarying vec4 vDrift;\nvoid main() {')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', /* glsl */ `
  float own = seed.z * 6.2832, t = uWind.x;
  // One gust: run grows from 0 to a full turn, fastest in the middle, and stands still between two gusts. So a
  // piece turns over once per gust at a steady pace and always comes to rest flat (time * strength would spin
  // faster the longer the game runs).
  float gust = t * 0.9 + own + 1.5708, run = gust - sin(gust);
  float blow = 0.5 * (1.0 - cos(gust)) * uWind.y;
  float hop = abs(sin(t * (1.0 + 0.5 * seed.z) + own * 3.0)) * blow * (0.2 + 0.6 * fract(seed.z * 7.0));
  float size = seed.w > 0.5 ? 0.34 : 0.17;
  float roll = run, turn = own + run * 0.35;
  vec3 q = vec3(position.x * size, 0.0, position.z * size * 0.72);
  q = vec3(q.x, q.z * sin(roll), q.z * cos(roll));
  q = vec3(q.x * cos(turn) + q.z * sin(turn), q.y, q.z * cos(turn) - q.x * sin(turn));
  vec3 transformed = q * spot.w + spot.xyz + vec3(0.0, 0.05 + size * 0.36 * abs(sin(roll)) + hop, 0.0);
  vDrift = vec4(position.xz * 2.0, seed.zw);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying vec4 vDrift;\nvoid main() {')
        // Both faces take the light of the ground: the back face would jump to dark at every turn.
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
        .replace('#include <color_fragment>', /* glsl */ `
  vec2 p = vDrift.xy;
  if (vDrift.w > 0.5) {
    // Newspaper: torn rim, a headline, a photo and lines of text.
    if (max(abs(p.x) + 0.06 * sin(p.y * 17.0 + vDrift.z * 9.0), abs(p.y) + 0.05 * sin(p.x * 21.0)) > 0.92) discard;
    // Lines too fine for a pixel become an even grey, else they shimmer.
    float text = mix(step(0.15, sin(p.y * 38.0)), 0.45, smoothstep(0.7, 1.6, fwidth(p.y) * 38.0)) * step(p.y, 0.45) * step(abs(p.x), 0.78) * step(0.06, abs(p.x));
    float head = step(0.55, p.y) * step(p.y, 0.78) * step(abs(p.x), 0.7);
    float photo = step(0.1, p.x) * step(p.x, 0.75) * step(-0.35, p.y) * step(p.y, 0.3);
    diffuseColor.rgb = vec3(0.62, 0.57, 0.46) * (1.0 - 0.45 * max(text * (1.0 - photo), photo * 0.9) - 0.6 * head);
  } else {
    // Leaf: pointed oval with a light midrib.
    float w = 0.8 * (1.0 - p.x * p.x);
    if (abs(p.y) > w) discard;
    vec3 leaf = mix(vec3(0.5, 0.2, 0.05), vec3(0.62, 0.42, 0.1), fract(vDrift.z * 5.0));
    diffuseColor.rgb = mix(leaf, vec3(0.3, 0.27, 0.08), step(0.7, fract(vDrift.z * 11.0))) * (0.8 + 0.5 * smoothstep(0.12, 0.0, abs(p.y)));
  }`);
    };
    mat.customProgramCacheKey = () => 'drift';
    this.mesh = new InstancedMesh(geo, mat, count);
    const one = new Matrix4();
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.layers.set(FX_LAYER);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(x: number, z: number): void {
    const { seed, spot } = this, t = WIND.uWind.value.x;
    for (let i = 0; i < spot.count; i++) {
      const own = seed[i * 4 + 2]!, a = own * 6.2832;
      // Travel is the integral of the gust: a piece runs in the gust and all but rests between two.
      const ride = (t * 0.55 - 0.55 * Math.cos(t * 0.9 + a) - 0.2 * Math.cos(t * 0.37 + a * 2)) * (0.7 + 0.8 * own);
      const dx = wrap(seed[i * 4]! + ride - x, BOX_X), dz = wrap(seed[i * 4 + 1]! + ride * 0.42 - z, BOX_Z);
      // Shrinks to nothing at the rim of the box, so nothing pops in.
      const rim = Math.min(1, (BOX_X / 2 - Math.abs(dx)) / 2.5, (BOX_Z / 2 - Math.abs(dz)) / 2.5);
      spot.setXYZW(i, x + dx, groundY(x + dx, z + dz), z + dz, Math.max(0, rim));
    }
    spot.needsUpdate = true;
  }
}
