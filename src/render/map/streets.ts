// Street ribbons with round joints, street profiles and world-space UV helpers.

import { valueNoise } from './patch-noise';
import { BufferGeometry, type Material, Matrix4, PlaneGeometry, RingGeometry, Vector3 } from 'three';
import { isWater, lineDist, type MapDef, onBridge, type Pt, type Street, streetDist } from '../../data/map';
import { BatchSet } from '../batch';
import { TRAM_RAILS, TRAM_SECTION, tramOffsetPoint } from '../tram-rails';
import { TRAM_BRIDGE_DECK } from '../../data/tram';
import type { ChunkBuilder, RGB } from '../map-world';
import type { MapMats } from './mats';
import { surfaceAt } from './ground';
import { DECK_TOP } from './water';

/** Width of the dirty strip along a kerb (m) and its tint at the kerb. */
const GUTTER = 1.1;
const GUTTER_TINT: RGB = [0.42, 0.44, 0.36];
const CLEAN: RGB = [1, 1, 1];

/**
 * Weeds, leaves and rubbish that gather along a kerb: up to one of each per 3 m piece, at a place the position
 * alone decides (no shared random stream, so nothing else in the map moves). They join batches the chunks have.
 */
function kerbLife(m: MapDef, b: ChunkBuilder, mats: MapMats, x: number, z: number, dx: number, dz: number, len: number, side: number): void {
  const hash = (k: number): number => { const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return h - Math.floor(h); };
  const spot = (t: number, off: number): Vector3 => {
    const px = x + dx * t - dz * off * side, pz = z + dz * t + dx * off * side;
    return new Vector3(px, surfaceAt(m, px, pz), pz);
  };
  for (let i = 0; i < 2; i++) {
    if (hash(i) > 0.34) continue;
    const p = spot(hash(i + 10) * len, hash(i + 20) < 0.6 ? -0.2 : 0.2), s = 0.35 + 0.5 * hash(i + 30), warm = hash(i + 40);
    for (let c = 0; c < 2; c++) {
      const mt = new Matrix4().makeRotationY(warm * 6 + (c * Math.PI) / 2).scale(new Vector3(s, s, s)).setPosition(p);
      b.cards.of(mats.frond).add(WEED, mt, [0.75 + 0.45 * warm, 0.95, 0.5]);
    }
  }
  if (hash(5) < 0.24) {
    const s = 0.8 + 1.1 * hash(6);
    const p = spot(hash(7) * len, -0.15 - s * 0.45);
    p.y += 0.05;
    b.solid.of(mats.litter).add(hash(8) < 0.65 ? LEAVES : TRASH, new Matrix4().makeRotationY(hash(9) * 6).scale(new Vector3(s, 1, s)).setPosition(p));
  }
}
const WEED = new PlaneGeometry(1.3, 0.85).translate(0, 0.42, 0);
/** One cell of the litter atlas as a flat decal (see `buildScatter`). */
function litterCell(cu: number, cv: number): BufferGeometry {
  const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cu + uv.getX(i)) / 2, (cv + uv.getY(i)) / 2);
  return g;
}
const LEAVES = litterCell(1, 1), TRASH = litterCell(0, 0);

/** How far (m) the edge of a path bulges out at a point of its ideal edge line. */
function pathEdge(x: number, z: number): number {
  return (valueNoise(x * 0.75 + 5, z * 0.75) - 0.5) * 0.9 + (valueNoise(x * 2.3, z * 2.3 + 17) - 0.5) * 0.3;
}

