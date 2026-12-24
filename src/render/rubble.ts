// A heap of house rubble: a mound of dust, broken pieces of brick wall with old plaster, single bricks, a concrete
// shard with bent bars and a snapped beam. Merged into the map's materials, so a heap costs no extra draw call.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from 'three';
import { Rng } from '../sim/math';
import type { RGB } from './batch';

export type RubbleMat = 'brick' | 'stucco' | 'wood' | 'iron';
export interface RubblePart { mat: RubbleMat; geo: BufferGeometry; m: Matrix4; tint: RGB }

/** Height of one brick course on `brick.webp` (2 m per tile, as `boxGeo`). */
const COURSE = 0.1;
const UP = new Vector3(0, 1, 0);

/** Height of the mound at (x, z), 0 outside; `bump` shifts its lumps from heap to heap. */
export function moundY(size: number, x: number, z: number, bump: number): number {
  const a = Math.atan2(z, x), r = Math.hypot(x, z) / (size * (0.98 + 0.12 * Math.sin(a * 3 + bump) + 0.07 * Math.sin(a * 5 - bump * 2)));
  if (r >= 1) return 0;
  const lump = 0.85 + 0.15 * Math.sin(x * 4.1 / size + bump) * Math.cos(z * 3.7 / size - bump);
  return size * 0.52 * (1 - r * r) ** 1.15 * lump;
}

function mound(size: number, bump: number): BufferGeometry {
  const RINGS = 5, SEG = 16, pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i <= RINGS; i++) for (let k = 0; k < SEG; k++) {
    const a = ((k + (i % 2) * 0.5) / SEG) * Math.PI * 2, rim = size * (0.98 + 0.12 * Math.sin(a * 3 + bump) + 0.07 * Math.sin(a * 5 - bump * 2));
    const r = (i / RINGS) * rim, x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.push(x, i === RINGS ? 0.004 : moundY(size, x, z, bump) + 0.01, z);
    uv.push(x * 0.5, z * 0.5);
    // Patches of brick dust between grey mortar, dark where it meets the ground.
    const g = 0.62 + 0.38 * (1 - i / RINGS) + 0.16 * Math.sin(a * 7 + i * 2.3 + bump), red = Math.max(0, Math.sin(a * 2 + i * 1.7 - bump));
    col.push(g, g * (0.95 - 0.27 * red), g * (0.88 - 0.36 * red));
  }
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < SEG; k++) {
    const a = i * SEG + k, b = i * SEG + ((k + 1) % SEG), c = a + SEG, d = b + SEG;
    if (i % 2) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Outline of a broken piece of wall: it breaks along the courses, so the sides are steps of half bricks. */
function stepped(w: number, rows: number, rng: Rng, inset = 0): Shape {
  const s = new Shape(), left: Array<[number, number]> = [], h = COURSE;
  let l = -w / 2, r = w / 2;
  for (let i = 0; i < rows; i++) {
    const y = i * h + (i === 0 ? inset : 0), top = (i + 1) * h - (i === rows - 1 ? inset : 0);
    if (i === 0) s.moveTo(l + inset, y);
    left.push([l + inset, y], [l + inset, top]);
    s.lineTo(r - inset, y);
    s.lineTo(r - inset, top);
    l += rng.range(-0.05, 0.13);
    r -= rng.range(-0.05, 0.13);
    if (r - l < 0.22) { l = (l + r) / 2 - 0.11; r = l + 0.22; }
  }
  for (const [x, y] of left.reverse()) s.lineTo(x, y);
  return s;
}

/** Corner points of a shard: a broken polygon round the origin, `r` across. */
function shard(r: number, n: number, rng: Rng): Shape {
  const s = new Shape();
  for (let i = 0; i < n; i++) {
    const a = ((i + rng.range(-0.25, 0.25)) / n) * Math.PI * 2, d = r * rng.range(0.65, 1);
    if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.75); else s.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.75);
  }
  return s;
}

/** World metres to the 2 m tile of the batch textures. */
function halfUv(g: BufferGeometry): BufferGeometry {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  return g;
}

/** A broken piece of brick wall round the origin, standing in the x/y plane, `t` thick; `keep`: share of the front that still has plaster. */
export function wallPiece(w: number, rows: number, t: number, keep: number, seed: number): Array<{ mat: 'brick' | 'stucco'; geo: BufferGeometry }> {
  const low = -rows * COURSE * 0.5;
  return [
    { mat: 'brick', geo: halfUv(new ExtrudeGeometry(stepped(w, rows, new Rng(seed)), { depth: t, bevelEnabled: false })).translate(0, low, 0) },
    // Plaster keeps the lower courses of the same outline.
    { mat: 'stucco', geo: halfUv(new ExtrudeGeometry(stepped(w, Math.max(2, Math.round(rows * keep)), new Rng(seed), 0.025), { depth: 0.022, bevelEnabled: false })).translate(0, low, t) },
  ];
}

