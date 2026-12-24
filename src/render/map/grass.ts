// Grass tufts on every grassy patch: a few bent blades per tuft, one triangle each, no texture and no alpha test.
// One instanced draw call per 32 m chunk with grass in it, on FX_LAYER (no outline, no shadow cast). They sway with
// `WIND` and bend away from the hero. Render only. Qualität has all, Ausgewogen fewer, Leistung none
// (decoration without a collider may differ per level, Q1).
import { BufferAttribute, DoubleSide, type Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, Sphere, Vector3 } from 'three';
import { isWater, lineDist, type MapDef, onBridge } from '../../data/map';
import { TRAM_RAILS } from '../tram-rails';
import { Rng } from '../../sim/math';
import { FX_LAYER } from '../layers';
import type { Profile } from '../profile';
import { WIND } from '../wind';
import { CHUNK, surfaceAt } from './ground';

/** Tufts per square metre of full grass. */
export const GRASS_DENSITY: Record<Profile['id'], number> = { qualitaet: 2.6, ausgewogen: 1, leistung: 0 };
const BLADES = 8;

/** Grass share per ground grid node, written while the ground mesh is built (it computes the splat there anyway). */
export class GrassField {
  readonly w: number;
  private readonly h: number;
  private readonly share: Float32Array;
  constructor(private readonly minX: number, private readonly minZ: number, maxX: number, maxZ: number, private readonly step: number) {
    this.w = Math.round((maxX - minX) / step) + 2;
    this.h = Math.round((maxZ - minZ) / step) + 2;
    this.share = new Float32Array(this.w * this.h);
  }
  set(x: number, z: number, share: number): void {
    const i = Math.round((x - this.minX) / this.step), j = Math.round((z - this.minZ) / this.step);
    if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.share[j * this.w + i] = share;
  }
  /** The lowest share of the four nodes around (x, z), so tufts keep off the rim of a patch. */
  at(x: number, z: number): number {
    const i = Math.floor((x - this.minX) / this.step), j = Math.floor((z - this.minZ) / this.step);
    if (i < 0 || j < 0 || i + 1 >= this.w || j + 1 >= this.h) return 0;
    const k = j * this.w + i, s = this.share;
    return Math.min(s[k]!, s[k + 1]!, s[k + this.w]!, s[k + this.w + 1]!);
  }
}

/** One tuft: `BLADES` blades that lean outward. `tip` = 0 at the foot, 1 at the point. */
function tuftGeometry(): { pos: Float32Array; tip: Float32Array } {
  const rng = new Rng(41), pos: number[] = [], tip: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * Math.PI * 2 + rng.range(-0.4, 0.4), r = rng.range(0.03, 0.2), h = rng.range(0.55, 1), lean = rng.range(0.12, 0.42);
    const x = Math.sin(a) * r, z = Math.cos(a) * r, w = rng.range(0.028, 0.045), t = a + rng.range(0.6, 2.4);
    pos.push(x - Math.cos(t) * w, 0, z - Math.sin(t) * w, x + Math.cos(t) * w, 0, z + Math.sin(t) * w, x + Math.sin(a) * lean, h, z + Math.cos(a) * lean);
    tip.push(0, 0, 1);
  }
  return { pos: new Float32Array(pos), tip: new Float32Array(tip) };
}