/** Street ribbons with round joints; world-space UVs keep the texture seamless. */
export function buildStreets(m: MapDef, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  // Ground under a street point: the bridge deck top on bridges (not ferries), else the ground surface.
  const ground = (x: number, z: number): number => {
    const br = onBridge(m, x, z);
    return br && br.kind !== 'ferry' ? Math.max(surfaceAt(m, x, z), DECK_TOP) : surfaceAt(m, x, z);
  };
  for (const s of m.streets) {
    const others: MapDef = { ...m, streets: m.streets.filter(o => o !== s) };
    const mat = s.kind === 'main' ? mats.asphalt : s.kind === 'path' ? mats.path : mats.cobbles;
    const y = s.kind === 'main' ? 0.025 : s.kind === 'path' ? 0.015 : 0.02;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      // Pieces of at most 3 m, so they land in the right chunk and follow banks and hills.
      const pieces = Math.ceil(len / 3);
      for (let p = 0; p < pieces; p++) {
        const t0 = (p / pieces) * len;
        const t1 = ((p + 1) / pieces) * len;
        const x0 = ax + dx * t0;
        const z0 = az + dz * t0;
        const x1 = ax + dx * t1;
        const z1 = az + dz * t1;
        if (isWater(m, (x0 + x1) / 2, (z0 + z1) / 2) && !onBridge(m, (x0 + x1) / 2, (z0 + z1) / 2)) continue;
        const nx = -dz * (s.width / 2);
        const nz = dx * (s.width / 2);
        // On a bridge the ribbon lies on the deck (top at DECK_TOP), never at the deck's own height.
        const v = (x: number, z: number): Vector3 => {
          const br = onBridge(m, x, z);
          return new Vector3(x, y + (br && br.kind !== 'ferry' ? Math.max(surfaceAt(m, x, z), DECK_TOP) : surfaceAt(m, x, z)), z);
        };
        const b = chunkOf((x0 + x1) / 2, (z0 + z1) / 2);
        const batch = b.solid.of(mat);
        // Point on the piece: u along (0..1), w across (-1..1).
        const at = (u: number, w: number): Vector3 => {
          const x = x0 + (x1 - x0) * u + nx * w, z = z0 + (z1 - z0) * u + nz * w;
          // A trodden path has no straight edge.
          if (s.kind !== 'path' || Math.abs(w) < 1) return v(x, z);
          const k = pathEdge(x, z) / (s.width / 2);
          return v(x + nx * w * k, z + nz * w * k);
        };
        // On curved ground one flat quad cuts through the slope (playtest 2026-11-17): where its
        // middle or an edge leaves the ground by more than 1.5 cm, lay it in cells of about a meter.
        const c00 = at(0, -1), c01 = at(0, 1), c11 = at(1, 1), c10 = at(1, -1);
        const flatY = (u: number, w: number): number => { const k = (w + 1) / 2; return (c00.y * (1 - k) + c01.y * k) * (1 - u) + (c10.y * (1 - k) + c11.y * k) * u; };
        const bent = ([[0.5, 0], [0.5, -1], [0.5, 1], [0, 0], [1, 0], [0.25, -0.5], [0.75, 0.5]] as const).some(([u, w]) => Math.abs(at(u, w).y - flatY(u, w)) > 0.015);
        const nu = s.kind === 'path' ? Math.ceil((t1 - t0) / 0.6) : bent ? Math.max(1, Math.ceil((t1 - t0) / 1)) : 1;
        // Across: the carriageway in the middle and a dark, dirty gutter along each kerb.
        const g = s.kind === 'path' ? 0 : Math.min(0.4, (2 * GUTTER) / s.width);
        const inner = bent ? Math.max(1, Math.ceil(s.width / 1)) : 1;
        const cuts = Array.from({ length: inner + 1 }, (_, k) => (-1 + g) + ((2 - 2 * g) * k) / inner);
        if (g) { cuts.unshift(-1); cuts.push(1); }
        for (let iu = 0; iu < nu; iu++) for (let iw = 0; iw + 1 < cuts.length; iw++) {
          const u0 = iu / nu, u1 = (iu + 1) / nu, w0 = cuts[iw]!, w1 = cuts[iw + 1]!;
          const c0 = w0 === -1 && g ? GUTTER_TINT : CLEAN, c1 = w1 === 1 && g ? GUTTER_TINT : CLEAN;
          // quad() takes counter-clockwise corners seen from above; UVs in world meters.
          batch.quad([at(u0, w0), at(u0, w1), at(u1, w1), at(u1, w0)], [0, 0, 1, 1], [c0, c1, c1, c0]);
          fixWorldUv(batch, 4, 4);
        }
        if (s.tram) {
          // Embedded grooved rails: worn steel head, inward flange groove and guard lip,
          // rust at the edges and an asphalt repair seam. No exposed railway sleepers in a street.
          for (const rail of TRAM_RAILS) for (const band of TRAM_SECTION) {
            const off = rail.offset + rail.inward * band.offset;
            const point = (offset: number, t: number): Vector3 => {
              const a = tramOffsetPoint(s.pts, i - 1, offset);
              const c = tramOffsetPoint(s.pts, i, offset);
              const x = a[0] + (c[0] - a[0]) * t;
              const z = a[1] + (c[1] - a[1]) * t;
              const surface = (onBridge(m, x, z) ? Math.max(y, TRAM_BRIDGE_DECK) : y) + (s.profile === 'allee' ? 0.07 : 0);
              return new Vector3(x, surfaceAt(m, x, z) + surface + band.height, z);
            };
            const half = band.width / 2;
            const corners: [Vector3, Vector3, Vector3, Vector3] = [
              point(off + half, t0 / len), point(off - half, t0 / len),
              point(off - half, t1 / len), point(off + half, t1 / len),
            ];
            const material = band.kind === 'seam' ? mats.asphalt : band.kind === 'rust' ? mats.rust
              : band.kind === 'groove' ? mats.rubber : mats.railSteel;
            const tint: RGB = band.kind === 'guard' ? [0.5, 0.47, 0.42] : band.kind === 'seam' ? [0.63, 0.59, 0.54]
              : band.kind === 'head' ? [0.96, 0.98, 1] : [1, 1, 1];
            const railBatch = b.solid.of(material);
            railBatch.quad(corners, [0, 0, 1, 1], [tint]);
            fixWorldUv(railBatch, 4, 4);
          }
        }
      }
      // Round joints at bends, and round caps where an end meets another street (square ends left wedges
      // and overlaps where one street turns into the next, Johannes 2026-12-02); dead ends of roads stay square, paths end round.
      // The round joint lies on the ground vertex by vertex (rings every meter): a flat disc dug into
      // one side of a slope and floated over the other (Müggelberge, Dino-Hügel; Johannes 2026-12-02).
      // Normals follow the slope like the ribbons' (Codex review, PR 116), or the disc shows as a lit patch.
      const disc = (cx: number, cz: number): void => {
        const r = s.width / 2;
        const g = new RingGeometry(0, r, s.kind === 'path' ? 32 : 20, Math.max(1, Math.ceil(r)));
        g.rotateX(-Math.PI / 2);
        const pos = g.getAttribute('position');
        if (s.kind === 'path') for (let k = 0; k < pos.count; k++) {
          const x = pos.getX(k), z = pos.getZ(k), d = Math.hypot(x, z);
          if (d > r - 0.01) { const f = 1 + pathEdge(cx + x, cz + z) / r; pos.setX(k, x * f); pos.setZ(k, z * f); }
        }
        for (let k = 0; k < pos.count; k++) pos.setY(k, ground(cx + pos.getX(k), cz + pos.getZ(k)) + y + 0.001);
        g.computeVertexNormals();
        worldUv(g, cx, cz, 4);
        chunkOf(cx, cz).solid.of(mat).add(g, new Matrix4().setPosition(cx, 0, cz));
      };
      if (i === 1 && (s.kind === 'path' || roundEnd(others, ax, az, s.width / 2))) disc(ax, az);
      if (i < s.pts.length - 1 || s.kind === 'path' || roundEnd(others, bx, bz, s.width / 2)) disc(bx, bz);
    }
    buildEdges(m, others, s, mats, chunkOf, y);
  }
}

