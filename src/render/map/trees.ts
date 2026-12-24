// Berlin street and park trees (instanced crowns) and palms.

import { Box3, BufferGeometry, Color, CylinderGeometry, Euler, Group, InstancedMesh, type Material, Matrix4, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { areaAt, type GroundKind, type Lot, type MapDef, streetDist } from '../../data/map';
import { Rng } from '../../sim/math';
import { FX_LAYER, OCCLUDER_LAYER } from '../layers';
import { blobGeo, buildUndergrowth, cardGeo, COAT_CARDS, fringe, leafCoat, mtx, plantMats } from '../vegetation';
import type { ChunkBuilder, RGB } from '../map-world';
import type { MapMats } from './mats';
import { surfaceAt } from './ground';

// ---------------------------------------------------------------- trees

/** Berlin street and park trees (M11c): Linde, Ahorn, Kastanie, Birke, Kiefer and dead trees. */
type Species = 'linde' | 'ahorn' | 'kastanie' | 'birke' | 'kiefer' | 'dead';

/** Species by place: street pits, forest (pine and birch) or park and garden. */
function pickSpecies(rng: Rng, ground: GroundKind, street: boolean): Species {
  const r = rng.next();
  if (street) return r < 0.5 ? 'linde' : r < 0.74 ? 'ahorn' : r < 0.95 ? 'kastanie' : 'dead';
  if (ground === 'forest') return r < 0.45 ? 'kiefer' : r < 0.65 ? 'birke' : r < 0.8 ? 'ahorn' : r < 0.9 ? 'linde' : 'dead';
  return r < 0.28 ? 'linde' : r < 0.5 ? 'ahorn' : r < 0.68 ? 'kastanie' : r < 0.88 ? 'birke' : r < 0.95 ? 'kiefer' : 'dead';
}

/** Crown shape per species: clump count, ellipsoid radii (x R), clump size (x R), height of the center over the trunk top. */
const CROWN: Record<Exclude<Species, 'dead'>, { n: [number, number]; rx: number; ry: number; size: [number, number]; lift: number; trunk: [number, number] }> = {
  linde: { n: [5, 7], rx: 0.5, ry: 0.8, size: [0.5, 0.62], lift: 0.75, trunk: [3.2, 4.6] },
  ahorn: { n: [5, 7], rx: 0.58, ry: 0.45, size: [0.5, 0.6], lift: 0.55, trunk: [2.8, 4] },
  kastanie: { n: [6, 8], rx: 0.55, ry: 0.5, size: [0.52, 0.64], lift: 0.55, trunk: [2.6, 3.6] },
  birke: { n: [5, 7], rx: 0.36, ry: 0.9, size: [0.26, 0.36], lift: 0.6, trunk: [3.8, 5.2] },
  kiefer: { n: [3, 5], rx: 0.6, ry: 0.22, size: [0.32, 0.45], lift: 0.15, trunk: [6, 8.5] },
};

/** Crown tints (the foliage texture carries the green; these shift it). Style bible: dark greens, olive, a few autumn ochres. */
function crownTint(s: Species, rng: Rng): RGB {
  const g = rng.range(0.85, 1.12);
  const autumn = rng.next() < 0.12;
  if (s === 'kiefer') return [0.5 * g, 0.56 * g, 0.5 * g];
  if (s === 'birke') return autumn ? [1.25 * g, 0.95 * g, 0.4 * g] : [0.88 * g, 0.86 * g, 0.5 * g];
  if (autumn) return rng.next() < 0.5 ? [1.25 * g, 0.7 * g, 0.32 * g] : [1.1 * g, 0.5 * g, 0.3 * g];
  if (s === 'kastanie') return [0.56 * g, 0.6 * g, 0.42 * g];
  if (s === 'ahorn') return [0.78 * g, 0.72 * g, 0.44 * g];
  return [0.68 * g, 0.68 * g, 0.46 * g];
}

/** Open tapered cylinder from `a` to `c` (a branch or trunk piece). 2 x `seg` triangles. */
function limb(b: ChunkBuilder, mat: Material, a: Vector3, c: Vector3, r0: number, r1: number, seg: number, color: RGB): void {
  const d = c.clone().sub(a);
  const len = d.length();
  const k = `${seg}:${r0.toFixed(2)}:${r1.toFixed(2)}`;
  let g = limbGeos.get(k);
  if (!g) limbGeos.set(k, (g = new CylinderGeometry(r1, r0, 1, seg, 1, true)));
  b.geo(mat, g, new Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, len, 1)), color);
}
const limbGeos = new Map<string, BufferGeometry>();

interface TreeBucket {
  crowns: Array<{ m: Matrix4; c: Color }>;
  /** One world box per crown: the hero contour tests these (playtest 2026-11-18: trees hide her too). */
  boxes: Box3[];
}

