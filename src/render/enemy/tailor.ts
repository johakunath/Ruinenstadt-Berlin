// The tailor: enemy clothes that cannot clip. A piece is cut out of the body's own mesh in its bind pose (a T-pose
// in metres, +y up, +z front, arms along x at y 1.45), pushed out along the normals and keeps the body's skin
// weights, so it bends wherever the body bends. Hanging cloth (tails, aprons) is lofted round hips and legs with
// smooth weights; buttons, buckles and plates are pinned to the surface; cords and scarves take the weights of the
// skin next to them. Everything of one outfit merges into one skinned mesh per material (cloth is one draw call).
// Geometry is built once per body mesh and outfit and shared by all pooled views. No WebGL: unit tested.

import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CubicBezierCurve3, Matrix4, type Object3D, Quaternion, SkinnedMesh, Sphere, TubeGeometry, Vector3,
} from 'three';
import { cellRect, KIT_CELLS, paintPart } from '../kit-atlas';
import type { LitMaterial } from '../materials';
import { modelQuat } from './fit';
import type { GearKit } from './kit';

/** Signed field over the bind pose: positive inside. */
export type Field = (p: Vector3) => number;
type Weights = ReadonlyArray<readonly [bone: number, w: number]>;
/** A colour (worn wool in the cloth mesh) or a kit material (its atlas cell or its glow). */
export type Mat = number | keyof GearKit;

export const above = (y: number): Field => (p) => p.y - y;
export const below = (y: number): Field => (p) => y - p.y;
export const both = (...f: Field[]): Field => (p) => Math.min(...f.map((q) => q(p)));
export const either = (...f: Field[]): Field => (p) => Math.max(...f.map((q) => q(p)));
export const without = (f: Field): Field => (p) => -f(p);
export const front: Field = (p) => p.z + 0.02;
/** Within `half` of the height, side or tilted line `y = y0 + k·x`. */
export const stripe = (y0: number, half: number, k = 0): Field => (p) => half - Math.abs(p.y - y0 - k * p.x) / Math.hypot(1, k);
/** The torso without arms: armholes at `x` above the armpit. */
export const sleeveless = (x = 0.2, pit = 1.3): Field => (p) => Math.max(x - Math.abs(p.x), pit - p.y);
/** Arms up to this far out along x (0.46 elbow, 0.7 wrist). */
export const sleeves = (x: number): Field => (p) => x - Math.abs(p.x);
/** Round neck opening: `r` wide, `drop` lower in front, `y` at the nape. */
export const neckline = (y = 1.5, drop = 0.06, r = 0.1): Field => (p) => {
  const yy = y - drop * step(-0.06, 0.06, p.z);
  // Never up the neck or over the face.
  return Math.min(Math.max(yy - p.y, Math.hypot(p.x, p.z + 0.04) - r), 1.572 - p.y);
};
/** Open front: a gap `top` wide (half) at the chest, `low` at the waist. */
export const open = (top: number, low = top): Field => (p) => Math.max(-0.01 - p.z, Math.abs(p.x) - (low + (top - low) * step(1.0, 1.45, p.y)));
/** A torn hem at height `y`: points up to `deep` long. */
export const torn = (y: number, deep: number, seed = 0): Field => (p) => p.y - y - deep * (0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z + 0.03) * 7 + seed) * Math.sin(Math.atan2(p.x, p.z + 0.03) * 17 + seed * 2.3));