/**
 * A road end gets a round cap where it meets another street (it fills the wedge where one street turns
 * into the next), but not where it runs into a cross street, ending in its side or between two streets
 * that start there in opposite directions: there the cap bulged past the far edge of a narrower cross
 * street (Friedrichstraße, Ebertstraße in Mitte; 2026-12-02), and the square end already stops inside it.
 */
export function roundEnd(others: MapDef, x: number, z: number, r: number): boolean {
  const { d, street } = streetDist(others, x, z);
  if (d >= 0.5 || !street) return false;
  const away: Array<{ w: number; dx: number; dz: number }> = [];
  for (const o of others.streets) {
    if (o.kind === 'path') continue;
    const n = o.pts.length;
    for (const [k, j] of [[0, 1], [n - 1, n - 2]] as const) {
      const [ox, oz] = o.pts[k]!, [px, pz] = o.pts[j]!;
      if (Math.hypot(ox - x, oz - z) >= r) continue;
      const l = Math.hypot(px - ox, pz - oz) || 1;
      away.push({ w: o.width, dx: (px - ox) / l, dz: (pz - oz) / l });
    }
  }
  if (!away.length) return r <= street.width + d + 0.3; // far edge of the cross street: centre distance d + W/2, then W/2 more
  const across = away.some((a) => away.some((b) => a.dx * b.dx + a.dz * b.dz < -0.7));
  return !across || r <= Math.max(...away.map((a) => a.w)) / 2 + 0.3;
}

