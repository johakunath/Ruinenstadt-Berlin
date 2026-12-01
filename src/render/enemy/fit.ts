// ---------------------------------------------------------------- WP5 step 3: clothes fitted to the body

import { BufferGeometry, Float32BufferAttribute, Matrix4, type Object3D, Quaternion, type SkinnedMesh, Vector3 } from 'three';
import { lerp } from '../../sim/math';
import type { GearKit, Part } from './kit';

/**
 * One cross-section of a fitted shell in model space: centre, the side axis `u`, the front axis `w` (+z in
 * an upright body) and the two radii. Angle 0 on a ring is the front, positive towards +u.
 */
interface Ring { c: Vector3; u: Vector3; w: Vector3; ru: number; rw: number }

/**
 * The zombie body in the pose it holds while gear is built (the first idle frame, `inIdle`), in model space,
 * with the bone that moves each vertex most. Clothes are fitted to it, so a coat follows this kind's
 * proportions (SHAPE) instead of being a cylinder at a guessed place.
 */
export class BodyFit {
  readonly pts: Vector3[] = [];
  readonly bone: string[] = [];
  /** Centre between the eyes: faces (moustaches, snouts) are placed from it; the face looks down in idle. */
  readonly eyes = new Vector3();
  constructor(private readonly model: Object3D) {
    let mesh: SkinnedMesh | undefined, eyes: SkinnedMesh | undefined;
    model.traverse((o) => {
      if (!(o as SkinnedMesh).isSkinnedMesh) return;
      if (o.name === 'Eyes') eyes = o as SkinnedMesh; else mesh ??= o as SkinnedMesh;
    });
    const toModel = new Matrix4();
    if (eyes) {
      toModel.copy(model.matrixWorld).invert().multiply(eyes.matrixWorld);
      const n = eyes.geometry.attributes.position!.count, v = new Vector3();
      for (let i = 0; i < n; i++) this.eyes.add(eyes.getVertexPosition(i, v).applyMatrix4(toModel));
      this.eyes.multiplyScalar(1 / Math.max(1, n));
    }
    if (!mesh) return;
    const g = mesh.geometry, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!;
    toModel.copy(model.matrixWorld).invert().multiply(mesh.matrixWorld);
    for (let i = 0; i < g.attributes.position!.count; i++) {
      let best = 0, bw = -1;
      for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > bw) { bw = w; best = si.getComponent(i, j); } }
      this.bone.push(mesh.skeleton.bones[best]?.name ?? '');
      this.pts.push(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(toModel));
    }
  }
  /** A bone's position in model space. */
  at(name: string): Vector3 {
    const v = new Vector3();
    this.model.getObjectByName(name)?.getWorldPosition(v);
    return this.model.worldToLocal(v);
  }
  /** Bounding box centre and size of the vertices of these bones. */
  box(bones: string[]): { c: Vector3; min: Vector3; max: Vector3 } {
    const set = new Set(bones), min = new Vector3(9, 9, 9), max = new Vector3(-9, -9, -9);
    this.pts.forEach((p, i) => { if (set.has(this.bone[i]!)) { min.min(p); max.max(p); } });
    return { c: min.clone().add(max).multiplyScalar(0.5), min, max };
  }
  /**
   * `n + 1` rings along `from` → `to` (t 0..1, here `t0`..`t1`) round the vertices of `bones`: each ring is the
   * smallest axis-aligned ellipse round the box of its slice that holds every vertex, plus `pad`.
   */
  rings(bones: string[], from: Vector3, to: Vector3, n: number, t0 = 0, t1 = 1, pad = 0.03): Ring[] {
    const set = new Set(bones);
    const axis = to.clone().sub(from);
    const len = axis.length();
    axis.normalize();
    const u = new Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
    const w = new Vector3().crossVectors(u, axis);
    const bins: Array<Array<[number, number]>> = Array.from({ length: n }, () => []);
    const d = new Vector3();
    this.pts.forEach((p, i) => {
      if (!set.has(this.bone[i]!)) return;
      d.copy(p).sub(from);
      const t = d.dot(axis) / len;
      if (t < t0 || t > t1) return;
      bins[Math.min(n - 1, Math.floor(((t - t0) / (t1 - t0)) * n))]!.push([d.dot(u), d.dot(w)]);
    });
    const out: Ring[] = [];
    for (let k = 0; k <= n; k++) {
      const slice = [...(bins[k - 1] ?? []), ...(bins[k] ?? [])];
      const t = t0 + ((t1 - t0) * k) / n;
      let a = 9, b = -9, c = 9, e = -9;
      for (const [x, y] of slice) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
      if (!slice.length) { a = c = -0.05; b = e = 0.05; }
      const cu = (a + b) / 2, cw = (c + e) / 2;
      let hu = Math.max(0.03, (b - a) / 2), hw = Math.max(0.03, (e - c) / 2);
      let s = 0;
      for (const [x, y] of slice) s = Math.max(s, Math.hypot((x - cu) / hu, (y - cw) / hw));
      if (s > 1) { hu *= s; hw *= s; }
      out.push({ c: from.clone().addScaledVector(axis, t * len).addScaledVector(u, cu).addScaledVector(w, cw), u: u.clone(), w: w.clone(), ru: hu + pad, rw: hw + pad });
    }
    // Smooth the radii a little (never below the fit), so the shell has no dents between slices.
    for (let k = 1; k < out.length - 1; k++) {
      const r = out[k]!, p = out[k - 1]!, q = out[k + 1]!;
      r.ru = Math.max(r.ru, (p.ru + q.ru) / 2 - 0.005);
      r.rw = Math.max(r.rw, (p.rw + q.rw) / 2 - 0.005);
    }
    return out;
  }
}

