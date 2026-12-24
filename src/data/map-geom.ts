// Map queries on the ground plane: polygons and polylines, bridges, walls and viaducts, tunnel tubes,
// water, terraces and heights, areas and streets. Pure functions of a `MapDef` (relief is cached per map).
import type { Collider } from '../sim/collide';
import { onFerryPier } from '../sim/ferry';
import { HOCHBAHN_PILLAR, wallHalf, type Area, type Bridge, type GroundKind, type MapDef, type Pt, type Stair, type Street, type Terrace, type Tube, type Viaduct } from './map-format';

/** Inside a track field (`pad` widens it). */
export function inRailYard(m: MapDef, x: number, z: number, pad = 0): boolean {
  return (m.railYards ?? []).some((r) => lineDist(r.pts, x, z) < r.width / 2 + pad);
}

/** Collider centres of the U1 pillars along a viaduct (both sides of the centre line). */
export function hochbahnPillars(v: Viaduct): Pt[] {
  const out: Pt[] = [];
  let acc = HOCHBAHN_PILLAR.step / 2;
  for (let i = 1; i < v.pts.length; i++) {
    const [ax, az] = v.pts[i - 1]!, [bx, bz] = v.pts[i]!, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    for (; acc < len; acc += HOCHBAHN_PILLAR.step) for (const side of [-1, 1]) out.push([ax + ux * acc - uz * HOCHBAHN_PILLAR.across * side, az + uz * acc + ux * HOCHBAHN_PILLAR.across * side]);
    acc -= len;
  }
  return out;
}

/** Boxes along a polyline (one per segment), for walls and solid viaducts. */
function lineBoxes(pts: readonly Pt[], half: number): Collider[] {
  const out: Collider[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, len = Math.hypot(bx - ax, bz - az);
    out.push({ kind: 'box', x: (ax + bx) / 2, z: (az + bz) / 2, hx: half, hz: len / 2, rot: Math.atan2(bx - ax, bz - az) });
  }
  return out;
}

/** Wall and solid viaduct colliders of a map. */
export function barrierColliders(m: MapDef): Collider[] {
  return [
    ...(m.walls ?? []).flatMap((w) => lineBoxes(w.pts, wallHalf(w))),
    ...(m.viaducts ?? []).flatMap((v) => (v.kind === 'stadtbahn' ? lineBoxes(v.pts, v.width / 2) : hochbahnPillars(v).map(([x, z]): Collider => ({ kind: 'circle', x, z, r: HOCHBAHN_PILLAR.r })))),
  ];
}

/** Distance to the nearest wall or solid viaduct edge (Infinity without any). */
export function barrierDist(m: MapDef, x: number, z: number): number {
  let d = Infinity;
  for (const w of m.walls ?? []) d = Math.min(d, lineDist(w.pts, x, z) - wallHalf(w));
  for (const v of m.viaducts ?? []) if (v.kind === 'stadtbahn') d = Math.min(d, lineDist(v.pts, x, z) - v.width / 2);
  return d;
}

/**
 * Inside one tube, `pad` metres clear of its edge. The ends are flat (butt), where the end walls
 * stand; bends are round (playtest 2026-11-20: the round ends were walkable floor without a wall).
 */
export function inTube(t: Tube, x: number, z: number, pad = 0): boolean {
  const g = tubeGeom(t), r = t.width / 2 - pad;
  if (x < g.box[0] - r || x > g.box[1] + r || z < g.box[2] - r || z > g.box[3] + r) return false;
  // Behind either end plane (a short last segment must not let the bend before it round past the end).
  const { seg } = g, n = seg.length / 5, p0 = t.pts[0]!, q1 = t.pts[t.pts.length - 1]!;
  if ((x - p0[0]) * seg[2]! + (z - p0[1]) * seg[3]! < pad) return false;
  if ((x - q1[0]) * seg[(n - 1) * 5 + 2]! + (z - q1[1]) * seg[(n - 1) * 5 + 3]! > -pad) return false;
  for (let i = 0; i < n; i++) {
    const ax = seg[i * 5]!, az = seg[i * 5 + 1]!, ux = seg[i * 5 + 2]!, uz = seg[i * 5 + 3]!, l = seg[i * 5 + 4]!;
    const c = Math.max(0, Math.min(l, (x - ax) * ux + (z - az) * uz));
    const dx = x - ax - ux * c, dz = z - az - uz * c;
    if (dx * dx + dz * dz <= r * r && r > 0) return true;
  }
  return false;
}
/** Per tube: its segments (start, unit direction, length; zero-length ones dropped) and the bounds of its line. */
const TUBE_GEOM = new WeakMap<Tube, { seg: number[]; box: [number, number, number, number] }>();
function tubeGeom(t: Tube): { seg: number[]; box: [number, number, number, number] } {
  let g = TUBE_GEOM.get(t);
  if (g) return g;
  const seg: number[] = [], box: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < t.pts.length; i++) {
    const [x, z] = t.pts[i]!;
    box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], z);
    if (i === 0) continue;
    const [ax, az] = t.pts[i - 1]!, l = Math.hypot(x - ax, z - az);
    if (l >= 1e-6) seg.push(ax, az, (x - ax) / l, (z - az) / l, l);
  }
  TUBE_GEOM.set(t, (g = { seg, box }));
  return g;
}
/** Inside a tunnel tube (always true on open maps). Rubble is inside: use `tunnelWalk` for walking. */
export function inTunnel(m: MapDef, x: number, z: number, pad = 0): boolean {
  return !m.tunnel || m.tunnel.tubes.some((t) => inTube(t, x, z, pad));
}
/** Walkable in a tunnel: inside a tube and not in the collapse (always true on open maps). */
export function tunnelWalk(m: MapDef, x: number, z: number, pad = 0): boolean {
  if (!inTunnel(m, x, z, pad)) return false;
  const r = m.tunnel?.rubble;
  return !r || lineDist(r.pts, x, z) > r.width / 2 + pad;
}