/** A line beside a street: curb, sidewalk, lane paint, grass track. */
interface EdgeLine { kerb?: number; off: number; pad: number; mat: Material; w: number; h: number; lift: number; tint: RGB; dash?: boolean; onBridges?: boolean }

/**
 * Curbs (v2, M11b) and the M11d profile (Johannes, 2026-11-17: `haupt` dashed lane lines beside the tram,
 * a solid parking line and sidewalks; `allee` a raised grass track with low curbs and sidewalks), laid
 * along offset lines of the whole street: round on the outside of a bend, mitred on the inside, and
 * continued round the corner where the street runs on into the next one. Each line stops where another
 * street's carriageway (plus `pad`) begins, so junctions are open. Merged slabs, no extra draws.
 */
function buildEdges(m: MapDef, others: MapDef, s: Street, mats: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder, y: number): void {
  const lines: EdgeLine[] = [];
  const paintTint: RGB = [0.92, 0.9, 0.84];
  if (s.kind !== 'path') for (const side of [-1, 1]) lines.push({ kerb: side, off: side * (s.width / 2 + 0.12), pad: CURB_PAD, mat: mats.cobbles, w: 0.24, h: 0.16, lift: 0.06, tint: [0.8, 0.8, 0.78] });
  if (s.profile === 'haupt') for (const side of [-1, 1]) {
    lines.push({ off: side * 3.1, pad: 0, mat: mats.concrete, w: 0.12, h: 0.01, lift: y + 0.006, tint: paintTint, dash: true });
    lines.push({ off: side * (s.width / 2 - 2.2), pad: 0, mat: mats.concrete, w: 0.1, h: 0.01, lift: y + 0.006, tint: paintTint });
  }
  if (s.profile === 'allee') {
    lines.push({ off: 0, pad: 0, mat: mats.mossy, w: 5.2, h: 0.07, lift: y + 0.035, tint: [0.3, 0.4, 0.22] });
    for (const side of [-1, 1]) lines.push({ off: side * 2.7, pad: 0, mat: mats.cobbles, w: 0.18, h: 0.1, lift: y + 0.06, tint: [0.78, 0.78, 0.76] });
  }
  const sw = s.profile ? s.sidewalk ?? 0 : 0;
  if (sw > 0) for (const side of [-1, 1]) lines.push({ off: side * (s.width / 2 + 0.12 + sw / 2), pad: CURB_PAD, mat: mats.cobbles, w: sw, h: 0.04, lift: 0.04, tint: [0.74, 0.72, 0.68] });
  const before = joinDir(m, s, 0), after = joinDir(m, s, s.pts.length - 1);
  for (const line of lines) {
    const path = offsetLine(s.pts, line.off, before, after);
    let dashAt = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1] as Pt, [bx, bz] = path[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-3) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      const pieces = Math.ceil(len / 3);
      for (let p = 0; p < pieces; p++) {
        const t0 = (p / pieces) * len, t1 = ((p + 1) / pieces) * len;
        const x0 = ax + dx * t0, z0 = az + dz * t0, x1 = ax + dx * t1, z1 = az + dz * t1;
        // Lines are not drawn on bridges (decks have their own kerbs and railings).
        if (onBridge(m, x0, z0, 1) || onBridge(m, x1, z1, 1)) continue;
        if (line.dash && dashAt++ % 2 === 1) continue;
        const b = chunkOf((x0 + x1) / 2, (z0 + z1) / 2);
        for (const [a, c] of freeRuns(others, x0, z0, dx, dz, t1 - t0, 0, line.pad)) {
          const mid = (a + c) / 2;
          if (isWater(m, x0 + dx * mid, z0 + dz * mid)) continue;
          slab(m, b, line.mat, x0 + dx * a, z0 + dz * a, x0 + dx * c, z0 + dz * c, line.w, line.h, line.lift, line.tint);
          if (line.kerb && c - a > 1.5 && !m.tunnel) kerbLife(m, b, mats, x0 + dx * a, z0 + dz * a, dx, dz, c - a, line.kerb);
        }
      }
    }
  }
}