function step(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** Smooth noise in -1..1 (grime, folds). */
const noise = (p: Vector3): number => Math.sin(p.x * 23 + 1.3 + 2 * Math.sin(p.y * 9)) * Math.sin(p.y * 19 + p.z * 7) * Math.sin(p.z * 21 + 0.7 + p.x * 5);

/** Dirt: blotches, and darker towards the ground. */
const worn = (p: Vector3, grime = 0.5): number => (1 + grime * 0.34 * (noise(p) - 0.3)) * (1 - grime * 0.22 * (1 - step(0.75, 1.4, p.y)));

const blend = (list: ReadonlyArray<readonly [Weights, number]>): Weights => {
  const m = new Map<number, number>();
  for (const [w, k] of list) for (const [b, v] of w) m.set(b, (m.get(b) ?? 0) + v * k);
  const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((a, [, v]) => a + v, 0) || 1;
  return top.map(([b, v]) => [b, v / sum] as const);
};

/** Hit of a ray: distance, triangle corners and their shares. */
interface Hit { k: number; a: number; b: number; c: number; u: number; v: number }
/** Triangles to shoot rays at, sorted into 5 cm columns over x and y (they may grow). */
class Target {
  private readonly cells = new Map<number, number[]>();
  private done = 0;
  constructor(private readonly pos: number[], private readonly idx: number[]) {}
  private static cell(x: number, y: number): number { return Math.floor(x * 20 + 100) * 1000 + Math.floor(y * 20 + 100); }
  /** First triangle that the ray from `o` along `d` meets within `max` metres. */
  ray(o: Vector3, d: Vector3, max: number): Hit | null {
    const { pos, idx, cells } = this;
    for (let t = this.done; t < idx.length; t += 3) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let k = 0; k < 3; k++) { const x = pos[idx[t + k]! * 3]!, y = pos[idx[t + k]! * 3 + 1]!; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (let i = Math.floor(x0 * 20); i <= Math.floor(x1 * 20); i++) for (let j = Math.floor(y0 * 20); j <= Math.floor(y1 * 20); j++) { const c = Target.cell((i + 0.5) / 20, (j + 0.5) / 20), l = cells.get(c); if (l) l.push(t); else cells.set(c, [t]); }
    }
    this.done = idx.length;
    let out: Hit | null = null, best = max;
    const ex = o.x + d.x * max, ey = o.y + d.y * max;
    for (let i = Math.floor(Math.min(o.x, ex) * 20); i <= Math.floor(Math.max(o.x, ex) * 20); i++) for (let j = Math.floor(Math.min(o.y, ey) * 20); j <= Math.floor(Math.max(o.y, ey) * 20); j++) {
      for (const t of cells.get(Target.cell((i + 0.5) / 20, (j + 0.5) / 20)) ?? []) {
        const a = idx[t]!, B = idx[t + 1]!, C = idx[t + 2]!;
        const ax = pos[a * 3]!, ay = pos[a * 3 + 1]!, az = pos[a * 3 + 2]!, wx = o.x - ax, wy = o.y - ay, wz = o.z - az;
        const e1x = pos[B * 3]! - ax, e1y = pos[B * 3 + 1]! - ay, e1z = pos[B * 3 + 2]! - az, e2x = pos[C * 3]! - ax, e2y = pos[C * 3 + 1]! - ay, e2z = pos[C * 3 + 2]! - az;
        const hx = d.y * e2z - d.z * e2y, hy = d.z * e2x - d.x * e2z, hz = d.x * e2y - d.y * e2x, det = e1x * hx + e1y * hy + e1z * hz;
        if (Math.abs(det) < 1e-13) continue;
        const u = (wx * hx + wy * hy + wz * hz) / det;
        if (u < 0 || u > 1) continue;
        const qx = wy * e1z - wz * e1y, qy = wz * e1x - wx * e1z, qz = wx * e1y - wy * e1x, v = (d.x * qx + d.y * qy + d.z * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const k = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (k > 0 && k < best) { best = k; out = { k, a, b: B, c: C, u, v }; }
      }
    }
    return out;
  }
}

/** The body in its bind pose, seams welded. */
export class BodyShape {
  readonly p: Vector3[] = [];
  readonly n: Vector3[] = [];
  readonly w: Weights[] = [];
  readonly tri: number[] = [];
  private readonly bones = new Map<string, number>();
  private readonly at = new Map<string, Vector3>();
  constructor(meshes: SkinnedMesh[]) {
    const sk = meshes[0]!.skeleton;
    sk.bones.forEach((b, i) => { this.bones.set(b.name, i); this.at.set(b.name, new Vector3().setFromMatrixPosition(new Matrix4().copy(sk.boneInverses[i]!).invert())); });
    const seen = new Map<string, number>();
    for (const mesh of meshes) {
      const g = mesh.geometry, pos = g.attributes.position!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
      const id: number[] = [];
      for (let i = 0; i < pos.count; i++) {
        const v = new Vector3().fromBufferAttribute(pos, i), key = `${Math.round(v.x * 5e3)},${Math.round(v.y * 5e3)},${Math.round(v.z * 5e3)}`;
        let k = seen.get(key);
        if (k === undefined) {
          k = this.p.length;
          seen.set(key, k);
          this.p.push(v);
          this.n.push(new Vector3());
          this.w.push(blend([[[0, 1, 2, 3].map((c) => [si.getComponent(i, c), sw.getComponent(i, c)] as const).filter(([, q]) => q > 0), 1]]));
        }
        id.push(k);
      }
      const ix = g.index;
      for (let t = 0; t < (ix ? ix.count : pos.count); t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => id[ix ? ix.getX(t + k) : t + k]!) as [number, number, number];
        if (a !== b && b !== c && c !== a) this.tri.push(a, b, c);
      }
    }
    this.stitch();
    addNormals(this.p, this.tri, this.n);
  }
  /** The body's rags are a shell a few millimetres off the skin, with a gap all round: the two borders become one. */
  private stitch(): void {
    const { p, w, tri } = this, once = new Map<number, [number, number]>(), up = p.map((_, i) => i);
    for (let t = 0; t < tri.length; t += 3) for (const [i, j] of [[tri[t]!, tri[t + 1]!], [tri[t + 1]!, tri[t + 2]!], [tri[t + 2]!, tri[t]!]] as const) if (!once.delete(j * 1e5 + i)) once.set(i * 1e5 + j, [i, j]);
    // Which shell a vertex belongs to.
    const find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
    for (let t = 0; t < tri.length; t += 3) { up[find(tri[t]!)] = find(tri[t + 1]!); up[find(tri[t]!)] = find(tri[t + 2]!); }
    const rim = [...new Set([...once.values()].flat())], to = new Map<number, number>();
    for (const i of rim) {
      if (to.has(i)) continue;
      let best = 0.02 ** 2, k = -1;
      for (const j of rim) if (!to.has(j) && find(i) !== find(j)) { const d = p[i]!.distanceToSquared(p[j]!); if (d < best) { best = d; k = j; } }
      if (k < 0) continue;
      p[k]!.lerp(p[i]!, 0.5);
      w[k] = blend([[w[k]!, 0.5], [w[i]!, 0.5]]);
      to.set(i, k);
      to.set(k, k);
    }
    const old = tri.splice(0);
    for (let t = 0; t < old.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => to.get(old[t + k]!) ?? old[t + k]!) as [number, number, number]; if (a !== b && b !== c && c !== a) tri.push(a, b, c); }
  }
  bone(name: string): number { return this.bones.get(name) ?? 0; }
  /** A joint in the bind pose. */
  joint(name: string): Vector3 { return (this.at.get(name) ?? new Vector3()).clone(); }

  private flat: number[] = [];
  private target: Target | null = null;
  /** First hit of the ray from `o` along `d` (up to 2 m): point, outward normal, weights. */
  ray(o: Vector3, d: Vector3): { p: Vector3; n: Vector3; w: Weights } | null {
    this.target ??= new Target(this.flat = this.p.flatMap((q) => [q.x, q.y, q.z]), this.tri);
    const h = this.target.ray(o, d, 2);
    if (!h) return null;
    const m = 1 - h.u - h.v;
    return {
      p: o.clone().addScaledVector(d, h.k),
      n: new Vector3().addScaledVector(this.n[h.a]!, m).addScaledVector(this.n[h.b]!, h.u).addScaledVector(this.n[h.c]!, h.v).normalize(),
      w: blend([[this.w[h.a]!, m], [this.w[h.b]!, h.u], [this.w[h.c]!, h.v]]),
    };
  }
  /** Weights of the skin next to `q` (four nearest places). */
  near(q: Vector3): Weights {
    // Places 1 cm apart share an answer (cords have many vertices per ring).
    const key = Math.round(q.x * 100) * 1e6 + Math.round(q.y * 100) * 1e3 + Math.round(q.z * 100), known = this.asked.get(key);
    if (known) return known;
    if (!this.flat.length) this.flat = this.p.flatMap((v) => [v.x, v.y, v.z]);
    const { flat } = this, id = [0, 0, 0, 0], far = [9, 9, 9, 9];
    for (let i = 0, k = 0; k < flat.length; i++, k += 3) {
      const dy = flat[k + 1]! - q.y, dx = flat[k]! - q.x, dz = flat[k + 2]! - q.z, d = dx * dx + dy * dy + dz * dz;
      if (d >= far[3]!) continue;
      let j = 3;
      while (j > 0 && far[j - 1]! > d) { far[j] = far[j - 1]!; id[j] = id[j - 1]!; j--; }
      far[j] = d; id[j] = i;
    }
    const w = blend(id.map((i, j) => [this.w[i]!, 1 / (far[j]! + 1e-6)]));
    this.asked.set(key, w);
    return w;
  }
  private readonly asked = new Map<number, Weights>();
  /**
   * Weights of cloth that hangs below the waist, a smooth function of place alone (the rule of
   * tools/blender/cloth_weights.py): spine and pelvis by height, then the legs, blended across the middle.
   */
  hanging(q: Vector3): Weights {
    const stops = ['pelvis', 'spine_01', 'spine_02', 'spine_03'].map((s) => [this.bone(s), this.at.get(s)!.y] as const);
    const hip = this.at.get('thigh_l')!, knee = this.at.get('calf_l')!;
    let f = 3;
    for (let i = 0; i < 3; i++) if (q.y < stops[i + 1]![1]) { f = i + Math.max(0, (q.y - stops[i]![1]) / (stops[i + 1]![1] - stops[i]![1])); break; }
    const far = step(0.1, 0.3, Math.abs(q.z - hip.z));
    const leg = (1 - step(hip.y - 0.24, hip.y + 0.02, q.y)) * (1 - 0.15 * far);
    const half = 1.05 * hip.x + 0.14 * far, left = step(-half, half, q.x);
    const calf = (1 - step(knee.y - 0.16, knee.y + 0.09, q.y)) * (0.25 + 0.75 * (1 - step(-0.06, 0.06, q.z - knee.z)));
    const w: Array<[number, number]> = stops.map(([b], i) => [b, Math.max(0, 1 - Math.abs(f - i)) * (1 - leg)]);
    for (const [s, k] of [['l', left], ['r', 1 - left]] as const) w.push([this.bone(`thigh_${s}`), leg * k * (1 - calf)], [this.bone(`calf_${s}`), leg * k * calf]);
    return blend([[w, 1]]);
  }
  /** Radius of the convex outline of hips and legs at height `y` towards angle `a` (0 front, positive to +x). */
  outline(y: number, a: number): number {
    const key = Math.round(y * 200);
    let h = this.slices.get(key);
    if (!h) {
      h = new Float32Array(48).fill(0.05);
      for (const v of this.p) {
        if (Math.abs(v.y - y) > 0.05 || Math.abs(v.x) > 0.27) continue;
        for (let k = 0; k < 48; k++) { const f = (k / 48) * Math.PI * 2; h[k] = Math.max(h[k]!, v.x * Math.sin(f) + (v.z - AXIS_Z) * Math.cos(f)); }
      }
      this.slices.set(key, h);
    }
    let r = 1;
    for (let k = 0; k < 48; k++) { const c = Math.cos((k / 48) * Math.PI * 2 - a); if (c > 0.15) r = Math.min(r, h[k]! / c); }
    return r;
  }
  private readonly slices = new Map<number, Float32Array>();
}
/** The middle of the hips, the axis hanging cloth is lofted round. */
const AXIS_Z = -0.03;