// ---------------------------------------------------------------- geometry

export function inPoly(poly: readonly Pt[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Pt;
    const b = poly[j] as Pt;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Distance to a polyline and the direction of the nearest segment. */
export function lineDist(pts: readonly Pt[], x: number, z: number, dir?: { x: number; z: number }): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    const ax = a[0];
    const az = a[1];
    const dx = b[0] - ax;
    const dz = b[1] - az;
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    // Squared until the end: this runs for every cell of the walk grid, and `Math.hypot` made it take seconds.
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const d = ex * ex + ez * ez;
    if (d < best) {
      best = d;
      if (dir) {
        const l = Math.sqrt(l2);
        dir.x = dx / l;
        dir.z = dz / l;
      }
    }
  }
  return Math.sqrt(best);
}

export function ellipse(cx: number, cz: number, rx: number, rz: number, n = 20): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) out.push([cx + Math.cos((i / n) * Math.PI * 2) * rx, cz + Math.sin((i / n) * Math.PI * 2) * rz]);
  return out;
}

/**
 * Is (x, z) on a bridge deck (with `pad` meters of slack)? A ferry lane counts only at its two
 * piers; the water between is crossed by the boat (`src/sim/ferry.ts`).
 */
export function onBridge(m: MapDef, x: number, z: number, pad = 0): Bridge | null {
  for (const b of m.bridges) {
    if (b.kind === 'ferry') {
      if (onFerryPier(b, x, z) || (pad > 0 && onFerryPier({ ...b, width: b.width + 2 * pad, len: b.len + 2 * pad }, x, z))) return b;
      continue;
    }
    const ux = Math.sin(b.rot);
    const uz = Math.cos(b.rot);
    const dx = x - b.x;
    const dz = z - b.z;
    const along = dx * ux + dz * uz;
    const across = -dx * uz + dz * ux;
    if (Math.abs(along) <= b.len / 2 + pad && Math.abs(across) <= b.width / 2 + pad) return b;
  }
  return null;
}

// ---------------------------------------------------------------- heights (backlog B3)
// The sim stays 2D: retaining walls and stair sides are blocked cells of the walk grid; the
// renderer lifts ground, buildings and characters to `heightAt`.

/** Position on a stair: along (0 at the low end … 1 at the top) and across (meters from the axis). */
function stairLocal(s: Stair, x: number, z: number): { along: number; across: number } {
  const ux = Math.sin(s.rot);
  const uz = Math.cos(s.rot);
  const dx = x - s.x;
  const dz = z - s.z;
  return { along: (dx * ux + dz * uz) / s.len + 0.5, across: -dx * uz + dz * ux };
}

export function onStair(t: Terrace, x: number, z: number, pad = 0): Stair | null {
  for (const s of t.stairs) {
    const l = stairLocal(s, x, z);
    if (l.along >= -pad / s.len && l.along <= 1 + pad / s.len && Math.abs(l.across) <= s.width / 2 + pad) return s;
  }
  return null;
}

/** Distance from a point to the outline of a closed polygon. */
export function polyEdgeDist(poly: readonly Pt[], x: number, z: number): number {
  // The closing edge on its own, so the outline is not copied for every point asked.
  return Math.min(lineDist(poly, x, z), lineDist([poly[poly.length - 1] as Pt, poly[0] as Pt], x, z));
}

