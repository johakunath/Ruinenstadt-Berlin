// Seeded lot generator (buildings along streets, street trees, area trees) and the M11d footprint helpers.
import type { Collider } from '../sim/collide';
import { Rng } from '../shared/math';
import { NEST_RADIUS } from './courtyard';
import { lotContent, SPECIAL_SHARE, SPECIAL_SIZE, type Pier, type SpecialKind } from './lots';
import { TREE_PIT, type Area, type Lot, type LotKind, type LotShape, type MapDef, type Pt, type Street } from './map-format';
import { areaAt, barrierDist, inRailYard, isWater, lineDist, onBridge, onStair, polyEdgeDist, streetDist } from './map-geom';

/** P17: area trees keep their trunk this far outside a fixed nest's footprint, so the nest shows from the game camera. */
export const NEST_TREE_CLEAR = 2.2;

// ---------------------------------------------------------------- lots

// v2 (M11b): smaller, lower and denser than v1. `gap` is the space to the next lot along the street,
// `wing` the chance of an L-shaped footprint.
const LOT: Record<LotKind, { w: [number, number]; d: [number, number]; floors: [number, number]; setback: number; gap: [number, number]; wing: number }> = {
  altbau: { w: [9, 16], d: [9, 12], floors: [1, 2], setback: 1.6, gap: [0.3, 1.5], wing: 0.45 },
  house: { w: [7, 10], d: [7, 9], floors: [0, 1], setback: 3, gap: [2, 5], wing: 0.35 },
  platte: { w: [24, 30], d: [10, 11], floors: [3, 4], setback: 6, gap: [4, 8], wing: 0 },
  shop: { w: [6, 9], d: [6, 8], floors: [0, 0], setback: 1.6, gap: [0.5, 2], wing: 0 },
};

/** Occupancy raster (2 m) so generated lots never overlap each other or kept-free places. */
class Occupancy {
  private readonly cells = new Set<number>();
  constructor(private readonly cell = 2) {}
  private k(c: number, r: number): number {
    return (c + 2048) * 4096 + (r + 2048);
  }
  /** Rectangle cells (rotated) with a margin. */
  private each(x: number, z: number, rot: number, hw: number, hd: number, fn: (k: number) => boolean): boolean {
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    const step = this.cell * 0.5;
    for (let a = -hw; a <= hw + 1e-6; a += step) {
      for (let b = -hd; b <= hd + 1e-6; b += step) {
        const px = x + ux * a + fx * b;
        const pz = z + uz * a + fz * b;
        if (!fn(this.k(Math.floor(px / this.cell), Math.floor(pz / this.cell)))) return false;
      }
    }
    return true;
  }
  free(x: number, z: number, rot: number, hw: number, hd: number): boolean {
    return this.each(x, z, rot, hw, hd, (k) => !this.cells.has(k));
  }
  take(x: number, z: number, rot: number, hw: number, hd: number): void {
    this.each(x, z, rot, hw, hd, (k) => {
      this.cells.add(k);
      return true;
    });
  }
}

/** Ground that must stay open: water, bridges, encounter circles, landmarks. */
function reserved(m: MapDef, x: number, z: number, pad: number): boolean {
  if (isWater(m, x, z) || onBridge(m, x, z, pad + 2)) return true;
  for (const e of m.encounters) if (Math.hypot(x - e.x, z - e.z) < e.r + pad) return true;
  for (const l of m.landmarks) {
    if (Math.abs(x - l.x) < l.hx + l.clear + pad && Math.abs(z - l.z) < l.hz + l.clear + pad) return true;
    // M15 Mitte: also the turned footprint (the box above ignores `rot`; see `MapDef.strictLots`).
    if (m.strictLots && l.rot % Math.PI !== 0) {
      const dx = x - l.x, dz = z - l.z, c = Math.cos(l.rot), sn = Math.sin(l.rot);
      if (Math.abs(dx * c - dz * sn) < l.hx + l.clear + pad && Math.abs(dx * sn + dz * c) < l.hz + l.clear + pad) return true;
    }
  }
  if (m.rail && Math.abs(z - m.rail.z) < 6 + pad && x > m.rail.minX && x < m.rail.maxX) return true;
  if (barrierDist(m, x, z) < pad + 1 || inRailYard(m, x, z, pad + 1)) return true;
  for (const t of m.terraces) if (polyEdgeDist(t.poly, x, z) < pad + 1 || onStair(t, x, z, pad + 1.5)) return true;
  return x < m.bounds.minX + 2 || x > m.bounds.maxX - 2 || z < m.bounds.minZ + 2 || z > m.bounds.maxZ - 2;
}

