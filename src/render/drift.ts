// Leaves and torn paper that the wind drives along the ground: they slide, hop and tumble in the gusts of `WIND`.
// One instanced draw call on FX_LAYER, moved in the vertex shader inside a box that follows the hero. The same
// count on Qualität and Ausgewogen, half on Leistung. Not in tunnels, the camp or the tower.
import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
import { Rng } from '../sim/math';
import { FX_LAYER } from './layers';
import { WIND } from './wind';

const BOX_X = 34, BOX_Z = 30;

export class Drift {
  readonly mesh: InstancedMesh;
  private readonly centre = { value: new Vector3() };

  /** `count` pieces, `paper` = share of them that is newspaper. */
  constructor(count: number, paper: number) {
    const geo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rng = new Rng(29);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seed.set([rng.next() * BOX_X, rng.next() * BOX_Z, rng.next(), i < count * paper ? 1 : 0], i * 4);
    geo.setAttribute('seed', new InstancedBufferAttribute(seed, 4));
    const mat = new MeshLambertMaterial({ side: DoubleSide });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uWind: WIND.uWind, uCentre: this.centre });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute vec4 seed;\nuniform vec2 uWind;\nuniform vec3 uCentre;\nvarying vec4 vDrift;\nvoid main() {')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', /* glsl */ `
  float own = seed.z * 6.2832, t = uWind.x;
  // Travel is the integral of the gust, so a piece never slides backwards; it rests between gusts.
  float ride = t * 0.55 - 0.55 * cos(t * 0.9 + own) - 0.2 * cos(t * 0.37 + own * 2.0);
  vec2 box = vec2(${BOX_X.toFixed(1)}, ${BOX_Z.toFixed(1)});
  vec2 at = seed.xy + ride * vec2(1.0, 0.42) * (0.7 + 0.8 * seed.z);
  at = mod(at - uCentre.xz + box * 0.5, box) - box * 0.5;
  float blow = clamp(sin(t * 0.9 + own) * 0.7 + 0.3, 0.0, 1.0) * uWind.y;
  float hop = abs(sin(t * (1.7 + seed.z) + own * 3.0)) * blow * (0.25 + 0.75 * fract(seed.z * 7.0));
  float size = seed.w > 0.5 ? 0.34 : 0.17;
  float roll = blow * (t * 5.0 + own), turn = own + t * 0.6 * blow;
  vec3 q = vec3(position.x * size, 0.0, position.z * size * 0.72);
  q = vec3(q.x, q.z * sin(roll), q.z * cos(roll));
  q = vec3(q.x * cos(turn) + q.z * sin(turn), q.y, q.z * cos(turn) - q.x * sin(turn));
  vec3 transformed = q + vec3(uCentre.x + at.x, uCentre.y + 0.05 + size * 0.36 * abs(sin(roll)) + hop, uCentre.z + at.y);
  // Shrinks to nothing at the rim of the box, so nothing pops in.
  vec2 rim = smoothstep(box * 0.5, box * 0.5 - 2.5, abs(at));
  transformed = mix(vec3(uCentre.x + at.x, transformed.y, uCentre.z + at.y), transformed, rim.x * rim.y);
  vDrift = vec4(position.xz * 2.0, seed.zw);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying vec4 vDrift;\nvoid main() {')
        .replace('#include <color_fragment>', /* glsl */ `
  vec2 p = vDrift.xy;
  if (vDrift.w > 0.5) {
    // Newspaper: torn rim, a headline, a photo and lines of text.
    if (max(abs(p.x) + 0.06 * sin(p.y * 17.0 + vDrift.z * 9.0), abs(p.y) + 0.05 * sin(p.x * 21.0)) > 0.92) discard;
    float text = step(0.15, sin(p.y * 38.0)) * step(p.y, 0.45) * step(abs(p.x), 0.78) * step(0.06, abs(p.x));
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

  update(x: number, y: number, z: number): void { this.centre.value.set(x, y, z); }
}
