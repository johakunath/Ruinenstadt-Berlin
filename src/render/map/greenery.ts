// Ground scatter (puddles, leaves, rubble) and greenery (bushes, flowers, wall plants) of a map.

import { Matrix4, PlaneGeometry, Vector3 } from 'three';
import { EDGE_FRONT, type Prop, propCollider } from '../../data/courtyard';
import { areaAt, type GroundKind, inTunnel, isQuay, isWater, type Lot, lotColliders, type MapDef, onBridge, onStair, streetDist, terraceWall } from '../../data/map';
import { Rng } from '../../sim/math';
import { buildFlowers, buildPlantProp, buildUndergrowth } from '../vegetation';
import type { MapMats } from './mats';
import type { ChunkBuilder } from '../map-world';
import { surfaceAt } from './ground';

/**
 * Ground scatter (variant C): puddles, leaf piles, trash and rubble decals from one atlas, plus weed
 * tufts (fern cards). Seeded, on a jittered 4 m grid, chosen by where it lies.
 */
export function buildScatter(m: MapDef, lots: Lot[], mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  type Kind = 'puddle' | 'leaves' | 'trash' | 'rubble' | 'tuft';
  const cell: Record<Exclude<Kind, 'tuft'>, [number, number]> = { puddle: [0, 1], leaves: [1, 1], trash: [0, 0], rubble: [1, 0] };
  const decal = new Map<Kind, PlaneGeometry>();
  for (const [k, [cu, cv]] of Object.entries(cell) as Array<[Kind, [number, number]]>) {
    const g = new PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cu + uv.getX(i)) / 2, (cv + uv.getY(i)) / 2);
    decal.set(k, g);
  }
  const tuft = new PlaneGeometry(1.3, 0.85);
  tuft.translate(0, 0.42, 0);
  // Chances per spot: [puddle, leaves, trash, rubble, tuft].
  const odds = (onStreet: boolean, g: GroundKind): number[] =>
    onStreet ? [0.1, 0.04, 0.05, 0.04, 0]
    : g === 'forest' ? [0.02, 0.22, 0, 0.01, 0.06]
    : g === 'grass' || g === 'jungle' ? [0.03, 0.05, 0.02, 0.02, 0.14]
    : [0.06, 0.03, 0.05, 0.07, 0.1];
  const kinds: Kind[] = ['puddle', 'leaves', 'trash', 'rubble', 'tuft'];
  const rng = new Rng(m.seed + 91);
  const B = m.bounds;
  const G = 4;
  for (let z = B.minZ + 2; z < B.maxZ - 2; z += G) {
    for (let x = B.minX + 2; x < B.maxX - 2; x += G) {
      const px = x + rng.range(-1.6, 1.6);
      const pz = z + rng.range(-1.6, 1.6);
      const roll = rng.next();
      const size = rng.range(1, 2.4);
      const yaw = rng.range(0, Math.PI * 2);
      if (isWater(m, px, pz) || onBridge(m, px, pz, 1)) continue;
      const sd = streetDist(m, px, pz).d;
      const o = odds(sd < 0, areaAt(m, px, pz)?.ground ?? m.defaultGround);
      let acc = 0;
      let kind: Kind | null = null;
      for (let i = 0; i < kinds.length; i++) {
        acc += o[i]!;
        if (roll < acc) {
          kind = kinds[i]!;
          break;
        }
      }
      // Puddles are in the ground shader now (`wear.ts`); the roll stays so the rest keeps its place.
      if (!kind || kind === 'puddle') continue;
      // Underground only on the floor: the rock behind a low wall is in view.
      if (!inTunnel(m, px, pz, -0.6)) continue;
      if (lots.some((l) => l.kind !== 'tree' && Math.hypot(px - l.x, pz - l.z) < Math.max(l.w, l.d) / 2 + 0.4)) continue;
      if (m.landmarks.some((l) => Math.abs(px - l.x) < l.hx + 1 && Math.abs(pz - l.z) < l.hz + 1)) continue;
      const y = surfaceAt(m, px, pz);
      const b = chunkOf(px, pz);
      if (kind === 'tuft') {
        for (let i = 0; i < 2; i++) {
          const mt = new Matrix4().makeRotationY(yaw + (i * Math.PI) / 2).setPosition(px, y, pz);
          b.cards.of(mats.frond).add(tuft, mt, [0.95, 1.1, 0.7]);
        }
        continue;
      }
      const s = size;
      const mt = new Matrix4().makeRotationY(yaw).scale(new Vector3(s, 1, s)).setPosition(px, y + (sd < 0 ? 0.045 : 0.03), pz);
      b.solid.of(mats.litter).add(decal.get(kind)!, mt);
    }
  }
}