const pondsOf = new WeakMap<MapDef, Pt[][]>();

/** M15 Blockrand: tall rows face south or sideways, the camera side stays low (see `Street.block`). */
/** M15 Alexanderplatz Plattenbau rows (Karl-Marx-Allee, Spree bank): slab size, floors and the lanes between slabs. */
export const PLATTE_BLOCK = { w: [22, 32] as [number, number], d: [11, 12.5] as [number, number], floors: [5, 6] as [number, number], gap: [3, 6] as [number, number] } as const;
export const BLOCK = { w: [12, 19] as [number, number], d: [12, 14] as [number, number], tallFloors: 4, gap: 0.12, baulucke: 0.14, ruinTall: 0.3, ruinLow: 0.55 } as const;

/** Is a lot whose front faces the street with outward normal (nx, nz) on the camera side of it? */
export function cameraSide(nz: number): boolean {
  return nz > 0.5;
}

/**
 * One slot of a Blockrand street side: a tall Altbau wall to wall with the previous one, a low shop or
 * ruin on the camera side, or (on tall rows) a Baulücke: a Trümmerfeld between two fire walls. Returns
 * the next position along the street piece.
 */
function blockSlot(m: MapDef, s: Street, rng: Rng, occ: Occupancy, lots: Lot[], area: Area, ax: number, az: number, dx: number, dz: number, side: number, t: number, len: number): number {
  const nx = -dz * side, nz = dx * side, low = cameraSide(nz);
  const front = s.width / 2 + Math.max(1.6, s.sidewalk ?? 0);
  const place = (w: number, d: number): { x: number; z: number; rot: number; ok: boolean } => {
    const x = ax + dx * (t + w / 2) + nx * (front + d / 2), z = az + dz * (t + w / 2) + nz * (front + d / 2), rot = Math.atan2(-nx, -nz);
    return { x, z, rot, ok: t + w < len + 1 && areaAt(m, x, z) === area && streetDist(m, x, z).d > d / 2 - 0.5 && cornersOk(m, x, z, rot, w / 2, d / 2) && occ.free(x, z, rot, w / 2 - 1.05, d / 2 - 0.5) };
    // The occupancy raster is 2 m: neighbours wall to wall share edge cells, so the check is shrunk by a cell's half.
  };
  if (!low && rng.next() < BLOCK.baulucke && lots.some((l) => l.block)) {
    const w = rng.range(11, 14), d = rng.range(13, 15), p = place(w, d);
    if (p.ok) {
      const lot = { kind: 'special' as const, special: 'truemmer' as const, x: p.x, z: p.z, rot: p.rot, w, d, floors: 0, seed: rng.int(1e6) };
      const content = lotContent(lot);
      occ.take(p.x, p.z, p.rot, w / 2 + 0.05, d / 2 + 0.05);
      lots.push({ ...lot, content }, ...content.lots);
      return t + w + BLOCK.gap;
    }
  }
  // M15 Alexanderplatz: in Plattenbau areas the tall side is a row of slabs (wider, with lanes between them),
  // the camera side single-storey pavilions (HO, Konsum) and low slabs.
  const platte = area.frontage === 'platte';
  const w = low ? (platte ? rng.range(10, 16) : rng.range(7, 12)) : platte ? rng.range(PLATTE_BLOCK.w[0], PLATTE_BLOCK.w[1]) : rng.range(BLOCK.w[0], BLOCK.w[1]);
  const d = low ? rng.range(8, 11) : platte ? rng.range(PLATTE_BLOCK.d[0], PLATTE_BLOCK.d[1]) : rng.range(BLOCK.d[0], BLOCK.d[1]);
  const p = place(w, d);
  if (!p.ok) return t + rng.range(1.5, 3);
  const kind: LotKind = low ? (rng.next() < (platte ? 0.75 : 0.6) ? 'shop' : platte ? 'platte' : 'altbau') : platte ? 'platte' : 'altbau';
  // Same draw order as before for Altbau rows (Xhain stays as it was).
  const tall = (): number => (platte ? PLATTE_BLOCK.floors[0] + rng.int(PLATTE_BLOCK.floors[1] - PLATTE_BLOCK.floors[0] + 1) : BLOCK.tallFloors - (rng.next() < 0.2 ? 1 : 0));
  const lot: Lot = { kind, x: p.x, z: p.z, rot: p.rot, w, d, floors: low ? (kind === 'shop' ? 0 : platte ? 1 : rng.int(2)) : tall(), seed: rng.int(1e6), block: true };
  if (rng.next() < (low ? BLOCK.ruinLow : BLOCK.ruinTall)) lot.ruin = true;
  if (!low && !platte && rng.next() < 0.7) {
    // Seitenflügel: a back wing two floors lower, as deep as the yard allows.
    const ww = rng.range(4.5, 6.5), wd = rng.range(7, 11), a = rng.pick([-1, 1]) * (w / 2 - ww / 2), b = -(d / 2 + wd / 2) + 0.05;
    const wx = p.x + Math.cos(p.rot) * a + Math.sin(p.rot) * b, wz = p.z - Math.sin(p.rot) * a + Math.cos(p.rot) * b;
    if (cornersOk(m, wx, wz, p.rot, ww / 2, wd / 2) && areaAt(m, wx, wz) === area && occ.free(wx, wz, p.rot, ww / 2 + 0.3, wd / 2)) {
      occ.take(wx, wz, p.rot, ww / 2 + 0.3, wd / 2 + 0.3);
      lot.wing = { x: wx, z: wz, w: ww, d: wd };
    }
  }
  occ.take(p.x, p.z, p.rot, w / 2 + 0.05, d / 2 + 0.05);
  lots.push(lot);
  return t + w + (platte ? rng.range(PLATTE_BLOCK.gap[0], PLATTE_BLOCK.gap[1]) : BLOCK.gap);
}

