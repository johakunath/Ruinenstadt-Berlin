// Ruined Altbau blocks: broken wall profiles, holes, rubble and `buildRuin`.

import { Euler, IcosahedronGeometry, Matrix4, Vector3 } from 'three';
import { inPoly, type Lot, lotBoxesLocal, lotOutlineLocal, lotPieces, lotToWorld, polyEdgeDist, type Pt } from '../../data/map';
import { Rng } from '../../sim/math';
import type { LitMaterial } from '../materials';
import { FLOOR_H, GROUND_H, PARAPET, Run } from '../world';
import type { ChunkBuilder, RGB } from '../map-world';
import { blockFacades, capGeo, Quads, type Side, TONES } from './buildings';

const tmpScale = new Matrix4();

type Profile = Array<[number, number]>;

/** Height of a polyline profile at `s` (clamped at the ends). */
function profileAt(p: Profile, s: number): number {
  if (s <= (p[0] as [number, number])[0]) return (p[0] as [number, number])[1];
  for (let i = 1; i < p.length; i++) {
    const [s1, h1] = p[i] as [number, number];
    if (s <= s1) {
      const [s0, h0] = p[i - 1] as [number, number];
      return s1 - s0 < 1e-6 ? h1 : h0 + ((h1 - h0) * (s - s0)) / (s1 - s0);
    }
  }
  return (p[p.length - 1] as [number, number])[1];
}

/**
 * Broken top line of a ruin wall: nodes every few metres joined by brick-tooth steps, ragged
 * diagonals or a V-shaped break. Steps are two points 2 mm apart. `band` gives the height range
 * of a node at s (see `ruinMass`).
 */
function ruinProfile(rng: Rng, len: number, band: (s: number) => readonly [number, number], gable: number, floor: number): Profile {
  const nodes: Array<[number, number]> = [];
  for (let s = 0; ; s += rng.range(1.6, 4.2)) {
    const at = Math.min(s, len);
    const peak = gable ? gable * Math.max(0, 1 - Math.abs((2 * at) / len - 1)) * rng.range(0.7, 1) : 0;
    const [lo, hi] = band(at);
    nodes.push([at, Math.max(floor, rng.range(lo, hi) + peak)]);
    if (at >= len) break;
  }
  const p: Profile = [nodes[0] as [number, number]];
  for (let i = 1; i < nodes.length; i++) {
    const [sa, ha] = nodes[i - 1] as [number, number], [sb, hb] = nodes[i] as [number, number];
    const roll = rng.next(), span = sb - sa;
    if (roll < 0.5 && span > 0.6) {
      // Brick teeth: courses broken back in steps.
      const n = Math.max(1, Math.min(8, Math.round(Math.abs(hb - ha) / rng.range(0.28, 0.55))));
      let h = ha;
      for (let j = 1; j <= n; j++) {
        const sj = sa + (span * (j - 0.5 + rng.range(-0.3, 0.3))) / n;
        const hj = j === n ? hb : ha + ((hb - ha) * j) / n + rng.range(-0.08, 0.08);
        p.push([sj - 0.001, h], [sj + 0.001, hj]);
        h = hj;
      }
      p.push([sb, hb]);
    } else if (roll < 0.82 || span < 1.2) {
      // Ragged diagonal break.
      const n = Math.max(1, Math.round(span / 0.45));
      for (let j = 1; j < n; j++) p.push([sa + (span * j) / n, ha + ((hb - ha) * j) / n + rng.range(-0.14, 0.14)]);
      p.push([sb, hb]);
    } else {
      // V-break: a chunk fell out between two standing piers.
      const ms = sa + span * rng.range(0.35, 0.65), mh = Math.max(floor, Math.min(ha, hb) - rng.range(0.8, 2.6));
      for (const [s, h] of [[sa + (ms - sa) * 0.5, (ha + mh) / 2 + rng.range(-0.15, 0.15)], [ms, mh], [ms + (sb - ms) * 0.5, (hb + mh) / 2 + rng.range(-0.15, 0.15)], [sb, hb]] as Array<[number, number]>) p.push([s, h]);
    }
  }
  return p;
}

interface Hole { s0: number; s1: number; y: number; h: number }

/** Ruin wall mass, as fractions of the full height: still to the cornice, broken at an upper floor, down to the ground floor. */
const RUIN_LEVELS: ReadonlyArray<readonly [number, number]> = [[0.84, 1.02], [0.45, 0.68], [0.14, 0.3]];