function addNormals(p: Vector3[], tri: number[], n: Vector3[]): void {
  const a = new Vector3(), b = new Vector3();
  for (let t = 0; t < tri.length; t += 3) {
    const [i, j, k] = [tri[t]!, tri[t + 1]!, tri[t + 2]!];
    a.subVectors(p[j]!, p[i]!).cross(b.subVectors(p[k]!, p[i]!));
    n[i]!.add(a); n[j]!.add(a); n[k]!.add(a);
  }
  for (const v of n) v.normalize();
}

/** Mean tone of the worn wool picture (linear), divided out of the colours. */
const WOOL = 0.72;
/** Wool repeats per metre (its texture repeats twice more). */
const TILE = 1.3;

interface Bucket { pos: number[]; nor: number[]; uv: number[]; col: number[]; si: number[]; sw: number[]; idx: number[]; target: Target }
const bucket = (): Bucket => { const pos: number[] = [], idx: number[] = []; return { pos, nor: [], uv: [], col: [], si: [], sw: [], idx, target: new Target(pos, idx) }; };
const pushSkin = (b: Bucket, w: Weights): void => { for (let k = 0; k < 4; k++) { b.si.push(w[k]?.[0] ?? 0); b.sw.push(w[k]?.[1] ?? 0); } };

export interface Cut {
  mat: number;
  /** Fields the piece is clipped by, one after the other (each leaves a clean edge). */
  keep: Field[];
  /** Metres off the skin. */
  pad?: number | Field;
  /** Rounds of evening out: more hides the muscles under the cloth. */
  drape?: number;
  /** Bands of another colour inside the piece. */
  trim?: Array<[Field, number]>;
  /** Grime, 0 clean to 1. */
  grime?: number;
  /** Glass: flat facets, each in one of these colours. */
  facet?: number[];
  /** Thickness shown at the edges (default: closed down to the skin). */
  lip?: number;
}
export interface Hang {
  mat: number;
  top: number; hem: number;
  /** Middle and half width of the sheet round the hips in radians (0 front, π back; half π is all round). */
  at?: number; half?: number;
  pad?: number; flare?: number; fold?: number; folds?: number;
  /** Torn points of the hem, metres. */
  jag?: number;
  trim?: Array<[Field, number]>;
  grime?: number;
  cols?: number;
}
export interface Pin { x?: number; y: number; from?: 'front' | 'back' | 'left' | 'right' | 'top'; z?: number; out?: number; roll?: number; upright?: boolean }