/**
 * Berlin trees: trunk and branches merged per chunk (bark), crown clumps instanced per chunk (one
 * lumpy 80-triangle blob, per-instance tint) and leaf cards that break up the outline.
 * About 380-560 triangles per leafy tree (trunk 40-70, 4-8 clumps, 2-3 cards each), 100-150 per dead tree.
 */
export function buildTrees(m: MapDef, lots: Lot[], mats: MapMats, chunkKey: (x: number, z: number) => string, chunkOf: (x: number, z: number) => ChunkBuilder, group: Group): void {
  const buckets = new Map<string, TreeBucket>();
  for (const l of lots) {
    if (l.kind !== 'tree' || l.jungle) continue;
    const k = chunkKey(l.x, l.z);
    let bk = buckets.get(k);
    if (!bk) buckets.set(k, (bk = { crowns: [], boxes: [] }));
    const rng = new Rng(l.seed);
    const ground = areaAt(m, l.x, l.z)?.ground ?? m.defaultGround;
    const sp = pickSpecies(rng, ground, streetDist(m, l.x, l.z).d < 5);
    const b = chunkOf(l.x, l.z);
    const pm = plantMats(mats);
    const base = surfaceAt(m, l.x, l.z);
    const R = l.w / 2;
    const shape = sp === 'dead' ? CROWN.linde : CROWN[sp];
    const h = rng.range(shape.trunk[0], shape.trunk[1]) * (0.85 + R * 0.06);
    const lean = rng.range(-0.1, 0.1);
    const lyaw = rng.range(0, Math.PI * 2);
    const top = new Vector3(l.x + Math.sin(lyaw) * lean * h, base + h, l.z + Math.cos(lyaw) * lean * h);
    const foot = new Vector3(l.x, base - 0.1, l.z);
    const thick = sp === 'birke' ? 0.13 : sp === 'kiefer' ? 0.2 : sp === 'kastanie' ? 0.3 : 0.24;
    const barkTint: RGB = sp === 'birke' ? [1.75, 1.72, 1.65] : sp === 'kiefer' ? [1.05, 0.72, 0.55] : sp === 'dead' ? [0.85, 0.82, 0.8] : [0.62, 0.56, 0.52];
    // Trunk in two pieces with a slight kink.
    const mid = foot.clone().lerp(top, 0.5).add(new Vector3(rng.range(-0.15, 0.15), 0, rng.range(-0.15, 0.15)));
    limb(b, pm.bark, foot, mid, thick * 1.25, thick * 0.9, 6, barkTint);
    limb(b, pm.bark, mid, top, thick * 0.9, thick * 0.55, 6, barkTint);
    // Branches fork from the upper trunk into the crown (bare for dead trees).
    const nb = sp === 'dead' ? 5 + rng.int(3) : sp === 'kiefer' ? 2 : 3 + rng.int(2);
    const cy = top.y + R * shape.lift;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const from = foot.clone().lerp(top, rng.range(0.6, 0.95));
      const reach = R * rng.range(0.45, 0.8) * (sp === 'birke' ? 0.6 : 1);
      const to = new Vector3(from.x + Math.sin(a) * reach, from.y + rng.range(0.6, 1.4) * (sp === 'dead' ? 1.6 : 1.1) + (sp === 'birke' ? 1 : 0), from.z + Math.cos(a) * reach);
      limb(b, pm.bark, from, to, thick * 0.5, thick * 0.18, 4, barkTint);
      if (sp === 'dead') {
        // Twigs at the branch ends.
        for (let t = 0; t < 2; t++) {
          const tw = to.clone().add(new Vector3(Math.sin(a + rng.range(-1, 1)) * R * 0.3, rng.range(0.3, 0.9), Math.cos(a + rng.range(-1, 1)) * R * 0.3));
          limb(b, pm.bark, to, tw, thick * 0.16, 0.02, 3, barkTint);
        }
      }
    }
    if (sp === 'dead') continue;
    // Crown: clumps on an ellipsoid around the crown center, the biggest on top.
    const n = shape.n[0] + rng.int(shape.n[1] - shape.n[0] + 1);
    const tintC = crownTint(sp, rng);
    const crownBox = new Box3();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.5, 0.5);
      const first = i === 0;
      const el = first ? 1.2 : rng.range(-0.5, 0.9);
      const rr = first ? 0.25 : rng.range(0.7, 1.05);
      const x = top.x + Math.sin(a) * Math.cos(el) * R * shape.rx * rr;
      const z = top.z + Math.cos(a) * Math.cos(el) * R * shape.rx * rr;
      const y = cy + Math.sin(el) * R * shape.ry * rr;
      const s = R * rng.range(shape.size[0], shape.size[1]) * (first ? 1.15 : 1);
      const flat = sp === 'kiefer' ? 0.45 : sp === 'birke' ? 1.25 : rng.range(0.8, 0.95);
      const mt = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rng.range(-0.3, 0.3), rng.range(0, 6), rng.range(-0.3, 0.3))), new Vector3(s, s * flat, s));
      const shade = rng.range(0.85, 1.12);
      bk.crowns.push({ m: mt, c: new Color(tintC[0] * shade, tintC[1] * shade, tintC[2] * shade) });
      // The lumpy blob reaches 1.24 x its scale.
      crownBox.union(new Box3().setFromCenterAndSize(new Vector3(x, y, z), new Vector3(s, s * flat, s).multiplyScalar(2.5)));
      fringe(b, IDENT, x, y, z, s, sp === 'kiefer' ? 1 : 2 + rng.int(2), tintC, rng);
    }
    // Birch: drooping leaf curtains under the clumps.
    if (sp === 'birke') for (let i = 0; i < 3; i++) fringe(b, IDENT, top.x, cy - R * 0.4, top.z, R * 0.45, 1, tintC, rng);
    bk.boxes.push(crownBox);
  }
  const crownGeo = blobGeo(1);
  // Under a leaf coat the solid core shrinks, so its straight edges stay inside the leaves.
  const cards = COAT_CARDS[mats.profile.id], core = new Matrix4().makeScale(0.84, 0.84, 0.84), inner = new Matrix4();
  for (const bk of buckets.values()) {
    if (bk.crowns.length === 0) continue;
    const im = new InstancedMesh(crownGeo, plantMats(mats).foliage, bk.crowns.length);
    bk.crowns.forEach((t, i) => {
      im.setMatrixAt(i, cards ? inner.multiplyMatrices(t.m, core) : t.m);
      im.setColorAt(i, t.c);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    // Crowns are contour occluders (hero and enemies behind a tree); their depth renders only when a box covers a character.
    if (cards === 0) {
      im.layers.enable(OCCLUDER_LAYER);
      im.userData.boxes = bk.boxes;
    }
    group.add(im);
    // The leaf coat: same clumps, one more draw, outside the outline pre-pass (it sways).
    if (cards === 0) continue;
    // The mask keeps the full clump: leaves hide a character just as well as the core does.
    const mask = new InstancedMesh(crownGeo, plantMats(mats).foliage, bk.crowns.length);
    const coat = new InstancedMesh(leafCoat(cards), plantMats(mats).coat, bk.crowns.length);
    bk.crowns.forEach((t, i) => coat.setMatrixAt(i, t.m));
    mask.instanceMatrix = coat.instanceMatrix;
    mask.layers.set(OCCLUDER_LAYER);
    mask.userData.boxes = bk.boxes;
    mask.computeBoundingSphere();
    coat.instanceColor = im.instanceColor;
    coat.receiveShadow = true;
    coat.layers.set(FX_LAYER);
    coat.computeBoundingSphere();
    group.add(coat, mask);
  }
}
const IDENT = new Matrix4();
const VINE = new PlaneGeometry(1, 1).translate(0, 0.5, 0);

/**
 * Spreepark jungle (Urzeit, M11c): curved palms, tree ferns and giant broadleaf trees with buttress
 * roots, layered crowns and hanging vines, each with undergrowth at its foot. Merged per chunk.
 * Palm about 70, tree fern about 60, giant about 330 triangles, plus 20-40 for the undergrowth.
 */
export function buildPalm(b: ChunkBuilder, l: Lot): void {
  const rng = new Rng(l.seed);
  const pm = plantMats(b.mats);
  const leaf = pm.leaf;
  const kind = rng.next();
  const lush: RGB = [0.5, 0.72, 0.4];
  const frond = (top: Vector3, n: number, len: [number, number], tilt: [number, number], tint: RGB): void => {
    for (let i = 0; i < n; i++) {
      const yaw = (i / n) * Math.PI * 2 + rng.range(-0.25, 0.25);
      const s = rng.range(len[0], len[1]);
      const g = rng.range(0.75, 1.1);
      b.cards.of(leaf).add(cardGeo('frond'), mtx(top.x, top.y, top.z, yaw, rng.range(tilt[0], tilt[1]), s * 0.5, s, 1), [tint[0] * g, tint[1] * g, tint[2] * g]);
    }
  };
  if (kind < 0.35) {
    // Palm: a curved, ringed trunk in four pieces, drooping fronds.
    const h = rng.range(5, 8.5);
    const yaw = rng.range(0, Math.PI * 2);
    const bend = rng.range(0.15, 0.5);
    let p0 = new Vector3(l.x, -0.1, l.z);
    for (let i = 0; i < 4; i++) {
      const t = (i + 1) / 4;
      const p1 = new Vector3(l.x + Math.sin(yaw) * bend * h * t * t, h * t, l.z + Math.cos(yaw) * bend * h * t * t);
      limb(b, pm.bark, p0, p1, 0.3 - i * 0.04, 0.26 - i * 0.04, 6, i % 2 ? [0.95, 0.82, 0.62] : [0.8, 0.68, 0.52]);
      p0 = p1;
    }
    b.geo(pm.foliage, blobGeo(0), mtx(p0.x, p0.y, p0.z, 0, 0, 0.45, 0.35, 0.45), [0.6, 0.75, 0.45]);
    frond(p0, 9 + rng.int(4), [3, 4.5], [1.4, 2.1], [0.55, 0.7, 0.38]);
    frond(p0, 3, [2, 2.8], [0.5, 0.9], [0.62, 0.78, 0.4]);
  } else if (kind < 0.6) {
    // Tree fern: short shaggy trunk, a big rosette of arching fronds.
    const h = rng.range(1.8, 3.4);
    const top = new Vector3(l.x + rng.range(-0.3, 0.3), h, l.z + rng.range(-0.3, 0.3));
    limb(b, pm.bark, new Vector3(l.x, -0.1, l.z), top, 0.32, 0.24, 6, [0.5, 0.42, 0.34]);
    frond(top, 11 + rng.int(4), [2.4, 3.6], [0.7, 1.25], lush);
  } else {
    // Jungle giant: buttress roots, a few heavy limbs, a wide layered crown and hanging vines.
    const h = rng.range(5, 7.5);
    const R = l.w * rng.range(0.6, 0.8);
    const foot = new Vector3(l.x, -0.1, l.z);
    const top = new Vector3(l.x + rng.range(-0.4, 0.4), h, l.z + rng.range(-0.4, 0.4));
    const bark: RGB = [0.55, 0.52, 0.42];
    limb(b, pm.bark, foot, top, 0.55, 0.32, 7, bark);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const len = rng.range(0.9, 1.5);
      b.box(pm.bark, mtx(l.x + Math.sin(a) * len * 0.5, 0.45, l.z + Math.cos(a) * len * 0.5, a, 0, 1, 1, 1, 0).multiply(new Matrix4().makeRotationX(-0.55)), 0.12, 1.3, len, bark);
    }
    const layers: Array<{ y: number; r: number }> = [{ y: h + R * 0.25, r: R }, { y: h + R * 0.75, r: R * 0.7 }];
    for (const [li, ly] of layers.entries()) {
      const n = li === 0 ? 5 + rng.int(2) : 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
        const x = top.x + Math.sin(a) * ly.r * 0.6;
        const z = top.z + Math.cos(a) * ly.r * 0.6;
        const s = ly.r * rng.range(0.45, 0.6);
        if (li === 0 && i < 3) limb(b, pm.bark, top.clone().setY(h * 0.75), new Vector3(x, ly.y - 0.3, z), 0.2, 0.08, 4, bark);
        const tint: RGB = [0.5 * rng.range(0.85, 1.1), 0.78 * rng.range(0.9, 1.1), 0.42];
        b.geo(pm.foliage, blobGeo(0), mtx(x, ly.y, z, rng.range(0, 6), 0, s, s * 0.5, s), tint);
        fringe(b, IDENT, x, ly.y, z, s, 2, tint, rng);
        fringe(b, IDENT, x, ly.y, z, s, 1, tint, rng, 'bigLeaf');
        // Vines (ivy cards) hanging from the outer clumps.
        if (li === 0 && rng.next() < 0.75) {
          const vx = top.x + Math.sin(a) * ly.r * 0.95;
          const vz = top.z + Math.cos(a) * ly.r * 0.95;
          const drop = rng.range(2.5, ly.y - 1);
          for (let k = 0; k < 3; k++) {
            const seg = drop / 3;
            b.cards.of(b.mats.ivy).add(VINE, mtx(vx, ly.y - seg * (k + 1), vz, a + Math.PI / 2 + rng.range(-0.3, 0.3), 0, rng.range(0.45, 0.7), seg * 1.15, 1), [0.6, 0.8, 0.5]);
          }
        }
      }
    }
  }
  // Undergrowth at the foot: big leaves and ferns.
  for (let i = 0; i < 2 + rng.int(2); i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.7, 2.2);
    buildUndergrowth(b, { kind: 'bush', x: l.x + Math.sin(a) * r, z: l.z + Math.cos(a) * r, rot: rng.range(0, 6), size: rng.range(0.7, 1.1) }, rng);
  }
}