/**
 * M11d: the mass of a ruin wall along its length, in stretches of 2.5 to 6.5 m that still stand to
 * the cornice, broke off at an upper floor or fell down to the ground floor, so the wall tops step
 * clearly from the game camera. The street front keeps more of its height.
 */
function ruinMass(rng: Rng, len: number, street: boolean): (s: number) => readonly [number, number] {
  const w = street ? [0.45, 0.35] : [0.28, 0.4];
  const pick = (): number => {
    const r = rng.next();
    return r < (w[0] as number) ? 0 : r < (w[0] as number) + (w[1] as number) ? 1 : 2;
  };
  const ends: Array<[number, number]> = [];
  let last = -1;
  for (let s = 0; s < len; ) {
    let k = pick();
    if (k === last) k = pick();
    s += rng.range(2.5, 6.5);
    ends.push([s, k]);
    last = k;
  }
  return (s) => RUIN_LEVELS[(ends.find((e) => s <= e[0]) ?? (ends[ends.length - 1] as [number, number]))[1]] as readonly [number, number];
}

/**
 * Stepped remains of a gable (firewall of the old pitched roof) on a flank: brick courses climb
 * from both ends to a broken peak above the old eaves; one course broke out lower.
 */
function gableSteps(rng: Rng, len: number, base: number, peak: number): Profile {
  const n = Math.max(2, Math.round(len / 2 / rng.range(0.75, 1.1))), bite = rng.int(2 * n);
  const p: Profile = [];
  for (let k = 0; k < 2 * n; k++) {
    const s0 = (k * len) / (2 * n), s1 = ((k + 1) * len) / (2 * n);
    let h = base + (peak - base) * (1 - Math.abs(k + 0.5 - n) / n) + rng.range(-0.1, 0.1);
    if (k === bite) h -= rng.range(0.7, 1.6);
    p.push([k ? s0 + 0.001 : s0, h], [k < 2 * n - 1 ? s1 - 0.001 : s1, h]);
  }
  return p;
}

/**
 * Burnt-out shell of an Altbau, shop or house on any footprint (M11d): no roof, wall tops in
 * stretches that still reach the cornice, broke at an upper floor or fell to the ground floor,
 * joined by jagged brick-tooth, diagonal and V-shaped breaks; collapsed corners, a stepped gable
 * on a flank, a chimney stack standing above it all, a broken cross wall inside, windows that break
 * the top line, soot above every opening, charred beam stubs and slab remnants, rubble heaps inside
 * and a little at the foot of the low stretches. Walls meet in mitred corners (also inner corners).
 * Same footprint and collider as the intact lot.
 */