/** Generates buildings along streets and trees on free ground. Deterministic per map seed. */
export function generateLots(m: MapDef): Lot[] {
  if (m.tunnel || m.decks) return [];
  const rng = new Rng(m.seed);
  const occ = new Occupancy();
  const lots: Lot[] = [];
  // M11c: special lots per type (capped) and the last one per street side, so neighbours differ.
  const used = new Map<SpecialKind, number>();
  // A second run on the same map starts from the authored water again (same result every time).
  const prev = pondsOf.get(m);
  if (prev) m.lakes = m.lakes.filter((p) => !prev.includes(p));
  for (const h of m.specialLots ?? []) {
    const lot = { kind: 'special' as const, ...h, floors: 0, seed: rng.int(1e6) }, content = lotContent(lot);
    occ.take(h.x, h.z, h.rot, h.w / 2 + 0.6, h.d / 2 + 0.6);
    lots.push({ ...lot, content }, ...content.lots);
    used.set(h.special, (used.get(h.special) ?? 0) + 1);
  }
  for (const h of m.handLots ?? []) {
    const lot: Lot = { ...h, seed: h.seed ?? Math.round(Math.abs(h.x * 131 + h.z * 71)) };
    occ.take(h.x, h.z, h.rot, h.w / 2 + 0.3, h.d / 2 + 0.3);
    if (h.wing) occ.take(h.wing.x, h.wing.z, h.rot, h.wing.w / 2 + 0.3, h.wing.d / 2 + 0.3);
    lots.push(lot);
  }
  // M15 Mitte (`strictLots`): side paths keep their whole width free, not only where lot corners test them.
  if (m.strictLots) for (const st of m.streets) if (st.kind === 'path') for (let i = 1; i < st.pts.length; i++) {
    const [ax, az] = st.pts[i - 1]!, [bx, bz] = st.pts[i]!, len = Math.hypot(bx - ax, bz - az);
    occ.take((ax + bx) / 2, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), len / 2 + 1, st.width / 2 + 0.6);
  }
  const ponds: Pt[][] = [], piers: Pier[] = [];

  // 1. Building fronts along streets, both sides.
  for (const s of m.streets) {
    if (s.kind === 'path') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      for (const side of [-1, 1]) {
        let t = rng.range(2, 6);
        let last: SpecialKind | null = null;
        while (t < len - 4) {
          const cx = ax + dx * t;
          const cz = az + dz * t;
          const area = areaAt(m, cx, cz);
          const kind = area?.frontage;
          // M11c: two in five slots become a lot type of this area (never the same type twice in a row).
          if (area?.specials && rng.next() < SPECIAL_SHARE) {
            const pick = area.specials.filter((k) => k !== last && (used.get(k) ?? 0) < (m.specialMax?.[k] ?? SPECIAL_SIZE[k].max)).sort((p, q) => (used.get(p) ?? 0) - (used.get(q) ?? 0) || rng.next() - 0.5)[0];
            const S = pick && SPECIAL_SIZE[pick];
            // Full size first, then smaller (short street pieces and close side streets); may overhang the piece end.
            const w0 = pick && rng.range(S!.w[0], S!.w[1]), d0 = pick && rng.range(S!.d[0], S!.d[1]);
            for (const k of pick ? (pick === 'hinterhof' || pick === 'clubhof' || pick === 'jazzhof' || pick === 'passage' ? [1, 0.93] : pick === 'markt' || pick === 'kirchhof' ? [1, 0.85, 0.72, 0.62, 0.54] : [1, 0.85, 0.72]) : []) {
              const w = w0! * k, d = d0! * k;
              const nx = -dz * side, nz = dx * side, off = s.width / 2 + Math.max(1.2, s.sidewalk ?? 0) + d / 2;
              const x = cx + dx * (w / 2) + nx * off, z = cz + dz * (w / 2) + nz * off, rot = Math.atan2(-nx, -nz);
              if (t + w * 0.5 < len && areaAt(m, x, z) === area && streetDist(m, x, z).d > d / 2 - 0.5 && cornersOk(m, x, z, rot, w / 2, d / 2) && occ.free(x, z, rot, w / 2 + 0.6, d / 2 + 0.6)) {
                const lot = { kind: 'special' as const, special: pick!, x, z, rot, w, d, floors: 0, seed: rng.int(1e6) };
                const content = lotContent(lot);
                occ.take(x, z, rot, w / 2 + 0.6, d / 2 + 0.6);
                lots.push({ ...lot, content }, ...content.lots);
                if (content.pond) ponds.push(content.pond);
                if (content.pier) piers.push(content.pier);
                used.set(pick!, (used.get(pick!) ?? 0) + 1);
                last = pick!;
                t += w + rng.range(1, 3);
                break;
              }
            }
            if (last === pick && pick) continue;
          }
          if (!kind) {
            t += 6;
            continue;
          }
          if (s.block && (kind === 'altbau' || kind === 'platte')) {
            t = blockSlot(m, s, rng, occ, lots, area!, ax, az, dx, dz, side, t, len);
            continue;
          }
          // Altbau streets get single-storey shops (Läden, Spätis) between the blocks.
          const kind2: LotKind = kind === 'altbau' && rng.next() < 0.18 ? 'shop' : kind;
          const L = LOT[kind2];
          const w = rng.range(L.w[0], L.w[1]);
          const d = rng.range(L.d[0], L.d[1]);
          // Normal pointing away from the street on this side; the front faces the street.
          const nx = -dz * side;
          const nz = dx * side;
          const off = s.width / 2 + Math.max(L.setback, s.sidewalk ?? 0) + d / 2;
          const x = cx + dx * (w / 2) + nx * off;
          const z = cz + dz * (w / 2) + nz * off;
          // Houses sit slightly askew; Altbau follows the street line.
          const rot = Math.atan2(-nx, -nz) + (kind2 === 'house' ? rng.range(-0.15, 0.15) : 0);
          // Altbau and shops close the street front (small margin); houses keep their gardens.
          const mg = kind2 === 'house' || kind2 === 'platte' ? 1 : 0.3;
          const ok = t + w < len + 2 && areaAt(m, x, z) === area && streetDist(m, x, z).d > d / 2 - 0.5 && cornersOk(m, x, z, rot, w / 2, d / 2) && occ.free(x, z, rot, w / 2 + mg, d / 2 + mg);
          if (ok && rng.next() > 0.07) {
            const lot: Lot = { kind: kind2, x, z, rot, w, d, floors: L.floors[0] + rng.int(L.floors[1] - L.floors[0] + 1), seed: rng.int(1e6) };
            // Ruinenstadt: about half of the ordinary buildings are burnt-out shells (Johannes, 2026-11-15).
            if (rng.next() < 0.5) lot.ruin = true;
            // M11d: chamfers, risalits, niches, setbacks and open courtyards, cut out of the same rectangle.
            const shape = pickLotShape(kind2, w, d, lot.seed, cornerSide(m, s, lot));
            if (shape) lot.shape = shape;
            if (rng.next() < L.wing) {
              // Wing behind the back facade at one end: local +a along the front, -b away from the street.
              const ww = rng.range(4, Math.min(7, w * 0.5));
              const wd = rng.range(4, 8);
              const a = rng.pick([-1, 1]) * (w / 2 - ww / 2);
              const b = -(d / 2 + wd / 2) + 0.05;
              const wx = x + Math.cos(rot) * a + Math.sin(rot) * b;
              const wz = z - Math.sin(rot) * a + Math.cos(rot) * b;
              // Checked before the main lot takes its cells (the wing touches its back facade).
              if (cornersOk(m, wx, wz, rot, ww / 2, wd / 2) && areaAt(m, wx, wz) === area && occ.free(wx, wz, rot, ww / 2 + mg, wd / 2 + mg - 0.3)) {
                occ.take(wx, wz, rot, ww / 2 + mg, wd / 2 + mg);
                lot.wing = { x: wx, z: wz, w: ww, d: wd };
              }
            }
            occ.take(x, z, rot, w / 2 + mg, d / 2 + mg);
            lots.push(lot);
            t += w + rng.range(L.gap[0], L.gap[1]);
          } else {
            t += rng.range(1.5, 3);
          }
        }
      }
    }
  }

  // M11c ponds are lake water from here on (trees, scatter, walk grid); registered once per map.
  m.lakes.push(...ponds);
  m.piers = piers;
  pondsOf.set(m, ponds);

  // 2. M11d: trees in pits along profile sidewalks, both sides, off bridges, water and crossings.
  for (const s of m.streets) {
    if (!s.profile || !s.sidewalk) continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt, [bx, bz] = s.pts[i] as Pt, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = TREE_PIT.gap / 2; t < len; t += TREE_PIT.gap) for (const side of [-1, 1]) {
        const off = s.width / 2 + TREE_PIT.fromCurb, x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        if (isWater(m, x, z) || onBridge(m, x, z, 2) || reserved(m, x, z, 1) || m.streets.some((o) => o !== s && lineDist(o.pts, x, z) < o.width / 2 + 1.5)) continue;
        if (!occ.free(x, z, 0, 0.8, 0.8)) continue;
        occ.take(x, z, 0, 0.8, 0.8);
        lots.push({ kind: 'tree', x, z, rot: rng.range(0, Math.PI * 2), w: rng.range(4, 5.5), d: 4.5, floors: 0, seed: rng.int(1e6) });
      }
    }
  }

  // 3. Trees on free ground, by area density.
  const step = 4.5;
  const B = m.bounds;
  for (let z = B.minZ + 3; z < B.maxZ - 3; z += step) {
    for (let x = B.minX + 3; x < B.maxX - 3; x += step) {
      const px = x + rng.range(-1.8, 1.8);
      const pz = z + rng.range(-1.8, 1.8);
      const area = areaAt(m, px, pz);
      const density = area ? area.trees : 0.35;
      if (rng.next() * 100 > density * step * step) continue;
      if (reserved(m, px, pz, 1.5) || streetDist(m, px, pz).d < 2.5) continue;
      const w = rng.range(3.5, 6.5);
      if (!occ.free(px, pz, 0, 1, 1)) continue;
      occ.take(px, pz, 0, 1, 1);
      const tree: Lot = { kind: 'tree', x: px, z: pz, rot: rng.range(0, Math.PI * 2), w, d: w, floors: 0, seed: rng.int(1e6), jungle: area?.jungle };
      // P17: no trunk in or crown right over a fixed nest. Decided after every draw, so the random stream (and every
      // other lot) stays as it was; only this tree is left out.
      if (m.fixedProps.some((p) => p.kind === 'nest' && Math.hypot(px - p.x, pz - p.z) < NEST_RADIUS * p.size + NEST_TREE_CLEAR)) continue;
      lots.push(tree);
    }
  }
  return lots;
}