/** Smooth deterministic noise in about [-1, 1] (sums of sines), for banks and relief. */
export function wobble(x: number, z: number, f = 1): number {
  return (
    (Math.sin(x * 0.11 * f + Math.sin(z * 0.07 * f) * 2.1) * Math.cos(z * 0.13 * f + Math.sin(x * 0.05 * f) * 1.7) +
      0.5 * Math.sin((x + z) * 0.23 * f + 1.3)) /
    1.5
  );
}

/** Urban banks (cobbles or asphalt areas) are straight stone quays; the rest wobble. */
export function isQuay(m: MapDef, x: number, z: number): boolean {
  const g = areaAt(m, x, z)?.ground ?? m.defaultGround;
  return g === 'cobbles' || g === 'asphalt';
}

/** Meters the natural bank moves into (+) or out of (-) the water here. */
function bankShift(m: MapDef, x: number, z: number): number {
  if (isQuay(m, x, z)) return 0;
  // Bridge and ferry heads keep the authored width so decks always reach land.
  for (const b of m.bridges) if (Math.hypot(x - b.x, z - b.z) < b.len / 2 + 6) return 0;
  return 2.2 * wobble(x, z, 2.2) + 0.8 * wobble(z, x, 5);
}

// Relief: low rolling ground in parks and forests, flat on streets, near water, buildings and
// landmarks. Precomputed on a 2 m grid per map (bilinear lookup) because heightAt runs per frame.
const RELIEF_CELL = 2;
const RELIEF_AMP: Record<GroundKind, number> = { cobbles: 0, asphalt: 0, grass: 0.6, forest: 1.5, jungle: 1.2 };
const reliefGrids = new WeakMap<MapDef, { nx: number; nz: number; v: Float32Array }>();

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** M11d: water surface and riverbed below the street level (quays 1.7 m high, Johannes 2026-11-17). */
export const WATER_Y = -1.7;
export const BED_Y = -2.7;
/** Natural banks fall this far over `BANK_RUN` meters toward the water. */
const BANK_DROP = 1.1;
const BANK_RUN = 4.5;

/**
 * Negative height where a natural (non-quay) bank slopes down to the water; 0 elsewhere. `d` is the
 * distance to the nearest water cell of the relief grid (meters, cell centers), so the bank costs a
 * few array lookups per cell at load instead of dozens of water tests.
 */
function bankSlope(m: MapDef, x: number, z: number, d: number): number {
  const edge = Math.max(0.4, d - RELIEF_CELL / 2);
  if (edge >= BANK_RUN || isQuay(m, x, z)) return 0;
  for (const b of m.bridges) if (Math.hypot(x - b.x, z - b.z) < b.len / 2 + 6) return 0;
  for (const l of m.landmarks) if (Math.hypot(x - l.x, z - l.z) < Math.max(l.hx, l.hz) + l.clear + 2) return 0;
  const f = smooth01((streetDist(m, x, z).d - 2) / 4);
  return -BANK_DROP * f * (1 - edge / BANK_RUN) ** 2;
}

/** `water`: distance to the nearest water cell (relief grid), so relief stays flat near water without water tests. */
function reliefSample(m: MapDef, x: number, z: number, water: number): number {
  if (water <= 5) return 0;
  const amp = RELIEF_AMP[areaAt(m, x, z)?.ground ?? m.defaultGround];
  if (amp === 0) return 0;
  let f = smooth01((streetDist(m, x, z).d - 3) / 10);
  for (const h of m.hills) f = Math.min(f, smooth01((Math.hypot(x - h.x, z - h.z) - h.r - h.slope - 2) / 6));
  for (const t of m.terraces) f = Math.min(f, inPoly(t.poly, x, z) ? 0 : smooth01((polyEdgeDist(t.poly, x, z) - 2) / 6));
  for (const l of m.landmarks) f = Math.min(f, smooth01((Math.hypot(x - l.x, z - l.z) - Math.max(l.hx, l.hz) - l.clear) / 6));
  if (f === 0) return 0;
  return amp * f * (0.5 + 0.5 * wobble(x + 40, z - 17, 0.45));
}