export function buildRuin(b: ChunkBuilder, l: Lot): void {
  const rng = new Rng(l.seed + 77);
  const tone = rng.pick(TONES);
  const plaster = b.mm.plaster[tone] as LitMaterial;
  const house = l.kind === 'house';
  const H = house ? 3.4 + l.floors * 2.9 : GROUND_H + l.floors * FLOOR_H + PARAPET;
  const levels = house ? (l.floors ? [3.2] : []) : Array.from({ length: l.floors }, (_, f) => GROUND_H + f * FLOOR_H);
  const rows: Array<[number, number]> = house ? [[1.1, 1.6], ...(l.floors ? [[4.0, 1.6] as [number, number]] : [])] : [[1.55, 1.75], ...levels.map((y): [number, number] => [y + 0.95, 1.95])];
  const winW = house ? 1.1 : 1.15;
  const wall = 0.4;
  const sides = blockFacades(l), n = sides.length, loc = lotOutlineLocal(l);
  const runs = sides.map((side, i) => new Run({ id: 'r', style: 'altbau', ax: side.a[0], az: side.a[1], bx: side.b[0], bz: side.b[1], depth: 1, floors: 0, tone, features: [], seed: l.seed + i }));
  const prevOf = (i: number): number => (i + n - 1) % n;
  // Vertex i starts side i. Convex corners turn right (outline order as in `lotOutlineLocal`).
  const convex = runs.map((q, i) => { const p = runs[prevOf(i)] as Run; return p.dx * q.dz - p.dz * q.dx < 0; });
  // Inner face: mitred at every vertex, so inner corners close as well as outer ones.
  const miter = runs.map((q, i): Pt => {
    const p = runs[prevOf(i)] as Run, v = (sides[i] as Side).a, k = wall / (1 + p.nx * q.nx + p.nz * q.nz);
    return [v[0] - (p.nx + q.nx) * k, v[1] - (p.nz + q.nz) * k];
  });
  const along = (r: Run, pt: Pt): number => (pt[0] - r.f.ax) * r.dx + (pt[1] - r.f.az) * r.dz;
  const t0 = runs.map((r, i) => along(r, miter[i] as Pt)), t1 = runs.map((r, i) => along(r, miter[(i + 1) % n] as Pt));
  const innU = (i: number, s: number): number => {
    const len = (runs[i] as Run).len, a = t0[i] as number, c = t1[i] as number;
    return s <= 1e-6 ? a : s >= len - 1e-6 ? c : Math.min(Math.max(s, a), c);
  };
  const inn = (i: number, s: number, y: number): Vector3 => (runs[i] as Run).pt(innU(i, s), y, -wall);
  // Collapsed corners (convex, between two real walls): low stump, then a ragged diagonal climbing away.
  const canFall = sides.map((s, i) => convex[i] && s.len >= 3 && (sides[prevOf(i)] as Side).len >= 3);
  const corners: Array<{ low: number; slope: number; r: number } | null> = sides.map((_, i) => (canFall[i] && rng.next() < 0.38 ? { low: rng.range(0.3, 1.6), slope: rng.range(0.9, 2.2), r: rng.range(2, 4.5) } : null));
  const fallable = canFall.flatMap((c, i) => (c ? [i] : []));
  if (!corners.some((c) => c !== null) && fallable.length) corners[rng.pick(fallable)] = { low: rng.range(0.5, 1.8), slope: rng.range(1, 2), r: rng.range(2.5, 4) };
  const ramp = (c: (typeof corners)[number] | undefined, len: number, from0: boolean): Profile | null => {
    if (!c) return null;
    const p: Profile = [];
    for (let d = 0; d <= Math.min(c.r * 2.5, len); d += 0.4) p.push([from0 ? d : len - d, c.low + d * c.slope + (d ? rng.range(-0.12, 0.12) : 0)]);
    return from0 ? p : p.reverse();
  };
  // A gable on one flank: the old pitched roof of a house, the stepped firewall of an Altbau (no windows).
  const flanks = sides.flatMap((s, i) => ((s.face === 1 || s.face === 3) && s.len >= Math.max(6, l.d * 0.62) ? [i] : []));
  const gableSide = flanks.length && (house ? l.floors && rng.next() < 0.6 : rng.next() < 0.45) ? rng.pick(flanks) : -1;
  const ridge = Math.min(l.w, l.d) * 0.42;
  const outer = new Quads(), inner = new Quads(), masonry = new Quads();
  const brickTint: RGB = [0.72, 0.6, 0.54];
  const darkIn: RGB = [0.26, 0.24, 0.24];
  const ends: Array<[number, number]> = [];
  const tops = sides.map((side, i) => {
    const len = side.len;
    // The street front stands highest; back and flanks crumble more.
    const street = side.face === 0 || side.face === 4;
    const mass = ruinMass(rng, len, street);
    const stepped = i === gableSide && !house;
    const base = stepped ? gableSteps(rng, len, H * rng.range(0.7, 0.92), H + rng.range(1.3, 2.6))
      : ruinProfile(rng, len, (s) => { const [lo, hi] = mass(s); return [H * lo, H * hi]; }, i === gableSide ? ridge : 0, 1.1);
    const cuts = [ramp(corners[i], len, true), ramp(corners[(i + 1) % n], len, false)].filter((p): p is Profile => !!p);
    const wallTop = (s: number): number => Math.min(profileAt(base, s), ...cuts.map((p) => profileAt(p, s)));
    // Windows: holes where the wall still stands above them, notches where the break cuts through.
    const holes: Hole[] = [], notches: Hole[] = [];
    const bays = stepped || len < winW + 1 ? 0 : Math.max(1, Math.round(len / 2.7));
    for (let k = 0; k < bays; k++) {
      const mid = ((k + 0.5) * len) / bays;
      for (const [y, h] of rows) {
        if (y < 1.6 && rng.next() < 0.3) continue;
        const w = { s0: mid - winW / 2, s1: mid + winW / 2, y, h };
        let lowest = Infinity;
        for (let s = w.s0 - 0.15; s <= w.s1 + 0.15; s += 0.1) lowest = Math.min(lowest, wallTop(s));
        if (lowest > y + h + 0.45) holes.push(w);
        else if (wallTop(mid) > y + 0.45 && w.s0 > 0.5 && w.s1 < len - 0.5) notches.push(w);
      }
    }
    const top = (s: number): number => Math.min(wallTop(s), ...notches.filter((w) => s > w.s0 && s < w.s1).map((w) => w.y));
    const bps = [...new Set([0, len, ...base.map((p) => p[0]), ...cuts.flatMap((p) => p.map((q) => q[0])), ...[...holes, ...notches].flatMap((w) => [w.s0, w.s1])]
      .filter((s) => s >= 0 && s <= len).map((s) => Math.round(s * 1e4) / 1e4))].sort((x, y) => x - y);
    return { len, bps, top, holes, notches };
  });
  tops.forEach(({ len, bps, top, holes, notches }, i) => {
    const run = runs[i] as Run;
    const tint = (y: number, soot: number): RGB => {
      const low = Math.min(1, y / 1.8), k = 0.82 * (1 - soot);
      return [(0.5 + 0.5 * low - y * 0.012) * k, (0.54 + 0.44 * low - y * 0.012) * k * 0.97, (0.52 + 0.46 * low - y * 0.01) * k * 0.95];
    };
    const sootAt = (s: number, y: number): number => Math.max(0, ...[...holes, ...notches].filter((w) => s >= w.s0 - 0.2 && s <= w.s1 + 0.2 && y >= w.y + w.h - 0.01).map((w) => 0.68 * Math.max(0, 1 - (y - w.y - w.h) / 2.4)));
    const band = new Map<number, number>(bps.map((s) => [s, rng.range(0.18, 0.6)]));
    for (let k = 0; k < bps.length - 1; k++) {
      const sa = bps[k] as number, sb = bps[k + 1] as number;
      if (sb - sa < 1e-4) continue;
      const ta = top(sa + 1e-5), tb = top(sb - 1e-5), mid = (sa + sb) / 2;
      const thick = Math.abs(innU(i, sb) - innU(i, sa)) > 1e-4;
      const here = holes.filter((w) => mid > w.s0 && mid < w.s1).sort((p, q) => p.y - q.y);
      // V1 B cutaway: a 0.4 m lid on the wall where it still stands at the cut height (not over breaks or windows).
      if (b.cutAt !== null) {
        const ch = b.cutAt - b.base;
        if ((ta > ch || tb > ch) && !here.some((w) => ch > w.y && ch < w.y + w.h)) {
          const at = (t: number): number => sa + ((sb - sa) * (t - ta)) / (tb - ta);
          const s0 = ta < ch ? at(ch) : sa, s1 = tb < ch ? at(ch) : sb;
          b.lids.push([run.pt(s0, 0, 0), run.pt(s1, 0, 0), run.pt(s1, 0, -wall), run.pt(s0, 0, -wall)].map((p): Pt => [p.x, p.z]));
        }
      }
      // Vertical pieces of wall between the openings, cut at the dirt line and the soot fade.
      let y0 = 0;
      const pieces: Array<[number, number, number]> = []; // y0, y1 (flat) or -1 for the broken top
      for (const w of here) { pieces.push([y0, w.y, 0]); y0 = w.y + w.h; }
      const solid = y0;
      const lowTop = Math.min(ta, tb);
      const marks = [1.8, ...[...holes, ...notches].filter((w) => mid > w.s0 - 0.2 && mid < w.s1 + 0.2).map((w) => w.y + w.h + 2.4)].filter((y) => y > y0 + 0.05 && y < lowTop - 0.05).sort((p, q) => p - q);
      for (const y of marks) { pieces.push([y0, y, 0]); y0 = y; }
      pieces.push([y0, 0, -1]);
      for (const [a, c, kind] of pieces) {
        const ya = kind < 0 ? Math.max(a, ta) : c, yb = kind < 0 ? Math.max(a, tb) : c;
        if (ya - a < 0.005 && yb - a < 0.005) continue;
        const u0 = (sa + run.f.seed * 1.7) / 6, u1 = (sb + run.f.seed * 1.7) / 6;
        outer.add([run.pt(sa, a, 0), run.pt(sb, a, 0), run.pt(sb, yb, 0), run.pt(sa, ya, 0)], [u0, a / 6, u1, a / 6, u1, yb / 6, u0, ya / 6],
          [tint(a, sootAt(sa, a)), tint(a, sootAt(sb, a)), tint(yb, sootAt(sb, yb)), tint(ya, sootAt(sa, ya))]);
        if (thick) inner.add([inn(i, sb, a), inn(i, sa, a), inn(i, sa, ya), inn(i, sb, yb)], [u1, a / 6, u0, a / 6, u0, ya / 6, u1, yb / 6], [darkIn]);
      }
      // Broken top: spalled plaster shows a ragged brick band, then the brick core on top.
      const ba = Math.min(band.get(sa) ?? 0.3, ta - solid), bb = Math.min(band.get(sb) ?? 0.3, tb - solid);
      if (ba > 0.02 || bb > 0.02) masonry.add([run.pt(sa, ta - ba, 0.012), run.pt(sb, tb - bb, 0.012), run.pt(sb, tb, 0.012), run.pt(sa, ta, 0.012)], [sa / 2, (ta - ba) / 2, sb / 2, (tb - bb) / 2, sb / 2, tb / 2, sa / 2, ta / 2], [[0.62, 0.52, 0.46], [0.62, 0.52, 0.46], [0.42, 0.36, 0.33], [0.42, 0.36, 0.33]]);
      masonry.add([run.pt(sa, ta, 0), run.pt(sb, tb, 0), inn(i, sb, tb), inn(i, sa, ta)], [sa / 2, 0, sb / 2, 0, sb / 2, wall / 2, sa / 2, wall / 2], [brickTint]);
      // Steps in the top line show the cut brick.
      const tn = k + 2 < bps.length ? top(sb + 1e-5) : tb;
      if (Math.abs(tn - tb) > 0.02) {
        const lo = Math.min(tn, tb), hi = Math.max(tn, tb);
        masonry.add(tb > tn ? [run.pt(sb, lo, 0), inn(i, sb, lo), inn(i, sb, hi), run.pt(sb, hi, 0)] : [inn(i, sb, lo), run.pt(sb, lo, 0), run.pt(sb, hi, 0), inn(i, sb, hi)],
          [0, lo / 2, wall / 2, lo / 2, wall / 2, hi / 2, 0, hi / 2], [brickTint]);
      }
    }
    // Window reveals.
    for (const w of holes) {
      const { s0, s1, y, h } = w, t = y + h, rv: RGB = [0.45, 0.4, 0.38];
      masonry.add([run.pt(s0, y, 0), inn(i, s0, y), inn(i, s0, t), run.pt(s0, t, 0)], [0, y / 2, wall / 2, y / 2, wall / 2, t / 2, 0, t / 2], [rv]);
      masonry.add([inn(i, s1, y), run.pt(s1, y, 0), run.pt(s1, t, 0), inn(i, s1, t)], [0, y / 2, wall / 2, y / 2, wall / 2, t / 2, 0, t / 2], [rv]);
      masonry.add([run.pt(s0, y, 0), run.pt(s1, y, 0), inn(i, s1, y), inn(i, s0, y)], [s0 / 2, 0, s1 / 2, 0, s1 / 2, wall / 2, s0 / 2, wall / 2], [rv]);
      masonry.add([run.pt(s1, t, 0), run.pt(s0, t, 0), inn(i, s0, t), inn(i, s1, t)], [s1 / 2, 0, s0 / 2, 0, s0 / 2, wall / 2, s1 / 2, wall / 2], [[0.3, 0.27, 0.26]]);
      // Stone sill and a sooty lintel keep the Altbau rhythm; some sills broke away.
      if (!house && rng.next() < 0.7) b.box(b.mm.stucco, run.mat((s0 + s1) / 2, y - 0.06, 0.1, 0, rng.range(-0.04, 0.04)), winW + 0.36, 0.12, 0.22, [0.55, 0.53, 0.5]);
    }
    for (const w of notches) if (rng.next() < 0.6) b.box(b.mm.stucco, run.mat((w.s0 + w.s1) / 2, w.y - 0.06, 0.1, 0, rng.range(-0.08, 0.08)), winW + 0.3, 0.12, 0.22, [0.5, 0.48, 0.46]);
    // Floor cornices where the wall still stands above them: they end at the breaks like slab edges.
    for (const y of len > 1.2 ? levels : []) {
      let from = -1;
      for (let s = 0; s <= len + 0.01; s += 0.25) {
        const up = s < len && top(s) > y + 0.35 && !holes.some((w) => y > w.y - 0.1 && y < w.y + w.h + 0.1 && s > w.s0 - 0.1 && s < w.s1 + 0.1);
        if (up && from < 0) from = s;
        if (!up && from >= 0) {
          if (s - from > 0.5) b.box(b.mm.stucco, run.mat((from + s) / 2, y, 0.07), s - from, 0.2, 0.16, [0.6, 0.58, 0.55]);
          from = -1;
        }
      }
    }
    ends.push([top(1e-5), top(len - 1e-5)]);
    let sum = 0;
    for (let s = 0.25; s < len; s += 0.5) sum += top(s);
    const avg = sum / Math.max(1, Math.floor(len / 0.5));
    b.shadowBox(run.mat(len / 2, avg / 2, -wall / 2), len, avg, wall);
  });
  // Corner ends: where one wall stands higher than its neighbour, close its end along the mitre.
  tops.forEach(({ len }, i) => {
    const run = runs[i] as Run;
    const [h0, h1] = ends[i] as [number, number];
    const prev = (ends[prevOf(i)] as [number, number])[1], next = (ends[(i + 1) % n] as [number, number])[0];
    if (h0 > prev + 0.02) outer.add([inn(i, 0, prev), run.pt(0, prev, 0), run.pt(0, h0, 0), inn(i, 0, h0)], [0, prev / 6, wall / 6, prev / 6, wall / 6, h0 / 6, 0, h0 / 6], [[0.6, 0.58, 0.55]]);
    if (h1 > next + 0.02) outer.add([run.pt(len, next, 0), inn(i, len, next), inn(i, len, h1), run.pt(len, h1, 0)], [0, next / 6, wall / 6, next / 6, wall / 6, h1 / 6, 0, h1 / 6], [[0.6, 0.58, 0.55]]);
  });
  // Inside: charred floor, beam stubs and slab remnants at the old floor levels, rubble heaps.
  const m4 = new Matrix4().makeRotationY(l.rot).setPosition(l.x, 0.04, l.z);
  const local = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): Matrix4 => m4.clone().multiply(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z));
  if (l.shape) b.geo(b.mm.tar, capGeo(loc, 0.03), m4, [0.35, 0.33, 0.32]);
  else b.box(b.mm.tar, m4, l.w - 0.8, 0.06, l.d - 0.8, [0.35, 0.33, 0.32]);
  const charred: RGB = [0.32, 0.27, 0.23];
  tops.forEach(({ len, top }, i) => {
    const run = runs[i] as Run;
    if (len < 3.5) return;
    for (const y of levels) {
      if (rng.next() < 0.35) continue;
      // Joist stubs: charred beams sticking out of the inner face, some sagging.
      const s0 = rng.range(0.6, Math.max(0.7, len - 3)), k0 = 2 + rng.int(4);
      for (let k = 0; k < k0; k++) {
        const s = s0 + k * rng.range(0.7, 1.0), reach = rng.range(0.4, 2.2);
        if (s > len - 0.5 || top(s) < y + 0.3) continue;
        b.box(b.mm.darkWood, run.mat(s, y - 0.1, -wall - reach / 2 + 0.05, rng.range(-0.05, 0.25 * reach), rng.range(-0.08, 0.08)), 0.18, 0.24, reach, charred);
      }
      // A concrete slab remnant cantilevers from the wall with a ragged edge.
      if (!house && rng.next() < 0.4) {
        const s = rng.range(1, Math.max(1.1, len - 3)), w = rng.range(1.2, 2.8), dep = rng.range(0.6, 1.6);
        if (top(s) > y + 0.3 && top(s + w) > y + 0.3) {
          const sag = rng.range(0, 0.25);
          b.box(b.mm.concrete, run.mat(s + w / 2, y - 0.12, -wall - dep / 2, sag), w, 0.22, dep, [0.55, 0.52, 0.5]);
          for (let x = s + 0.2; x < s + w; x += rng.range(0.35, 0.6)) b.box(b.mm.concrete, run.mat(x, y - 0.14, -wall - dep - 0.15, sag + rng.range(0.1, 0.5), rng.range(-0.2, 0.2)), rng.range(0.3, 0.5), 0.18, rng.range(0.2, 0.5), [0.5, 0.48, 0.46]);
          for (let x = s + 0.3; x < s + w; x += 0.45) b.box(b.mm.rust, run.mat(x, y - 0.2, -wall - dep - 0.3, sag + rng.range(0.3, 0.9)), 0.03, 0.03, 0.5);
        }
      }
    }
  });
  // Chimney stacks: the flue walls outlast everything and stand above the broken tops.
  const backs = sides.flatMap((s, i) => (s.face !== 0 && s.face !== 4 && s.len >= 4 && i !== gableSide ? [i] : []));
  for (let k = house ? (l.floors ? 1 : 0) : 1 + (rng.next() < 0.4 ? 1 : 0); k > 0 && backs.length; k--) {
    const i = rng.pick(backs), run = runs[i] as Run, s = rng.range(1.2, run.len - 1.2);
    const ht = Math.max((tops[i] as { top: (s: number) => number }).top(s) + rng.range(0.6, 2), H * rng.range(0.6, 0.85));
    const soot: RGB = [0.5, 0.43, 0.4];
    b.box(b.mm.brickRuin, run.mat(s, ht / 2, -wall - 0.27), 0.95, ht, 0.55, soot);
    b.box(b.mm.brickRuin, run.mat(s, ht + 0.07, -wall - 0.27), 1.1, 0.14, 0.7, [0.42, 0.37, 0.35]);
    if (rng.next() < 0.6) b.box(b.mm.brickRuin, run.mat(s + rng.range(-0.25, 0.25), ht + 0.32, -wall - 0.27, 0, rng.range(-0.2, 0.2)), 0.3, 0.42, 0.3, [0.45, 0.4, 0.38]);
  }
  // A broken cross wall between front and back (Altbau): the shell no longer reads as an empty box.
  const hw = l.w / 2, hd = l.d / 2, ch = l.shape?.chamfer;
  if (!house && l.w >= 10 && rng.next() < 0.65) {
    const a = rng.range(-hw + 2.6, hw - 2.6), piece = lotPieces(l).find((p) => a >= p.a0 && a <= p.a1);
    const f = piece ? piece.f - (ch && Math.abs(a - ch.side * hw) < ch.c + 0.3 ? ch.c : 0) : -hd;
    const len = f - wall - (-hd + wall), t = 0.15;
    if (len > 4) {
      const [ax, az] = lotToWorld(l, a, -hd + wall), [bx, bz] = lotToWorld(l, a, f - wall);
      const run = new Run({ id: 'x', style: 'altbau', ax, az, bx, bz, depth: 1, floors: 0, tone, features: [], seed: l.seed });
      const p = ruinProfile(rng, len, () => [H * 0.25, H * 0.8], 0, 0.8);
      for (let k = 1; k < p.length; k++) {
        const [sa, ha] = p[k - 1] as [number, number], [sb, hb] = p[k] as [number, number];
        if (sb - sa < 1e-4) {
          const lo = Math.min(ha, hb), hi = Math.max(ha, hb);
          masonry.add([run.pt(sb, lo, t), run.pt(sb, lo, -t), run.pt(sb, hi, -t), run.pt(sb, hi, t)], [0, lo / 2, 0.15, lo / 2, 0.15, hi / 2, 0, hi / 2], [brickTint]);
          masonry.add([run.pt(sb, lo, -t), run.pt(sb, lo, t), run.pt(sb, hi, t), run.pt(sb, hi, -t)], [0, lo / 2, 0.15, lo / 2, 0.15, hi / 2, 0, hi / 2], [brickTint]);
          continue;
        }
        inner.add([run.pt(sa, 0, t), run.pt(sb, 0, t), run.pt(sb, hb, t), run.pt(sa, ha, t)], [sa / 6, 0, sb / 6, 0, sb / 6, hb / 6, sa / 6, ha / 6], [[0.4, 0.37, 0.36], [0.4, 0.37, 0.36], darkIn, darkIn]);
        inner.add([run.pt(sb, 0, -t), run.pt(sa, 0, -t), run.pt(sa, ha, -t), run.pt(sb, hb, -t)], [sb / 6, 0, sa / 6, 0, sa / 6, ha / 6, sb / 6, hb / 6], [[0.4, 0.37, 0.36], [0.4, 0.37, 0.36], darkIn, darkIn]);
        masonry.add([run.pt(sa, ha, t), run.pt(sb, hb, t), run.pt(sb, hb, -t), run.pt(sa, ha, -t)], [sa / 2, 0, sb / 2, 0, sb / 2, 0.15, sa / 2, 0.15], [brickTint]);
      }
      b.shadowBox(run.mat(len / 2, H * 0.25, 0), len, H * 0.5, t * 2);
    }
  }
  outer.flush(b, plaster);
  inner.flush(b, plaster);
  masonry.flush(b, b.mm.brickRuin);
  // Rubble: big heaps under the collapsed corners, smaller ones along the walls, loose bricks.
  const heap = (at: Matrix4, r: number, h: number): void => {
    const g = rng.range(0.55, 0.8);
    const geo = new IcosahedronGeometry(1, 0);
    b.geo(b.mm.brickRuin, geo, at.clone().multiply(new Matrix4().makeRotationY(rng.range(0, 6)).setPosition(0, -h * 0.25, 0)).multiply(tmpScale.makeScale(r, h, r * rng.range(0.7, 1))), [g, g * 0.9, g * 0.85]);
    for (let k = 0; k < 4; k++) {
      const a = rng.range(0, Math.PI * 2), d = r * rng.range(0.4, 1.0);
      b.box(rng.next() < 0.7 ? b.mm.brickRuin : plaster, at.clone().multiply(new Matrix4().makeRotationFromEuler(new Euler(rng.range(-0.5, 0.5), rng.range(0, 3), rng.range(-0.5, 0.5))).setPosition(Math.cos(a) * d, h * 0.35 * rng.next(), Math.sin(a) * d)),
        rng.range(0.3, 0.8), rng.range(0.15, 0.35), rng.range(0.25, 0.5), [g, g * 0.92, g * 0.88]);
    }
  };
  // Heaps stay inside the footprint (a, b in the lot frame).
  const roomFor = (a: number, c: number, r: number): boolean => inPoly(loc, a, c) && polyEdgeDist(loc, a, c) > r * 0.9 + 0.3;
  corners.forEach((c, k) => {
    if (!c) return;
    const v = loc[k] as Pt, p = loc[prevOf(k)] as Pt, q = loc[(k + 1) % n] as Pt;
    // Inward bisector from the two edge directions (local frame).
    const d1 = Math.hypot(v[0] - p[0], v[1] - p[1]), d2 = Math.hypot(q[0] - v[0], q[1] - v[1]);
    const ia = (v[0] - p[0]) / d1 * -1 + (q[0] - v[0]) / d2, ib = (v[1] - p[1]) / d1 * -1 + (q[1] - v[1]) / d2, il = Math.hypot(ia, ib) || 1;
    const r = Math.min(2.2, hw - 0.5, hd - 0.5), off = (r + 0.3) * Math.SQRT2;
    const a = v[0] + (ia / il) * off, cb = v[1] + (ib / il) * off;
    if (roomFor(a, cb, r * 0.6)) heap(local(a, 0, cb), r, rng.range(0.9, 1.6));
  });
  for (let k = 0; k < 4; k++) {
    const r = rng.range(0.8, 1.5), i = rng.int(n), p = loc[i] as Pt, q = loc[(i + 1) % n] as Pt, len = (sides[i] as Side).len;
    if (len < 2 * r + 1) continue;
    const s = rng.range(r + 0.5, len - r - 0.5), da = (q[0] - p[0]) / len, db = (q[1] - p[1]) / len;
    const a = p[0] + da * s + db * (r + 0.45), cb = p[1] + db * s - da * (r + 0.45);
    if (roomFor(a, cb, r)) heap(local(a, 0, cb), r, rng.range(0.4, 0.9));
  }
  // A little rubble spilled out at the foot of the stretches that fell to the ground floor.
  tops.forEach(({ len, top }, i) => {
    if (len < 3 || rng.next() > 0.7) return;
    for (let s = 1.2; s < len - 1.2; s += 1.5) {
      if (top(s) > H * 0.32) continue;
      heap(new Matrix4().setPosition((runs[i] as Run).pt(s, 0.04, 0.05)), rng.range(0.5, 0.75), rng.range(0.3, 0.45));
      break;
    }
  });
  // A fallen roof beam across the largest open room.
  const big = lotBoxesLocal(l).reduce((p, q) => (q.ha * q.hb > p.ha * p.hb ? q : p));
  const beam = Math.min(big.ha, big.hb) * 1.6;
  b.box(b.mm.darkWood, local(big.a, 0.9, big.b, rng.range(0, 3), 0, 0.35), beam, 0.25, 0.25, [0.4, 0.35, 0.3]);
}