/** The parts of one heap, `size` m in radius, standing on y = 0 round the origin; `density`: share of loose bricks. */
export function rubbleHeap(size: number, seed: number, density = 1): RubblePart[] {
  const rng = new Rng(seed), out: RubblePart[] = [], bump = rng.range(0, 6);
  const add = (mat: RubbleMat, geo: BufferGeometry, m: Matrix4, tint: RGB): void => { out.push({ mat, geo, m, tint }); };
  /** Lies on the mound at polar (a, r), turned by `yaw`, tipped along the slope and a bit more. */
  const lie = (a: number, r: number, lift: number, tip: number): Matrix4 => {
    const x = Math.cos(a) * r, z = Math.sin(a) * r, e = 0.08;
    const n = new Vector3(moundY(size, x - e, z, bump) - moundY(size, x + e, z, bump), 2 * e, moundY(size, x, z - e, bump) - moundY(size, x, z + e, bump)).normalize();
    const q = new Quaternion().setFromUnitVectors(UP, n).multiply(new Quaternion().setFromEuler(new Euler(rng.range(-tip, tip), rng.range(0, 6.28), rng.range(-tip, tip), 'YXZ')));
    return new Matrix4().makeRotationFromQuaternion(q).setPosition(x, moundY(size, x, z, bump) + lift, z);
  };
  const flat = new Matrix4().makeRotationX(-Math.PI / 2);

  add('stucco', mound(size, bump), new Matrix4(), [0.56, 0.53, 0.5]);

  // Broken wall: the biggest piece leans on the heap, the others lie on it. One face still has its plaster.
  const walls = size > 0.95 ? 3 : 2, turn = rng.range(0, 6.28);
  for (let i = 0; i < walls; i++) {
    const w = size * rng.range(0.6, 0.85) * (i ? 0.75 : 1), rows = Math.max(3, Math.round((w * rng.range(0.6, 0.85)) / COURSE)), t = 0.2;
    const seedAt = rng.range(0, 1e6), g = rng.range(0.8, 1.05);
    const a = turn + (i / walls) * Math.PI * 2 + rng.range(-0.3, 0.3), keep = rng.range(0.4, 0.7);
    const m = lie(a, size * rng.range(0.2, 0.42), -0.02, 0.16).multiply(new Matrix4().makeRotationX(i ? 0 : -0.4)).multiply(flat);
    for (const part of wallPiece(w, rows, t, keep, seedAt)) add(part.mat, part.geo, m, part.mat === 'brick' ? [g, g * 0.95, g * 0.9] : [1.05, 0.98, 0.84]);
  }

  // A concrete shard, its bars bent upwards.
  if (size > 0.85) {
    const r = size * 0.34, m = lie(turn + 1.1, size * 0.62, 0, 0.35).multiply(flat);
    add('stucco', halfUv(new ExtrudeGeometry(shard(r, 6, rng), { depth: 0.13, bevelEnabled: false })), m, [0.72, 0.74, 0.74]);
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * r * 0.38, l1 = rng.range(0.22, 0.4), bend = rng.range(0.4, 1.1);
      const rod = m.clone().multiply(new Matrix4().makeTranslation(r * 0.6, y, 0.07));
      add('iron', new CylinderGeometry(0.012, 0.012, l1, 4), rod.clone().multiply(new Matrix4().makeRotationZ(-Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, l1 / 2, 0)), [1.5, 0.85, 0.55]);
      add('iron', new CylinderGeometry(0.012, 0.012, 0.24, 4), rod.multiply(new Matrix4().makeTranslation(l1, 0, 0)).multiply(new Matrix4().makeRotationY(-bend)).multiply(new Matrix4().makeRotationZ(-Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, 0.12, 0)), [1.5, 0.85, 0.55]);
    }
  }

  // A snapped beam stands out of the heap.
  const beam = size * rng.range(1.1, 1.5), out2 = turn + rng.range(2.4, 3.4);
  add('wood', new BoxGeometry(0.13, beam, 0.16), new Matrix4().makeTranslation(Math.cos(out2) * size * 0.2, size * 0.42, Math.sin(out2) * size * 0.2)
    .multiply(new Matrix4().makeRotationY(-out2)).multiply(new Matrix4().makeRotationZ(-rng.range(0.95, 1.2))), [0.5, 0.42, 0.35]);

  // Single bricks: thick on the slopes, a few rolled off.
  const n = Math.round(52 * size ** 0.7 * density), brick = new BoxGeometry(0.25, 0.08, 0.12), half = new BoxGeometry(0.13, 0.08, 0.12);
  for (let i = 0; i < n; i++) {
    const off = i < n * 0.16, r = size * (off ? rng.range(0.95, 1.3) : 0.2 + 0.75 * Math.sqrt(rng.next())), g = rng.range(0.75, 1.15), pale = rng.next() < 0.22;
    add('stucco', rng.next() < 0.6 ? brick : half, lie(rng.range(0, 6.28), r, off ? 0.035 : 0.045, off ? 0.08 : 0.45), pale ? [g * 0.85, g * 0.8, g * 0.7] : [g * 0.72, g * 0.36, g * 0.26]);
  }
  // Lumps of mortar and plaster fill the gaps.
  for (let i = 0; i < 16 * size ** 0.7 * density; i++) {
    const r = rng.range(0.07, 0.17), g = rng.range(0.6, 1);
    add('stucco', halfUv(new ExtrudeGeometry(shard(r, 5, rng), { depth: rng.range(0.03, 0.09), bevelEnabled: false })), lie(rng.range(0, 6.28), size * rng.range(0.15, 1.12), 0, 0.5).multiply(flat), [g, g * 0.95, g * 0.86]);
  }
  return out;
}