/** A ring between `a` and `b` (`k` 0..1), or along a ring list at fractional index `f`. */
function ringLerp(a: Ring, b: Ring, k: number): Ring {
  return { c: a.c.clone().lerp(b.c, k), u: a.u.clone().lerp(b.u, k).normalize(), w: a.w.clone().lerp(b.w, k).normalize(), ru: lerp(a.ru, b.ru, k), rw: lerp(a.rw, b.rw, k) };
}
export function ringAt(rings: Ring[], f: number): Ring {
  const i = Math.max(0, Math.min(rings.length - 2, Math.floor(f)));
  return ringLerp(rings[i]!, rings[i + 1]!, Math.max(0, Math.min(1, f - i)));
}
/** The same ring grown by `k` and `dr`, moved by (dx, dy, dz) in model space. */
export function ringGrow(r: Ring, k: number, dr = 0, dx = 0, dy = 0, dz = 0): Ring {
  return { c: r.c.clone().add(new Vector3(dx, dy, dz)), u: r.u.clone(), w: r.w.clone(), ru: r.ru * k + dr, rw: r.rw * k + dr };
}
/** A level ring (model axes) under `r`: `dy` down, `dz` forward, with its own radii (a coat skirt). */
export function ringDrop(r: Ring, dy: number, dz: number, ru: number, rw: number, dx = 0): Ring {
  return { c: r.c.clone().add(new Vector3(dx, -dy, dz)), u: new Vector3(1, 0, 0), w: new Vector3(0, 0, 1), ru, rw };
}
/** A point on a ring at angle `a` (0 = front), pushed out by `out`. */
function ringPoint(r: Ring, a: number, out = 0): Vector3 {
  return r.c.clone().addScaledVector(r.u, (r.ru + out) * Math.sin(a)).addScaledVector(r.w, (r.rw + out) * Math.cos(a));
}

/** Builds an indexed grid of `rows` × (`cols` + 1) vertices, faces turned outwards (away from `centre` of row 0), so one-sided materials show. */
function grid(pos: number[], uv: number[], rows: number, cols: number, centre: Vector3): BufferGeometry {
  const idx: number[] = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + cols + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const v = (k: number): Vector3 => new Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const [a, b, c] = [v(idx[0]!), v(idx[1]!), v(idx[2]!)];
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  if (n.dot(a.clone().sub(centre)) < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2]!, idx[k + 1]!];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A surface through `rings`, open by `gap` (radians, centred on the front; a number per ring for a coat that
 * opens below the waist), relative to `origin` (the bone it is mounted on). `jag`: the last ring's edge is
 * torn into points that hang this far (fur, rags).
 */