/**
 * Direction in which the street runs on past its end point `k` (0 or last): the other street whose end
 * meets this one there, when exactly one does and nothing else passes; else null (a junction or dead end).
 */
function joinDir(m: MapDef, s: Street, k: number): Pt | null {
  const [ex, ez] = s.pts[k] as Pt;
  let found: Pt | null = null;
  for (const o of m.streets) {
    if (o === s || o.kind === 'path') continue;
    const n = o.pts.length;
    const [fx, fz] = o.pts[0] as Pt, [lx, lz] = o.pts[n - 1] as Pt;
    let dir: Pt | null = null;
    if (Math.hypot(fx - ex, fz - ez) < 0.5) { const [px, pz] = o.pts[1] as Pt; dir = [px - fx, pz - fz]; }
    else if (Math.hypot(lx - ex, lz - ez) < 0.5) { const [px, pz] = o.pts[n - 2] as Pt; dir = [px - lx, pz - lz]; }
    else if (lineDist(o.pts, ex, ez) < o.width / 2) return null;
    if (!dir) continue;
    if (found) return null;
    const l = Math.hypot(dir[0], dir[1]);
    found = [dir[0] / l, dir[1] / l];
  }
  return found;
}

/**
 * The street's center line moved `off` meters to the side (left of travel for off > 0): round on the
 * outside of each bend (as the joint disc), the miter point on the inside. `before` / `after`: direction
 * of a street that continues the line past the first / last point; the outer corner is then rounded up
 * to the bisector, where the other street's line takes over.
 */
export function offsetLine(pts: readonly Pt[], off: number, before: Pt | null, after: Pt | null): Pt[] {
  const n = pts.length;
  const dir = (i: number): Pt => { const [ax, az] = pts[i] as Pt, [bx, bz] = pts[i + 1] as Pt; const l = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l]; };
  const nrm = (d: Pt): Pt => [-d[1], d[0]];
  const out: Pt[] = [];
  // Corner at vertex v from direction d1 into d2; `half`: only the first half of the outer arc.
  const corner = (v: Pt, d1: Pt, d2: Pt, half: 'first' | 'second' | 'all'): void => {
    const n1 = nrm(d1), n2 = nrm(d2);
    const p1: Pt = [v[0] + n1[0] * off, v[1] + n1[1] * off], p2: Pt = [v[0] + n2[0] * off, v[1] + n2[1] * off];
    const inner = (p2[0] - p1[0]) * d1[0] + (p2[1] - p1[1]) * d1[1] < -1e-6;
    if (Math.abs(d1[0] * d2[1] - d1[1] * d2[0]) < 1e-4 && d1[0] * d2[0] + d1[1] * d2[1] > 0) { if (half !== 'second') out.push(p1); return; }
    if (inner) {
      if (half !== 'all') { out.push(half === 'first' ? p1 : p2); return; }
      const sx = n1[0] + n2[0], sz = n1[1] + n2[1], q = sx * sx + sz * sz;
      const k = q < 0.09 ? 2 * off / 0.3 : (2 * off) / q;
      out.push([v[0] + sx * k, v[1] + sz * k]);
      return;
    }
    let a1 = Math.atan2(n1[1] * off, n1[0] * off), a2 = Math.atan2(n2[1] * off, n2[0] * off);
    let da = a2 - a1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    if (half === 'first') da /= 2;
    if (half === 'second') { a1 += da / 2; da /= 2; }
    const steps = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 12)));
    const r = Math.abs(off);
    for (let k = 0; k <= steps; k++) { const a = a1 + (da * k) / steps; out.push([v[0] + Math.cos(a) * r, v[1] + Math.sin(a) * r]); }
  };
  const first = dir(0), last = dir(n - 2);
  if (before) corner(pts[0] as Pt, [-before[0], -before[1]], first, 'second');
  else out.push([(pts[0] as Pt)[0] + nrm(first)[0] * off, (pts[0] as Pt)[1] + nrm(first)[1] * off]);
  for (let i = 1; i < n - 1; i++) corner(pts[i] as Pt, dir(i - 1), dir(i), 'all');
  if (after) corner(pts[n - 1] as Pt, last, after, 'first');
  else out.push([(pts[n - 1] as Pt)[0] + nrm(last)[0] * off, (pts[n - 1] as Pt)[1] + nrm(last)[1] * off]);
  return out;
}