function grassMaterial(): MeshLambertMaterial {
  const mat = new MeshLambertMaterial({ side: DoubleSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, WIND);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', /* glsl */ `
attribute float tip;
attribute vec4 spot;
attribute vec3 look;
uniform vec2 uWind;
uniform vec3 uWalker;
varying vec3 vBlade;
void main() {`)
      .replace('#include <begin_vertex>', /* glsl */ `
  float cs = cos(look.x), sn = sin(look.x);
  vec3 transformed = vec3(position.x * cs + position.z * sn, position.y * look.y, position.z * cs - position.x * sn) * vec3(spot.w, 1.0, spot.w);
  float gust = 0.45 + 0.55 * sin(uWind.x * 0.9 - spot.x * 0.13 - spot.z * 0.07);
  float beat = sin(uWind.x * 2.9 + spot.x * 1.7 + spot.z * 1.1) * 0.6 + sin(uWind.x * 6.1 + spot.x * 5.3 - spot.z * 4.1) * 0.25;
  float push = (gust + beat * (0.3 + 0.6 * max(gust, 0.0))) * uWind.y * 0.11 * tip;
  transformed.xz += vec2(push, push * 0.45);
  vec2 off = spot.xz - uWalker.xz;
  float d = length(off);
  float give = (1.0 - smoothstep(0.2, 1.0, d)) * tip * step(abs(spot.y - uWalker.y), 1.1);
  transformed.xz += off / max(d, 0.05) * give * 0.35;
  transformed.y *= 1.0 - give * 0.7;
  transformed += spot.xyz;
  // Dark at the foot, bright at the point; every tuft its own mix of fresh and dry.
  vBlade = mix(vec3(0.05, 0.075, 0.02), mix(vec3(0.2, 0.3, 0.06), vec3(0.42, 0.36, 0.13), look.z), 0.12 + 0.88 * tip);`)
      // Lit like the ground it stands on, from both sides.
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec3 vBlade;\nvoid main() {')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => 'grass';
  return mat;
}

/** Tufts of one chunk: x, y, z, width and turn, height, dryness. Deterministic per chunk. */
export function grassSpots(m: MapDef, field: GrassField, free: (x: number, z: number, pad: number) => boolean, cx: number, cz: number, density: number, track: ((x: number, z: number) => boolean) | null = null): { spot: number[]; look: number[] } {
  const spot: number[] = [], look: number[] = [];
  const rng = new Rng((m.seed * 73 + cx * 193 + cz * 389) >>> 0);
  const n = Math.round(CHUNK * CHUNK * density);
  for (let i = 0; i < n; i++) {
    const x = cx + rng.next() * CHUNK, z = cz + rng.next() * CHUNK, roll = rng.next(), a = rng.next(), b = rng.next(), c = rng.next();
    // The Allee track is planted like a lawn; streets are never `free`.
    const lawn = track !== null && track(x, z), share = lawn ? 0.75 : field.at(x, z);
    if (share < 0.3 || roll > (share - 0.2) * 1.5 || (!lawn && !free(x, z, 0.1))) continue;
    const meadow = 0.5 + 0.5 * Math.sin(x * 0.19 + Math.sin(z * 0.13) * 2.1) * Math.cos(z * 0.17);
    spot.push(x, surfaceAt(m, x, z) + (lawn ? TRACK_TOP : -0.01), z, 0.75 + 0.6 * a);
    look.push(b * Math.PI * 2, (0.2 + 0.24 * a) * (0.65 + 0.9 * meadow), Math.min(1, 0.65 * c + 0.35 * (1 - meadow)));
  }
  return { spot, look };
}

/** Half width of the planted strip of an `allee` track (its slab is 5.2 m wide), and its top above the street. */
const TRACK_HALF = 2.35, TRACK_TOP = 0.09;

/** Test for the grass track in the middle of the Allee streets, off the rails and open at junctions; null: this map has none. */
export function trackGrass(m: MapDef): ((x: number, z: number) => boolean) | null {
  const tracks = m.streets.filter(s => s.profile === 'allee');
  if (!tracks.length) return null;
  return (x, z) => {
    for (const s of tracks) {
      const d = lineDist(s.pts, x, z);
      if (d > TRACK_HALF) continue;
      if (s.tram && TRAM_RAILS.some(r => Math.abs(d - Math.abs(r.offset)) < 0.22)) return false;
      if (onBridge(m, x, z, 1) || isWater(m, x, z)) return false;
      return !m.streets.some(o => o !== s && lineDist(o.pts, x, z) < o.width / 2 + 0.3);
    }
    return false;
  };
}

export function buildGrass(m: MapDef, field: GrassField, free: (x: number, z: number, pad: number) => boolean, profile: Profile, group: Group): void {
  const density = GRASS_DENSITY[profile.id];
  if (density <= 0) return;
  const { pos, tip } = tuftGeometry(), position = new BufferAttribute(pos, 3), tips = new BufferAttribute(tip, 1), track = trackGrass(m);
  const mat = grassMaterial();
  for (let cz = m.bounds.minZ; cz < m.bounds.maxZ; cz += CHUNK) for (let cx = m.bounds.minX; cx < m.bounds.maxX; cx += CHUNK) {
    const { spot, look } = grassSpots(m, field, free, cx, cz, density, track);
    if (spot.length === 0) continue;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', position);
    g.setAttribute('normal', position);
    g.setAttribute('tip', tips);
    g.setAttribute('spot', new InstancedBufferAttribute(new Float32Array(spot), 4));
    g.setAttribute('look', new InstancedBufferAttribute(new Float32Array(look), 3));
    g.instanceCount = spot.length / 4;
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < spot.length; i += 4) { lo = Math.min(lo, spot[i]!); hi = Math.max(hi, spot[i]!); }
    g.boundingSphere = new Sphere(new Vector3(cx + CHUNK / 2, (lo + hi) / 2, cz + CHUNK / 2), Math.hypot(CHUNK * 0.72, (hi - lo) / 2 + 1));
    const mesh = new Mesh(g, mat);
    mesh.layers.set(FX_LAYER);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