/** A found place on the surface; several parts can share one. */
export interface Place { p: Vector3; n: Vector3; w: Weights; upright?: boolean; roll?: number }

const DIR = { front: new Vector3(0, 0, 1), back: new Vector3(0, 0, -1), left: new Vector3(1, 0, 0), right: new Vector3(-1, 0, 0), top: new Vector3(0, 1, 0) };
const UP = new Vector3(0, 1, 0);

/** Sews one outfit onto `body`. */
export class Tailor {
  private readonly out = new Map<string, Bucket>();
  constructor(readonly body: BodyShape, private readonly kit: GearKit) {}

  private of(name: string): Bucket { let b = this.out.get(name); if (!b) this.out.set(name, b = bucket()); return b; }

  /** Clothing cut from the body: see `Cut`. */
  cut(o: Cut): this {
    const { body } = this, pad = o.pad ?? 0.014;
    const P: Vector3[] = [], N: Vector3[] = [], W: Weights[] = [];
    const id = new Map<number, number>();
    const take = (i: number): number => { let k = id.get(i); if (k === undefined) { k = P.length; id.set(i, k); P.push(body.p[i]!); N.push(body.n[i]!); W.push(body.w[i]!); } return k; };
    let tris: Array<[number, number, number, number]> = [];
    for (let t = 0; t < body.tri.length; t += 3) tris.push([take(body.tri[t]!), take(body.tri[t + 1]!), take(body.tri[t + 2]!), o.mat]);
    /** Cuts along the zero line of `f`; what is outside is dropped, or kept in its old colour if `paint` is set. */
    const clip = (f: Field, paint?: number): void => {
      const v = P.map(f), edge = new Map<number, number>(), next: typeof tris = [], q = new Vector3();
      /** Share of the way from `a` to `b` where the line crosses (the fields bend, so halve the way in). */
      const cross = (a: number, b: number): number => {
        let lo = 0, hi = 1;
        for (let s = 0; s < 9; s++) { const m = (lo + hi) / 2; if (f(q.copy(P[a]!).lerp(P[b]!, m)) >= 0 === v[a]! >= 0) lo = m; else hi = m; }
        return (lo + hi) / 2;
      };
      // A corner close to the line moves onto it (no slivers): it then counts for both sides.
      const snap = new Map<number, [number, number]>();
      for (const [a, b, c] of tris) for (const [i, j] of [[a, b], [b, c], [c, a]] as const) {
        if (v[i]! >= 0 === v[j]! >= 0) continue;
        // Points inside stay (a narrow band would close), unless it is a hair's breadth.
        const t = cross(i, j), long = P[i]!.distanceTo(P[j]!);
        const near = (k: number, d: number): boolean => d < (snap.get(k)?.[1] ?? 1) && (v[k]! < 0 ? d < 0.4 : d * long < 0.0015);
        if (near(i, t)) snap.set(i, [j, t]);
        if (near(j, 1 - t)) snap.set(j, [i, 1 - t]);
      }
      const moved = [...snap].map(([i, [j, t]]) => [i, P[i]!.clone().lerp(P[j]!, t), N[i]!.clone().lerp(N[j]!, t).normalize(), blend([[W[i]!, 1 - t], [W[j]!, t]])] as const);
      for (const [i, p, n, w] of moved) { P[i] = p; N[i] = n; W[i] = w; v[i] = 0; }
      const side = (i: number): number => (snap.has(i) ? 0 : v[i]! >= 0 ? 1 : -1);
      const mid = (a: number, b: number): number => {
        const key = Math.min(a, b) * 1e5 + Math.max(a, b);
        let k = edge.get(key);
        if (k === undefined) {
          const t = cross(a, b);
          k = P.length;
          edge.set(key, k);
          P.push(P[a]!.clone().lerp(P[b]!, t));
          N.push(N[a]!.clone().lerp(N[b]!, t).normalize());
          W.push(blend([[W[a]!, 1 - t], [W[b]!, t]]));
        }
        return k;
      };
      const put = (a: number, b: number, c: number, inside: boolean, m: number): void => { if (inside) next.push([a, b, c, paint ?? m]); else if (paint !== undefined) next.push([a, b, c, m]); };
      for (const [a, b, c, m] of tris) {
        const ring = [a, b, c], sides = ring.map(side), plus = sides.filter((s) => s > 0).length, minus = sides.filter((s) => s < 0).length;
        if (!minus && plus) put(a, b, c, true, m);
        else if (!plus && minus) put(a, b, c, false, m);
        else if (!plus) { const p = P[a]!.clone().add(P[b]!).add(P[c]!).divideScalar(3); put(a, b, c, f(p) >= 0, m); }
        else if (plus + minus === 2) {
          // One corner on the line: cut through the opposite edge.
          const o = sides.indexOf(0), [x, y, z] = [ring[o]!, ring[(o + 1) % 3]!, ring[(o + 2) % 3]!], k = mid(y, z);
          put(x, y, k, side(y) > 0, m);
          put(x, k, z, side(z) > 0, m);
        } else {
          const o = sides.findIndex((s) => (s > 0) === (plus === 1)), [x, y, z] = [ring[o]!, ring[(o + 1) % 3]!, ring[(o + 2) % 3]!], xy = mid(x, y), xz = mid(x, z);
          put(x, xy, xz, plus === 1, m);
          put(xy, y, z, plus !== 1, m);
          put(xy, z, xz, plus !== 1, m);
        }
      }
      tris = next;
    };
    /** Splits edges a narrow band crosses without touching their ends, so bands and straps keep clean lines. */
    const refine = (f: Field): void => {
      for (let round = 0; round < 4; round++) {
        const v = P.map(f), cutAt = new Map<number, number>(), q = new Vector3();
        const split = (i: number, j: number): number => {
          // Fields measure metres, more or less: far from the line there is nothing to find.
          if (v[i]! >= 0 !== v[j]! >= 0) return -1;
          const long = P[i]!.distanceTo(P[j]!);
          if (long < 0.006 || Math.min(Math.abs(v[i]!), Math.abs(v[j]!)) > long * 3) return -1;
          const a = Math.min(i, j), b = Math.max(i, j), k = a * 1e5 + b, known = cutAt.get(k);
          if (known !== undefined) return known;
          let at = -1;
          {
            let best = 0, t = 0;
            for (let s = 1; s < 6; s++) { const g = f(q.copy(P[a]!).lerp(P[b]!, s / 6)); if (g >= 0 !== v[a]! >= 0 && Math.abs(g) >= best) { best = Math.abs(g); t = s / 6; } }
            if (t) {
              at = P.length;
              P.push(P[a]!.clone().lerp(P[b]!, t));
              N.push(N[a]!.clone().lerp(N[b]!, t).normalize());
              W.push(blend([[W[a]!, 1 - t], [W[b]!, t]]));
            }
          }
          cutAt.set(k, at);
          return at;
        };
        const next: typeof tris = [], had = P.length;
        for (const [a, b, c, m] of tris) {
          const ab = split(a, b), bc = split(b, c), ca = split(c, a), n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
          if (!n) next.push([a, b, c, m]);
          else if (n === 3) next.push([a, ab, ca, m], [ab, b, bc, m], [ca, bc, c, m], [ab, bc, ca, m]);
          else {
            // Turn the triangle so that its first edge is split (and its last one is not).
            const [x, y, z, xy, yz] = ab >= 0 && ca < 0 ? [a, b, c, ab, bc] : bc >= 0 && ab < 0 ? [b, c, a, bc, ca] : [c, a, b, ca, ab];
            if (yz < 0) next.push([x, xy, z, m], [xy, y, z, m]);
            else next.push([xy, y, yz, m], [x, xy, yz, m], [x, yz, z, m]);
          }
        }
        tris = next;
        if (P.length === had) break;
      }
    };
    for (const f of o.keep) { refine(f); clip(f); }
    for (const [f, m] of o.trim ?? []) { refine(f); clip(f, m); }
    if (!tris.length) return this;

    // Edges used once are the piece's border.
    const used = new Map<number, [number, number]>();
    for (const [a, b, c] of tris) for (const [i, j] of [[a, b], [b, c], [c, a]] as const) if (!used.delete(j * 1e5 + i)) used.set(i * 1e5 + j, [i, j]);
    const border = new Map<number, number[]>();
    for (const [i, j] of used.values()) { border.set(i, [...(border.get(i) ?? []), j]); border.set(j, [...(border.get(j) ?? []), i]); }
    const links = new Map<number, Set<number>>();
    for (const [a, b, c] of tris) for (const [i, j] of [[a, b], [b, c], [c, a]] as const) { (links.get(i) ?? links.set(i, new Set()).get(i)!).add(j); (links.get(j) ?? links.set(j, new Set()).get(j)!).add(i); }
    const padOf = (i: number): number => typeof pad === 'number' ? pad : pad(P[i]!);
    // It lies over everything already worn there.
    const below0 = this.surface(), least = P.map((p, i) => { if (!links.has(i)) return 0; const under = below0(p, N[i]!); return Math.max(padOf(i), under && under + 0.005); });
    // Drape: even out, but only outwards along the normal, so edges and bands stay where they were cut.
    const off = least.slice(), at = new Float64Array(P.length * 3), ids = [...links.keys()], ring = ids.map((i) => border.get(i) ?? [...links.get(i)!]);
    const settle = (): void => { for (const i of ids) { const p = P[i]!, n = N[i]!, d = off[i]!; at[i * 3] = p.x + n.x * d; at[i * 3 + 1] = p.y + n.y * d; at[i * 3 + 2] = p.z + n.z * d; } };
    settle();
    for (let r = 0; r < (o.drape ?? 0) * 2; r++) {
      ids.forEach((i, e) => {
        const near = ring[e]!, p = P[i]!, n = N[i]!;
        let x = 0, y = 0, z = 0;
        for (const j of near) { x += at[j * 3]!; y += at[j * 3 + 1]!; z += at[j * 3 + 2]!; }
        const k = near.length, d = (x / k - p.x) * n.x + (y / k - p.y) * n.y + (z / k - p.z) * n.z;
        off[i] = Math.max(least[i]!, d * 0.8 + off[i]! * 0.2);
      });
      settle();
    }
    const Q = P.map((p, i) => (links.has(i) ? p.clone().addScaledVector(N[i]!, off[i]!) : p));
    const flat = tris.flatMap(([a, b, c]) => [a, b, c]);
    const nor = P.map(() => new Vector3());
    addNormals(Q, flat, nor);
    // Folds are darker, and the rim.
    const shade = Q.map((q, i) => {
      const near = links.get(i);
      if (!near) return 1;
      const m = new Vector3();
      for (const j of near) m.add(Q[j]!);
      const hollow = m.divideScalar(near.size).sub(q).dot(nor[i]!);
      return (border.has(i) ? 0.72 : 1) * (1 - Math.min(0.3, Math.max(-0.1, hollow * 22))) * worn(q, o.grime);
    });
    if (o.facet) this.glass(Q, W, tris, o.facet);
    else this.sheet(Q, nor, W, tris, shade);
    // The rim closes the edge down to the skin.
    const lip = o.lip ?? 1;
    if (lip > 0) {
      const RP: Vector3[] = [], RN: Vector3[] = [], RW: Weights[] = [], RT: typeof tris = [], colour = new Map<number, number>();
      for (const [a, b, c, m] of tris) { colour.set(a, m); colour.set(b, m); colour.set(c, m); }
      for (const [a, b] of used.values()) {
        const k = RP.length;
        const inner = (i: number): Vector3 => Q[i]!.clone().lerp(P[i]!.clone().addScaledVector(N[i]!, -0.002), lip);
        RP.push(Q[a]!, inner(a), Q[b]!, inner(b));
        const n = RP[k + 1]!.clone().sub(Q[a]!).cross(Q[b]!.clone().sub(Q[a]!)).normalize();
        RN.push(n, n, n, n);
        RW.push(W[a]!, W[a]!, W[b]!, W[b]!);
        RT.push([k, k + 1, k + 2, colour.get(a)!], [k + 2, k + 1, k + 3, colour.get(a)!]);
      }
      this.sheet(RP, RN, RW, RT, RP.map(() => 0.6));
    }
    return this;
  }