function cornersOk(m: MapDef, x: number, z: number, rot: number, hw: number, hd: number): boolean {
  const ux = Math.cos(rot);
  const uz = -Math.sin(rot);
  const fx = Math.sin(rot);
  const fz = Math.cos(rot);
  for (const [a, b] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]] as Array<[number, number]>) {
    const px = x + ux * a + fx * b;
    const pz = z + uz * a + fz * b;
    if (reserved(m, px, pz, 1)) return false;
    // Keep buildings off every street, not only their own.
    if (streetDist(m, px, pz).d < 1) return false;
  }
  return true;
}

export function lotColliders(l: Lot): Collider[] {
  if (l.kind === 'special') return [];
  if (l.kind === 'tree') return [{ kind: 'circle', x: l.x, z: l.z, r: l.jungle ? 0.55 : 0.4 }];
  const out: Collider[] = lotBoxesLocal(l).map((q) => {
    const [x, z] = lotToWorld(l, q.a, q.b);
    return { kind: 'box', x, z, hx: q.ha, hz: q.hb, rot: l.rot + q.turn };
  });
  if (l.wing) out.push({ kind: 'box', x: l.wing.x, z: l.wing.z, hx: l.wing.w / 2, hz: l.wing.d / 2, rot: l.rot });
  return out;
}