export function shell(rings: Ring[], origin: Vector3, gap: number | number[] = 0, seg = 20, jag = 0): BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  rings.forEach((r, i) => {
    const g = typeof gap === 'number' ? gap : gap[i] ?? 0;
    for (let j = 0; j <= seg; j++) {
      const a = g / 2 + (j / seg) * (Math.PI * 2 - g);
      const p = ringPoint(r, a).sub(origin);
      if (jag && i === rings.length - 1) p.y -= (j % 2) * jag * (0.6 + 0.4 * Math.sin(j * 2.3));
      pos.push(p.x, p.y, p.z);
      uv.push(j / seg, i / Math.max(1, rings.length - 1));
    }
  });
  return grid(pos, uv, rings.length, seg, rings[0]!.c.clone().sub(origin));
}
/** A strip over `rings` from angle `a0` (first ring) to `a1` (last ring), `half` radians wide, `out` above the shell: sashes, trims, bands. */
export function strip(rings: Ring[], origin: Vector3, a0: number, a1: number, half: number, out = 0.012, seg = 4): BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  rings.forEach((r, i) => {
    const m = rings.length > 1 ? i / (rings.length - 1) : 0;
    const a = lerp(a0, a1, m);
    for (let j = 0; j <= seg; j++) {
      const p = ringPoint(r, a - half + (2 * half * j) / seg, out).sub(origin);
      pos.push(p.x, p.y, p.z);
      uv.push(j / seg, m);
    }
  });
  return grid(pos, uv, rings.length, seg, rings[0]!.c.clone().sub(origin));
}
/** A band round the shell between fractional ring indices `f0` and `f1` (reflective bands, cuffs, belts). */
export const band = (rings: Ring[], origin: Vector3, f0: number, f1: number, out = 0.012, gap = 0): BufferGeometry =>
  shell([ringGrow(ringAt(rings, f0), 1, out), ringGrow(ringAt(rings, f1), 1, out)], origin, gap);
/** `g` placed on the shell at fractional ring `f`, angle `a`, facing out (+z of `g` along the surface normal). */
export function onShell(g: BufferGeometry, rings: Ring[], origin: Vector3, f: number, a: number, out = 0.008): BufferGeometry {
  const r = ringAt(rings, f);
  const p = ringPoint(r, a, out).sub(origin);
  const n = r.u.clone().multiplyScalar(Math.sin(a) / r.ru).addScaledVector(r.w, Math.cos(a) / r.rw).normalize();
  return g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n)).translate(p.x, p.y, p.z);
}

/** How a fitted coat is cut. Heights are model meters (the zombie's knee is near 0.45, its calf near 0.3). */
interface CoatCut {
  mat: keyof GearKit;
  /** Bulk over the chest and belly. */
  pad?: number;
  /** Hem height of the skirt (none: the coat ends at the waist), its extra width there and the front opening at the hem. */
  hem?: number; flare?: number; open?: number;
  /** Sleeves: to the wrist, to the elbow or none. */
  sleeves?: 'full' | 'upper' | 'none';
  /** A stand collar in this material. */
  collar?: keyof GearKit;
  /** Torn hems (fur, rags). */
  jag?: number;
}
/** The rings of a fitted coat per part, and the parts to mount per bone (callers add buttons, bands and trims). */
export interface Coat {
  chest: Ring[]; belly: Ring[]; skirt: Ring[]; arm: Record<'upperarm_l' | 'upperarm_r' | 'lowerarm_l' | 'lowerarm_r', Ring[]>; collar: Ring[];
  /** Mount bone → its position (shell origin) and parts. */
  parts: Map<string, Part[]>;
  o(bone: string): Vector3;
  add(bone: string, ...parts: Part[]): void;
}
/**
 * WP5 step 3: a coat that follows this body (Johannes: the Brandmeister's clothes clipped through his body).
 * Chest on spine_03, belly on spine_01 (overlapping, so the waist bends without a gap), the skirt on the pelvis
 * hanging straight down and opening towards the front so the bent knees come out through it, sleeves on the
 * arm bones, a stand collar on the chest.
 */