  /** How far the cloth already worn stands off the skin at a place, along the normal (0: bare). */
  private surface(): (p: Vector3, n: Vector3) => number {
    const b = this.out.get('cloth');
    if (!b) return () => 0;
    const o = new Vector3(), d = new Vector3();
    return (p, n) => {
      const hit = b.target.ray(o.copy(p).addScaledVector(n, 0.09), d.copy(n).negate(), 0.09);
      return hit ? 0.09 - hit.k : 0;
    };
  }

  /** Writes triangles into the cloth mesh; wool runs over them along their main axis. */
  private sheet(P: Vector3[], N: Vector3[], W: Weights[], tris: Array<[number, number, number, number]>, shade: number[]): void {
    const b = this.of('cloth'), done = new Map<number, number>(), c = new Color(), n = new Vector3(), e = new Vector3();
    for (const t of tris) {
      n.subVectors(P[t[1]]!, P[t[0]]!).cross(e.subVectors(P[t[2]]!, P[t[0]]!));
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), axis = ay > ax && ay > az ? 1 : ax > az ? 0 : 2;
      for (let k = 0; k < 3; k++) {
        const i = t[k]!, key = (t[3] * 3 + axis) * 1e5 + i;
        let v = done.get(key);
        if (v === undefined) {
          v = b.pos.length / 3;
          done.set(key, v);
          const p = P[i]!, q = N[i]!, s = shade[i]! / WOOL;
          c.setHex(t[3]);
          b.pos.push(p.x, p.y, p.z);
          b.nor.push(q.x, q.y, q.z);
          b.uv.push((axis === 0 ? p.z : p.x) * TILE, (axis === 1 ? p.z : p.y) * TILE);
          b.col.push(c.r * s, c.g * s, c.b * s);
          pushSkin(b, W[i]!);
        }
        b.idx.push(v);
      }
    }
  }

  /** Flat facets in the plain paint. */
  private glass(P: Vector3[], W: Weights[], tris: Array<[number, number, number, number]>, colours: number[]): void {
    const b = this.of('paint'), n = new Vector3(), e = new Vector3(), c = new Color(), [u0, v0, u1, v1] = cellRect(0);
    for (const t of tris) {
      n.subVectors(P[t[1]]!, P[t[0]]!).cross(e.subVectors(P[t[2]]!, P[t[0]]!)).normalize();
      const h = Math.abs(Math.sin(P[t[0]]!.x * 91.3 + P[t[1]]!.y * 173.1 + P[t[2]]!.z * 57.7) * 437.5) % 1;
      c.setHex(colours[Math.floor(h * colours.length)]!);
      for (let k = 0; k < 3; k++) {
        const p = P[t[k]!]!;
        b.idx.push(b.pos.length / 3);
        b.pos.push(p.x, p.y, p.z);
        b.nor.push(n.x, n.y, n.z);
        b.uv.push((u0 + u1) / 2, (v0 + v1) / 2);
        b.col.push(c.r, c.g, c.b);
        pushSkin(b, W[t[k]!]!);
      }
    }
  }

  /** Mirror pieces already in place in the bind pose, rigid on `bone`. */
  shards(g: BufferGeometry, colours: number[], bone: string): this {
    const pos = (g.index ? g.toNonIndexed() : g).attributes.position!, P: Vector3[] = [], tris: Array<[number, number, number, number]> = [];
    for (let i = 0; i < pos.count; i++) { P.push(new Vector3().fromBufferAttribute(pos, i)); if (i % 3 === 2) tris.push([i - 2, i - 1, i, 0]); }
    this.glass(P, P.map((): Weights => [[this.body.bone(bone), 1]]), tris, colours);
    return this;
  }

  /** Cloth that hangs from the waist: coat tails, aprons, skirts, loincloths. */
  hang(o: Hang): this {
    const { body } = this, at = o.at ?? Math.PI, half = o.half ?? Math.PI, round = half > 3.1;
    const cols = o.cols ?? Math.max(6, Math.round(half * 9)), rows = Math.max(3, Math.round((o.top - o.hem) / 0.08));
    const P: Vector3[] = [], W: Weights[] = [], tris: Array<[number, number, number, number]> = [];
    const reach: number[] = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const k = r / rows, a = at + (c / cols - 0.5) * 2 * half;
      const tip = o.jag && r === rows ? o.jag * (0.35 + 0.65 * Math.abs(Math.sin(c * 2.4 + at))) * (c % 2 ? 1 : 0.15) : 0;
      const y = o.top + (o.hem - o.top) * k;
      // Hangs from the widest place above it.
      const d = reach[c] = Math.max(reach[c] ?? 0, body.outline(y, a) + (o.pad ?? 0.02));
      const rr = d + (o.flare ?? 0.05) * k + (o.fold ?? 0.012) * k * Math.cos((c / cols) * Math.PI * 2 * (o.folds ?? 5));
      const p = new Vector3(Math.sin(a) * rr, y + (o.jag ? o.jag * 0.5 : 0) * k - tip, AXIS_Z + Math.cos(a) * rr);
      P.push(p);
      // At the waist it moves with the hips under it, further down it hangs.
      const free = step(0.03, 0.24, o.top - p.y), rest = body.hanging(p);
      W.push(free < 1 ? blend([[body.near(p), 1 - free], [rest, free]]) : rest);
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * (cols + 1) + c, j = i + cols + 1;
      tris.push([i, j, i + 1, o.mat], [i + 1, j, j + 1, o.mat]);
    }
    for (const t of tris) for (const [f, m] of o.trim ?? []) if (f(P[t[0]]!) + f(P[t[1]]!) + f(P[t[2]]!) >= 0) t[3] = m;
    const N = P.map(() => new Vector3());
    addNormals(P, tris.flatMap(([a, b, c]) => [a, b, c]), N);
    if (round) for (let r = 0; r <= rows; r++) { const i = r * (cols + 1), n = N[i]!.clone().add(N[i + cols]!).normalize(); N[i]!.copy(n); N[i + cols]!.copy(n); }
    const shade = P.map((p, i) => {
      const r = Math.floor(i / (cols + 1)) / rows, c = i % (cols + 1);
      return (1 - 0.3 * r * (0.5 + 0.5 * -Math.cos((c / cols) * Math.PI * 2 * (o.folds ?? 5)))) * (r === 1 || (!round && (c === 0 || c === cols)) ? 0.72 : 1) * worn(p, o.grime);
    });
    this.sheet(P, N, W, tris, shade);
    return this;
  }

  /** A place on whatever is outermost there, skin or cloth (and its weights), `out` metres off it. */
  on(o: Pin): Place {
    const d = DIR[o.from ?? 'front'], from = new Vector3(o.x ?? 0, o.y, o.z ?? AXIS_Z);
    const start = from.clone().addScaledVector(d, d.y ? 1 : 0.8), back = d.clone().negate(), b = this.out.get('cloth');
    let hit = this.body.ray(start, back) ?? { p: from, n: d.clone(), w: this.body.near(from) };
    const over = b?.target.ray(start, back, start.distanceTo(hit.p));
    if (b && over) {
      const mix = (at: (i: number) => Weights): Weights => blend([[at(over.a), 1 - over.u - over.v], [at(over.b), over.u], [at(over.c), over.v]]);
      const nor = (i: number, k: number): Vector3 => new Vector3(b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]).multiplyScalar(k);
      const n = nor(over.a, 1 - over.u - over.v).add(nor(over.b, over.u)).add(nor(over.c, over.v)).normalize();
      hit = { p: start.clone().addScaledVector(back, over.k), n: n.dot(d) < 0 ? n.negate() : n, w: mix((i) => [0, 1, 2, 3].map((k) => [b.si[i * 4 + k]!, b.sw[i * 4 + k]!] as const)) };
    }
    return { p: hit.p.addScaledVector(hit.n, o.out ?? 0), n: hit.n, w: hit.w, upright: o.upright, roll: o.roll };
  }
  /** Rigid small things (built facing +z, +y up) stuck on the surface: buttons, buckles, plates, sticks. */
  pin(g: BufferGeometry, mat: Mat, o: Pin | Place): this {
    const h = 'p' in o ? o : this.on(o);
    const n = h.upright ? h.n.clone().setY(0).normalize() : h.n;
    const x = new Vector3().crossVectors(UP, n);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    const m = new Matrix4().makeBasis(x, new Vector3().crossVectors(n, x), n).setPosition(h.p);
    if (h.roll) g.rotateZ(h.roll);
    return this.add(g.applyMatrix4(m), mat, () => h.w);
  }
  /** Any geometry already in place in the bind pose; `w`: a bone's name (rigid) or the skin next to each vertex. */
  add(g: BufferGeometry, mat: Mat, w: string | ((p: Vector3) => Weights) = (p) => this.body.near(p)): this {
    const of: (p: Vector3) => Weights = typeof w === 'string' ? () => [[this.body.bone(w), 1]] : w;
    const flat = g.index ? g.toNonIndexed() : g;
    if (!flat.attributes.normal) flat.computeVertexNormals();
    if (typeof mat === 'number') {
      const pos = flat.attributes.position!, nor = flat.attributes.normal!, P: Vector3[] = [], N: Vector3[] = [], W: Weights[] = [], tris: Array<[number, number, number, number]> = [];
      for (let i = 0; i < pos.count; i++) { P.push(new Vector3().fromBufferAttribute(pos, i)); N.push(new Vector3().fromBufferAttribute(nor, i)); W.push(of(P[i]!)); if (i % 3 === 2) tris.push([i - 2, i - 1, i, mat]); }
      this.sheet(P, N, W, tris, P.map((p) => 1 + 0.12 * (noise(p) - 0.2)));
      return this;
    }
    const m = this.kit[mat], glow = ((m.userData.baseEmissive as number | undefined) ?? m.emissiveIntensity) * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.3;
    const name = glow || m.transparent ? mat : m.metalness >= 0.6 ? 'metal' : 'paint';
    if (!glow && !m.transparent) paintPart(flat, m.color.getHex(), KIT_CELLS[mat]);
    const b = this.of(name), k = b.pos.length / 3, pos = flat.attributes.position!, nor = flat.attributes.normal!, uv = flat.attributes.uv, col = flat.attributes.color, v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      b.pos.push(v.x, v.y, v.z);
      b.nor.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      b.uv.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      b.col.push(col?.getX(i) ?? 1, col?.getY(i) ?? 1, col?.getZ(i) ?? 1);
      pushSkin(b, of(v));
      b.idx.push(k + i);
    }
    return this;
  }
  /** A cord, cable, strap or root through these places, taking the skin's motion along its way. */
  cord(pts: Vector3[], r: number, mat: Mat, seg = 16, w?: string): this {
    return this.add(new TubeGeometry(new CatmullRomCurve3(pts), seg, r, 6, false), mat, w);
  }

  /** A cable from `a` to `b` on the surface that bows out by `bow`; its ends stay plugged in however the body bends. */
  cable(a: Pin | Place, b: Pin | Place, bow: number, r: number, mat: Mat, sag = 0): this {
    const A = 'p' in a ? a : this.on(a), B = 'p' in b ? b : this.on(b);
    const curve = new CubicBezierCurve3(A.p, A.p.clone().addScaledVector(A.n, bow * 1.25).addScaledVector(UP, -sag), B.p.clone().addScaledVector(B.n, bow * 1.25).addScaledVector(UP, -sag), B.p);
    const line = curve.getPoints(24);
    return this.add(new TubeGeometry(curve, 24, r, 6, false), mat, (p) => {
      let k = 0, d = Infinity;
      line.forEach((q, i) => { const e = q.distanceToSquared(p); if (e < d) { d = e; k = i / 24; } });
      return blend([[A.w, 1 - k], [B.w, k]]);
    });
  }
  /** Strands wound round an arm (`x0` to `x1` out along it) or anything along x: roots, bandages, cables. */
  coil(side: 1 | -1, x0: number, x1: number, turns: number, r: number, mat: Mat, start = 0, out = 0.004): this {
    const pts: Vector3[] = [], n = Math.ceil(Math.abs(turns) * 10);
    const c0 = this.body.joint(side > 0 ? 'lowerarm_l' : 'lowerarm_r');
    for (let i = 0; i <= n; i++) {
      const x = side * (x0 + ((x1 - x0) * i) / n), a = start + (i / n) * turns * Math.PI * 2;
      const d = new Vector3(0, Math.cos(a), Math.sin(a)), o = new Vector3(x, c0.y - 0.008, c0.z);
      const hit = this.body.ray(o.clone().addScaledVector(d, 0.3), d.clone().negate());
      pts.push((hit?.p ?? o).clone().addScaledVector(d, r * 0.6 + out));
    }
    return this.cord(pts, r, mat, n * 2);
  }

  /** The finished geometry per material name. */
  finish(): Map<string, BufferGeometry> {
    const res = new Map<string, BufferGeometry>();
    for (const [name, b] of this.out) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(b.pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(b.nor), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array(b.uv), 2));
      g.setAttribute('color', new BufferAttribute(new Float32Array(b.col), 3));
      g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(b.si), 4));
      g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(b.sw), 4));
      g.setIndex(b.idx);
      res.set(name, g);
    }
    return res;
  }
}