/**
 * A box of width `w` and height `h` laid from (ax, az) to (bx, bz), its center `lift` above the ground:
 * pitched to the slope and cut into pieces of about a meter where the ground bends, so curbs, sidewalks
 * and lines neither float nor sink on hills (level 3 m boxes stepped like stairs, Johannes 2026-12-02).
 */
function slab(m: MapDef, b: ChunkBuilder, mat: Material, ax: number, az: number, bx: number, bz: number, w: number, h: number, lift: number, tint: RGB): void {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 1e-3) return;
  const ya = surfaceAt(m, ax, az), yb = surfaceAt(m, bx, bz);
  const bend = Math.abs(surfaceAt(m, (ax + bx) / 2, (az + bz) / 2) - (ya + yb) / 2);
  const n = bend > 0.01 ? Math.ceil(len) : 1;
  const yaw = Math.atan2(bx - ax, bz - az);
  let x0 = ax, z0 = az, y0 = ya;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x1 = ax + (bx - ax) * t, z1 = az + (bz - az) * t, y1 = i === n ? yb : surfaceAt(m, x1, z1);
    const l = len / n, rise = y1 - y0;
    const mat4 = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(-Math.atan2(rise, l)));
    mat4.setPosition((x0 + x1) / 2, (y0 + y1) / 2 + lift, (z0 + z1) / 2);
    b.box(mat, mat4, w, h, Math.hypot(l, rise) + 0.02, tint);
    x0 = x1; z0 = z1; y0 = y1;
  }
}

/** A curb is 0.24 m wide: things beside a street keep this far off another street's carriageway. */
const CURB_PAD = 0.24;
/** Sample step along a piece when cutting curbs, sidewalks and lines at junctions. */
const RUN_STEP = 0.25;

/**
 * Stretches [from, to] in meters along a piece (start x0, z0, direction dx, dz, length len) where the line
 * `off` meters to its side stays more than `pad` off every street in `others` (junction cut-outs).
 */
export function freeRuns(others: MapDef, x0: number, z0: number, dx: number, dz: number, len: number, off: number, pad: number): Array<[number, number]> {
  const n = Math.max(1, Math.ceil(len / RUN_STEP));
  const out: Array<[number, number]> = [];
  let first = -1;
  for (let i = 0; i <= n + 1; i++) {
    const t = (i / n) * len;
    const free = i <= n && streetDist(others, x0 + dx * t - dz * off, z0 + dz * t + dx * off).d > pad;
    if (free && first < 0) first = i;
    if (!free && first >= 0) {
      const a = first === 0 ? 0 : ((first - 0.5) / n) * len;
      const c = i - 1 === n ? len : ((i - 0.5) / n) * len;
      if (c - a > 0.2) out.push([a, c]);
      first = -1;
    }
  }
  return out;
}

/** Rewrites the UVs of the last `count` vertices of a batch to world XZ / scale. */
function fixWorldUv(batch: ReturnType<BatchSet['of']>, count: number, scale: number): void {
  const b = batch as unknown as { positions: number[]; uvs: number[] };
  const n = b.positions.length / 3;
  for (let i = n - count; i < n; i++) {
    b.uvs[i * 2] = (b.positions[i * 3] as number) / scale;
    b.uvs[i * 2 + 1] = (b.positions[i * 3 + 2] as number) / scale;
  }
}

function worldUv(g: BufferGeometry, ox: number, oz: number, scale: number): void {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ox) / scale, (pos.getZ(i) + oz) / scale);
}