// ---------------------------------------------------------------- footprints (M11d)

/** What the footprint helpers need of a lot (wings and render frames pass plain blocks). */
export interface LotFrame { x: number; z: number; rot: number; w: number; d: number; shape?: LotShape }

/** Lot frame (a along the front, b toward the street) to world. */
export function lotToWorld(l: LotFrame, a: number, b: number): Pt {
  const c = Math.cos(l.rot), s = Math.sin(l.rot);
  return [l.x + c * a + s * b, l.z - s * a + c * b];
}

/** Front pieces in the lot frame: from a0 to a1 the front line is at b = f (equal neighbours merged). */
export function lotPieces(l: LotFrame): Array<{ a0: number; a1: number; f: number }> {
  const hw = l.w / 2, hd = l.d / 2;
  const out: Array<{ a0: number; a1: number; f: number }> = [];
  let a0 = -hw;
  (l.shape?.front ?? [{ to: hw, back: 0 }]).forEach((p, i, all) => {
    const a1 = i === all.length - 1 ? hw : p.to, f = hd - p.back, prev = out[out.length - 1];
    if (a1 - a0 < 1e-6) return;
    if (prev && Math.abs(prev.f - f) < 1e-6) prev.a1 = a1;
    else out.push({ a0, a1, f });
    a0 = a1;
  });
  return out;
}