/** Rolling ground height (0 where the map is flat). */
export function reliefAt(m: MapDef, x: number, z: number): number {
  const B = m.bounds;
  let g = reliefGrids.get(m);
  if (!g) {
    const nx = Math.ceil((B.maxX - B.minX) / RELIEF_CELL) + 1;
    const nz = Math.ceil((B.maxZ - B.minZ) / RELIEF_CELL) + 1;
    const v = new Float32Array(nx * nz);
    const wet = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) wet[j * nx + i] = isWater(m, B.minX + i * RELIEF_CELL, B.minZ + j * RELIEF_CELL) ? 1 : 0;
    const reach = Math.ceil(Math.max(BANK_RUN, 6) / RELIEF_CELL);
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const x = B.minX + i * RELIEF_CELL, z = B.minZ + j * RELIEF_CELL;
        let d = Infinity;
        if (!wet[j * nx + i]) {
          for (let b = Math.max(0, j - reach); b <= Math.min(nz - 1, j + reach); b++) {
            for (let a = Math.max(0, i - reach); a <= Math.min(nx - 1, i + reach); a++) if (wet[b * nx + a]) d = Math.min(d, Math.hypot(a - i, b - j) * RELIEF_CELL);
          }
        }
        const bank = d < Infinity ? bankSlope(m, x, z, d) : 0;
        v[j * nx + i] = bank < 0 ? bank : reliefSample(m, x, z, wet[j * nx + i] ? 0 : d);
      }
    }
    g = { nx, nz, v };
    reliefGrids.set(m, g);
  }
  const fx = Math.max(0, Math.min(g.nx - 1.001, (x - B.minX) / RELIEF_CELL));
  const fz = Math.max(0, Math.min(g.nz - 1.001, (z - B.minZ) / RELIEF_CELL));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const w = fz - j;
  const at = (a: number, b: number): number => g.v[b * g.nx + a] ?? 0;
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
}

export function heightAt(m: MapDef, x: number, z: number): number {
  let h = 0;
  for (const hill of m.hills) {
    const d = Math.hypot(x - hill.x, z - hill.z);
    if (d >= hill.r + hill.slope) continue;
    const t = d <= hill.r ? 1 : 1 - (d - hill.r) / hill.slope;
    h = Math.max(h, hill.h * t * t * (3 - 2 * t));
  }
  for (const t of m.terraces) {
    if (inPoly(t.poly, x, z)) h = Math.max(h, t.h);
    const s = onStair(t, x, z);
    if (s) { const b = t.base ?? 0; h = Math.max(h, b + (t.h - b) * Math.max(0, Math.min(1, stairLocal(s, x, z).along))); }
  }
  return h + reliefAt(m, x, z);
}


/** Retaining walls and stair sides block; the stair runs stay open. */
export function terraceWall(m: MapDef, x: number, z: number): boolean {
  for (const t of m.terraces) {
    for (const s of t.stairs) {
      const l = stairLocal(s, x, z);
      if (l.along < -0.05 || l.along > 1.05) continue;
      const side = Math.abs(l.across) - s.width / 2;
      if (side <= 0) return false;
      // Side walls where the stair is more than knee high.
      if (side < 0.45 && l.along * (t.h - (t.base ?? 0)) > 0.5) return true;
    }
    if (polyEdgeDist(t.poly, x, z) < 0.45) return true;
  }
  return false;
}

/** Water with irregular natural banks (`bankShift`); quays and bridge heads keep the authored line. */
export function isWater(m: MapDef, x: number, z: number): boolean {
  if (m.islands.some((p) => inPoly(p, x, z))) return false;
  const near = m.rivers.some((r) => lineDist(r.pts, x, z) < r.width / 2 + 3.2) || m.lakes.some((p) => inPoly(p, x, z) || polyEdgeDist(p, x, z) < 3.2);
  if (!near) return false;
  const e = bankShift(m, x, z);
  return (
    m.rivers.some((r) => lineDist(r.pts, x, z) < r.width / 2 + e) ||
    m.lakes.some((p) => (inPoly(p, x, z) ? polyEdgeDist(p, x, z) > -e : polyEdgeDist(p, x, z) < e))
  );
}

/** Water by the authored lines only (no wobble); for quay walls. */
export function isWaterPlain(m: MapDef, x: number, z: number): boolean {
  if (m.islands.some((p) => inPoly(p, x, z))) return false;
  return m.lakes.some((p) => inPoly(p, x, z)) || m.rivers.some((r) => lineDist(r.pts, x, z) < r.width / 2);
}

export function areaAt(m: MapDef, x: number, z: number): Area | null {
  for (const a of m.areas) if (inPoly(a.poly, x, z)) return a;
  return null;
}

export function streetDist(m: MapDef, x: number, z: number, dir?: { x: number; z: number }): { d: number; street: Street | null } {
  let d = Infinity;
  let street: Street | null = null;
  const tmp = { x: 0, z: 0 };
  for (const s of m.streets) {
    const sd = lineDist(s.pts, x, z, tmp) - s.width / 2;
    if (sd < d) {
      d = sd;
      street = s;
      if (dir) {
        dir.x = tmp.x;
        dir.z = tmp.z;
      }
    }
  }
  return { d, street };
}