/**
 * Wild greenery per ground kind (M11c), chances per 4 m cell plus per 2.4 m of wall: every district
 * reuses it through its areas' `ground`. Jungle bushes become big-leaf undergrowth half the time.
 */
const GREENERY: Record<GroundKind, { bush: number; flowers: number; wall: number }> = {
  cobbles: { bush: 0.025, flowers: 0.02, wall: 0.3 },
  asphalt: { bush: 0.02, flowers: 0.012, wall: 0.25 },
  grass: { bush: 0.1, flowers: 0.15, wall: 0.5 },
  forest: { bush: 0.17, flowers: 0.03, wall: 0.5 },
  jungle: { bush: 0.3, flowers: 0.05, wall: 0.6 },
};
/** Props that get bushes along both sides. */
const HEDGED: Partial<Record<Prop['kind'], number>> = { fence: 0.3, picket: 0.3, bauzaun: 0.12, wall: 0.4, lowWall: 0.4 };

/**
 * Bushes, flower patches and reeds (render only, walk-through): on grass, forest and jungle by
 * `GREENERY`, along building walls, fences and ruins, reeds on natural banks. Deterministic per map
 * seed; never on streets, sidewalks, water, bridges, stairs, landmarks, buildings or props. Returns that test
 * for the grass (`grass.ts`).
 */