/**
 * Footprint outline in the lot frame: the front from left to right (with steps and the chamfer),
 * then the right side, the back and the left side. Same turning sense as the rectangle facades.
 */
export function lotOutlineLocal(l: LotFrame): Pt[] {
  const hw = l.w / 2, hd = l.d / 2, ps = lotPieces(l), ch = l.shape?.chamfer;
  const first = ps[0] as { f: number }, last = ps[ps.length - 1] as { f: number };
  const out: Pt[] = ch?.side === -1 ? [[-hw, first.f - ch.c], [-hw + ch.c, first.f]] : [[-hw, first.f]];
  ps.forEach((p, i) => {
    const next = ps[i + 1];
    if (next) out.push([p.a1, p.f], [p.a1, next.f]);
  });
  if (ch?.side === 1) out.push([hw - ch.c, last.f], [hw, last.f - ch.c]);
  else out.push([hw, last.f]);
  out.push([hw, -hd], [-hw, -hd]);
  return out;
}

/** Footprint outline in world coordinates (main body, without the back wing). */
export function lotOutline(l: LotFrame): Pt[] {
  return lotOutlineLocal(l).map(([a, b]) => lotToWorld(l, a, b));
}

/**
 * The footprint as boxes in the lot frame (center, half sizes, extra turn): one per front piece,
 * a chamfered end as two boxes plus one turned 45° whose outer face is the chamfer. Together they
 * cover the outline exactly, so the hero meets every wall and no air.
 */
export function lotBoxesLocal(l: LotFrame): Array<{ a: number; b: number; ha: number; hb: number; turn: number }> {
  const hd = l.d / 2, ch = l.shape?.chamfer, ps = lotPieces(l);
  const out: Array<{ a: number; b: number; ha: number; hb: number; turn: number }> = [];
  const box = (a0: number, a1: number, b0: number, b1: number): void => {
    if (a1 - a0 > 1e-6 && b1 - b0 > 1e-6) out.push({ a: (a0 + a1) / 2, b: (b0 + b1) / 2, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2, turn: 0 });
  };
  ps.forEach((p, i) => {
    const end = ch && (ch.side === -1 ? i === 0 : i === ps.length - 1) ? ch : undefined;
    if (!end) return box(p.a0, p.a1, -hd, p.f);
    const c = end.c;
    box(p.a0, p.a1, -hd, p.f - c);
    if (end.side === 1) box(p.a0, p.a1 - c, p.f - c, p.f);
    else box(p.a0 + c, p.a1, p.f - c, p.f);
    out.push({ a: end.side === 1 ? p.a1 - 0.75 * c : p.a0 + 0.75 * c, b: p.f - 0.75 * c, ha: (c * Math.SQRT2) / 2, hb: c / (2 * Math.SQRT2), turn: (end.side * Math.PI) / 4 });
  });
  return out;
}