export function fitCoat(fit: BodyFit, cut: CoatCut): Coat {
  const pad = cut.pad ?? 0.03;
  const parts = new Map<string, Part[]>();
  const origins = new Map<string, Vector3>();
  const o = (bone: string): Vector3 => { let v = origins.get(bone); if (!v) { v = fit.at(bone); origins.set(bone, v); } return v; };
  const add = (bone: string, ...p: Part[]): void => { const list = parts.get(bone) ?? []; list.push(...p); parts.set(bone, list); };
  const chest = fit.rings(['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], o('spine_02'), o('neck_01'), 6, -0.35, 0.95, pad);
  const belly = fit.rings(['pelvis', 'spine_01', 'spine_02'], o('pelvis'), o('spine_02'), 5, -0.25, 1.3, pad - 0.004);
  const collar = fit.rings(['neck_01'], o('neck_01'), o('Head'), 2, -0.2, 0.55, 0.025);
  // Close the chest over the shoulders onto the neck (no open ring round the neck).
  const last = chest[chest.length - 1]!;
  chest.push(ringLerp(ringGrow(last, 0.82, 0, 0, 0.02, 0), ringGrow(collar[0]!, 1.15), 0.5), ringGrow(collar[0]!, 1.12));
  add('spine_03', [shell(chest, o('spine_03')), cut.mat]);
  add('spine_01', [shell(belly, o('spine_01')), cut.mat]);
  if (cut.collar) add('spine_03', [shell([ringGrow(collar[0]!, 1.1), ringGrow(collar[1]!, 1.08), ringGrow(collar[2]!, 1.1, 0.005)], o('spine_03'), 0.5), cut.collar]);
  let skirt: Ring[] = [];
  if (cut.hem !== undefined) {
    const top = ringGrow(belly[0]!, 1, 0.01);
    const drop = top.c.y - cut.hem, flare = cut.flare ?? 0.12, open = cut.open ?? 1.6;
    const n = 5;
    skirt = [top];
    const gaps = [0.2];
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      skirt.push(ringDrop(top, drop * k, -0.04 * k, top.ru + flare * Math.sqrt(k), top.rw + flare * 0.9 * Math.sqrt(k)));
      gaps.push(lerp(0.2, open, Math.sqrt(k)));
    }
    add('pelvis', [shell(skirt, o('pelvis'), gaps, 20, cut.jag ?? 0), cut.mat]);
  }
  const arm = {} as Coat['arm'];
  for (const sd of ['l', 'r'] as const) {
    const up = `upperarm_${sd}` as const, lo = `lowerarm_${sd}` as const;
    arm[up] = fit.rings([up], o(up), o(lo), 3, -0.14, 1.06, 0.018);
    arm[lo] = fit.rings([lo], o(lo), o(`hand_${sd}`), 3, -0.06, 0.92, 0.022);
    if (cut.sleeves !== 'none') add(up, [shell(arm[up], o(up), 0, 14), cut.mat]);
    if (cut.sleeves === 'full' || cut.sleeves === undefined) add(lo, [shell(arm[lo].map((r, i) => (i === arm[lo].length - 1 ? ringGrow(r, 1.12) : r)), o(lo), 0, 14), cut.mat]);
  }
  return { chest, belly, skirt, arm, collar, parts, o, add };
}

/** A bone's rotation in model space from the local rotations (valid right after a mixer update, before matrices). */
export function modelQuat(b: Object3D, model: Object3D, out: Quaternion): Quaternion {
  out.identity();
  for (let o: Object3D | null = b; o && o !== model; o = o.parent) out.premultiply(o.quaternion);
  return out;
}