/** The skinned skin and clothing meshes of a body (without the eyes). */
export function bodyMeshes(model: Object3D): SkinnedMesh[] {
  const out: SkinnedMesh[] = [];
  model.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh && !o.name.startsWith('Eyes') && !o.userData.wear) out.push(o as SkinnedMesh); });
  return out;
}

const shapes = new Map<string, BodyShape>();
export function bodyShape(model: Object3D): BodyShape {
  const meshes = bodyMeshes(model), key = meshes[0]?.geometry.uuid ?? '';
  let s = shapes.get(key);
  if (!s) shapes.set(key, s = new BodyShape(meshes));
  return s;
}

const sewn = new Map<string, Map<string, BufferGeometry>>();
/** Dresses `model`: outfit `key` is sewn once per body mesh, then every view gets its skinned meshes on its own skeleton. */
export function dress(model: Object3D, key: string, kit: GearKit, cloth: LitMaterial, castShadow: boolean, sew: (t: Tailor) => void): SkinnedMesh[] {
  const host = bodyMeshes(model)[0];
  if (!host) return [];
  const id = `${host.geometry.uuid}|${key}`;
  let parts = sewn.get(id);
  if (!parts) {
    const t = new Tailor(bodyShape(model), kit);
    sew(t);
    sewn.set(id, parts = t.finish());
  }
  return [...parts].map(([name, g]) => {
    const own = name === 'cloth' || name === 'paint' || name === 'metal';
    const mesh = new SkinnedMesh(g, name === 'cloth' ? cloth : kit[name as keyof GearKit]);
    mesh.userData.wear = true;
    mesh.castShadow = castShadow && own;
    mesh.boundingSphere = host.boundingSphere?.clone() ?? new Sphere(new Vector3(0, 0.9, 0), 1.7);
    host.parent!.add(mesh);
    mesh.bind(host.skeleton, host.bindMatrix);
    return mesh;
  });
}

/** Hangs a rigid group on `bone`, upright at `at` in the bind pose (`upright`: upright in the pose it is built in, a flame). */
export function hold(model: Object3D, bone: string, g: Object3D, at: Vector3, upright = false): void {
  const host = bodyMeshes(model)[0], i = host?.skeleton.bones.findIndex((b) => b.name === bone) ?? -1;
  if (!host || i < 0) return;
  new Matrix4().copy(host.skeleton.boneInverses[i]!).multiply(new Matrix4().makeTranslation(at)).decompose(g.position, g.quaternion as Quaternion, g.scale);
  host.skeleton.bones[i]!.add(g);
  if (upright) g.quaternion.copy(modelQuat(host.skeleton.bones[i]!, model, new Quaternion())).invert();
}