/**
 * M11d: footprint of a street Altbau or shop, from its own seed (the generator's stream is not
 * touched). Altbau: open courtyard (two wings joined at the back), a central or two corner risalits
 * with the rest set back, a deep door niche, a whole front set back, or plain. Lots at a street
 * corner (`corner` -1 left, +1 right) mostly get the Berlin chamfer.
 */
export function pickLotShape(kind: LotKind, w: number, d: number, seed: number, corner: -1 | 0 | 1): LotShape | undefined {
  if (kind !== 'altbau' && kind !== 'shop') return undefined;
  const rng = new Rng(seed * 7 + 3), hw = w / 2;
  const front: LotShape['front'] = [];
  const roll = kind === 'altbau' ? rng.next() : 1;
  if (roll < 0.18 && w >= 12) {
    // Courtyard open to the street: 3.6 to 5.5 m wide, at least 4 m deep, wings at least 3.7 m.
    const gap = rng.range(3.6, Math.min(5.5, w - 7.4)), mid = rng.range(-1, 1) * Math.max(0, (w - gap) / 2 - 3.7);
    front.push({ to: mid - gap / 2, back: 0 }, { to: mid + gap / 2, back: Math.max(4, d * rng.range(0.42, 0.6)) }, { to: hw, back: 0 });
  } else if (roll < 0.42) {
    const r = rng.range(0.5, 0.85);
    if (rng.next() < 0.6) {
      // Central risalit at the front line, the rest of the front set back.
      const bw = rng.range(3.4, Math.max(3.6, Math.min(5.5, w - 5.4))), mid = rng.range(-0.15, 0.15) * (w - bw);
      front.push({ to: mid - bw / 2, back: r }, { to: mid + bw / 2, back: 0 }, { to: hw, back: r });
    } else {
      // Two corner risalits, the middle set back.
      const ew = rng.range(2.6, Math.min(3.6, w / 3.2));
      front.push({ to: -hw + ew, back: 0 }, { to: hw - ew, back: r }, { to: hw, back: 0 });
    }
  } else if (roll < 0.62) {
    // Deep door niche (recessed entrance).
    const nw = rng.range(2.2, 2.8), at = rng.range(-hw + 2.4, hw - 2.4 - nw);
    front.push({ to: at, back: 0 }, { to: at + nw, back: rng.range(1.2, 1.8) }, { to: hw, back: 0 });
  } else if (roll < 0.74) {
    // The whole front stands back behind a small forecourt.
    front.push({ to: hw, back: rng.range(0.8, 1.6) });
  } else front.push({ to: hw, back: 0 });
  const shape: LotShape = { front };
  if (corner && rng.next() < 0.85) {
    // The chamfer wins at a street corner: a front piece too narrow for it gives way to a plain front.
    const c = kind === 'shop' ? rng.range(1.6, 2.4) : rng.range(2.2, 3.4);
    const p = lotPieces({ x: 0, z: 0, rot: 0, w, d, shape }), end = (corner < 0 ? p[0] : p[p.length - 1]) as { a0: number; a1: number };
    if (end.a1 - end.a0 < c + 1.2) shape.front = [{ to: hw, back: 0 }];
    shape.chamfer = { side: corner, c };
  }
  return shape.chamfer || front.length > 1 || (front[0] as { back: number }).back > 0 ? shape : undefined;
}

/** Which front corner of a street lot (-1 left, +1 right, 0 none) meets another street. */
function cornerSide(m: MapDef, own: Street, l: LotFrame): -1 | 0 | 1 {
  for (const side of [-1, 1] as const) {
    const [x, z] = lotToWorld(l, side * (l.w / 2 + 3), l.d / 2 - 2);
    if (m.streets.some((o) => o !== own && o.kind !== 'path' && lineDist(o.pts, x, z) < o.width / 2 + 3)) return side;
  }
  return 0;
}