export function buildGreenery(m: MapDef, lots: Lot[], props: Prop[], chunkOf: (x: number, z: number) => ChunkBuilder): ((x: number, z: number, pad: number) => boolean) | null {
  if (m.tunnel || m.camp || m.decks) return null;
  const rng = new Rng(m.seed + 137);
  // Blockers in an 8 m hash: rotated boxes (half extents) around buildings and props.
  type Box = { x: number; z: number; rot: number; hx: number; hz: number };
  const H = 8;
  const hash = new Map<string, Box[]>();
  const block = (o: Box): void => {
    const r = Math.hypot(o.hx, o.hz);
    for (let i = Math.floor((o.x - r) / H); i <= Math.floor((o.x + r) / H); i++) {
      for (let j = Math.floor((o.z - r) / H); j <= Math.floor((o.z + r) / H); j++) {
        const k = `${i},${j}`;
        const list = hash.get(k);
        if (list) list.push(o);
        else hash.set(k, [o]);
      }
    }
  };
  const inside = (o: Box, x: number, z: number, pad: number): boolean => {
    const dx = x - o.x;
    const dz = z - o.z;
    const c = Math.cos(o.rot);
    const s = Math.sin(o.rot);
    return Math.abs(dx * c - dz * s) < o.hx + pad && Math.abs(dx * s + dz * c) < o.hz + pad;
  };
  const walls: Array<{ l: Box; ruin: boolean }> = [];
  for (const l of lots) {
    if (l.kind === 'tree') continue;
    // Buildings by their footprint boxes (M11d shapes, wing); M11c lot types as their whole rectangle.
    const boxes: Box[] = l.kind === 'special' ? [{ x: l.x, z: l.z, rot: l.rot, hx: l.w / 2, hz: l.d / 2 }] : lotColliders(l).flatMap((c) => (c.kind === 'box' ? [c] : []));
    for (const o of boxes) {
      block(o);
      walls.push({ l: o, ruin: !!l.ruin });
    }
  }
  for (const p of props) {
    // Closed edge fronts block their whole footprint (it is drawn behind the front face).
    const c = EDGE_FRONT[p.kind] !== undefined || p.kind === 'fallenTree' ? propCollider(p) : null;
    if (c?.kind === 'box') block({ x: c.x, z: c.z, rot: c.rot, hx: c.hx, hz: c.hz });
    else block(HEDGED[p.kind] !== undefined || p.kind === 'hedge' ? { x: p.x, z: p.z, rot: p.rot, hx: p.size / 2, hz: 0.3 } : { x: p.x, z: p.z, rot: p.rot, hx: 0.9, hz: 0.9 });
  }
  const free = (x: number, z: number, pad: number): boolean => {
    if (isWater(m, x, z) || onBridge(m, x, z, 1.5) || terraceWall(m, x, z) || m.terraces.some((t) => onStair(t, x, z, 1))) return false;
    const sd = streetDist(m, x, z);
    if (sd.d < (sd.street?.sidewalk ?? 0) + 0.3) return false;
    if (m.landmarks.some((l) => Math.abs(x - l.x) < l.hx + 0.8 && Math.abs(z - l.z) < l.hz + 0.8)) return false;
    return !(hash.get(`${Math.floor(x / H)},${Math.floor(z / H)}`) ?? []).some((o) => inside(o, x, z, pad));
  };
  const place = (kind: 'bush' | 'flowers' | 'reeds' | 'undergrowth', x: number, z: number, size: number): void => {
    const b = chunkOf(x, z);
    const p: Prop = { kind: kind === 'undergrowth' ? 'bush' : kind, x, z, rot: rng.range(0, Math.PI * 2), size };
    b.on(surfaceAt(m, x, z), () => (kind === 'undergrowth' ? buildUndergrowth(b, p, rng) : kind === 'flowers' ? buildFlowers(b, p, rng, false) : buildPlantProp(b, p, rng)));
  };
  const ground = (x: number, z: number): GroundKind => areaAt(m, x, z)?.ground ?? m.defaultGround;
  const bushOf = (g: GroundKind): 'bush' | 'undergrowth' => (g === 'jungle' && rng.next() < 0.5 ? 'undergrowth' : 'bush');
  // 1. Open ground: a jittered 4 m grid.
  const B = m.bounds;
  const G = 4;
  for (let z = B.minZ + 3; z < B.maxZ - 3; z += G) {
    for (let x = B.minX + 3; x < B.maxX - 3; x += G) {
      const px = x + rng.range(-1.8, 1.8);
      const pz = z + rng.range(-1.8, 1.8);
      const roll = rng.next();
      const size = rng.range(0.7, 1.3);
      const g = ground(px, pz);
      const o = GREENERY[g];
      const bank = !isQuay(m, px, pz) && [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]].some(([dx, dz]) => isWater(m, px + dx!, pz + dz!));
      const kind = bank ? (roll < 0.5 ? 'reeds' : roll < 0.6 ? 'bush' : null) : roll < o.bush ? bushOf(g) : roll < o.bush + o.flowers ? 'flowers' : null;
      if (!kind || !free(px, pz, 0.4)) continue;
      place(kind, px, pz, kind === 'flowers' ? size * 1.2 : size);
    }
  }
  // 2. Along building walls (more on ruins): bushes, on grass sometimes flowers.
  for (const { l, ruin } of walls) {
    const c = Math.cos(l.rot);
    const s = Math.sin(l.rot);
    for (const [ax, az, len] of [[0, 1, l.hx], [0, -1, l.hx], [1, 0, l.hz], [-1, 0, l.hz]] as const) {
      // Side normal (ax, az) in lot space; walk along the side.
      const n = Math.max(1, Math.floor((2 * len) / 2.4));
      for (let i = 0; i < n; i++) {
        const t = -len + ((i + rng.range(0.2, 0.8)) / n) * 2 * len;
        const off = (ax ? l.hx : l.hz) + rng.range(0.45, 0.8);
        const lx = ax ? ax * off : t;
        const lz = az ? az * off : t;
        const x = l.x + lx * c + lz * s;
        const z = l.z - lx * s + lz * c;
        const g = ground(x, z);
        if (rng.next() > GREENERY[g].wall * (ruin ? 1.5 : 1)) continue;
        if (!free(x, z, 0.2)) continue;
        place(g === 'grass' && rng.next() < 0.3 ? 'flowers' : bushOf(g), x, z, rng.range(0.6, 1.15));
      }
    }
  }
  // 3. Along fences and walls, both sides.
  for (const p of props) {
    const chance = HEDGED[p.kind];
    if (chance === undefined) continue;
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    for (let t = -p.size / 2 + 1; t < p.size / 2; t += 2.5) {
      for (const side of [-1, 1]) {
        if (rng.next() > chance) continue;
        const lz = side * rng.range(0.6, 0.9);
        const lx = t + rng.range(-0.5, 0.5);
        const x = p.x + lx * c + lz * s;
        const z = p.z - lx * s + lz * c;
        if (free(x, z, 0.1)) place(bushOf(ground(x, z)), x, z, rng.range(0.6, 1.1));
      }
    }
  }
  return free;
}
