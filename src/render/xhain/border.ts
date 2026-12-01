// Xhain (M15) border works: the Wall, the Stadtbahn track field, the Warschauer Brücke deck and the death strip.
import { type BufferGeometry, CylinderGeometry, Matrix4, PlaneGeometry, SphereGeometry, Vector3 } from 'three';
import { type Pt, type RailYard, type Terrace, type Wall, inPoly, lineDist, onBridge } from '../../data/map';
import { Rng } from '../../sim/math';
import { buildProp } from '../world';
import { type ChunkBuilder, lp } from '../map-world';
import { type Ctx, type RGB, cached, frame, hash, k3, sub, tag } from './helpers';

// ---------------------------------------------------------------- the Wall

const WALL_GREY: RGB = [1.34, 1.32, 1.26];
const pipeGeo = (len: number): BufferGeometry => cached(`pipe-${len.toFixed(2)}`, () => new CylinderGeometry(0.2, 0.2, len, 8, 1, true).rotateX(Math.PI / 2));

/**
 * Berlin Wall, UL 12.41: 1.2 m elements, 3.4 m slab with the pipe on top (3.6 m), L-foot on the East
 * side; the West (Kreuzberg, south-facing) face sits on the collider edge. Joints show as 3 cm gaps.
 * Not an occluder: only buildings and large vehicles trigger the hero contour (CLAUDE.md).
 * The East Side Gallery run gets murals on both faces: the street side as on the real wall, and the
 * river side because the fixed camera looks north and never sees the street side (2D did the same).
 */
export function buildWall(c: Ctx, w: Wall): void {
  const esg = /east side gallery|mühlenstraße/i.test(w.name);
  const rng = new Rng(hash(w.name));
  let west = 0;
  for (let i = 1; i < w.pts.length; i++) west -= w.pts[i]![0] - w.pts[i - 1]![0];
  const s = west >= 0 ? 1 : -1;
  let run = 0, runLen = 0, panel = -1;
  for (let i = 1; i < w.pts.length; i++) {
    const [ax, az] = w.pts[i - 1]!, [bx, bz] = w.pts[i]!, len = Math.hypot(bx - ax, bz - az);
    if (len < 0.3) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len, rot = Math.atan2(ux, uz);
    const n = Math.max(1, Math.round(len / 1.2)), ew = len / n;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) * ew, cx = ax + ux * t, cz = az + uz * t;
      const b = c.chunkOf(cx, cz), M = c.mm;
      const base = new Matrix4().makeRotationY(rot).setPosition(cx, c.ground(cx, cz), cz);
      const roll = rng.next(), g = rng.range(0.9, 1.05);
      const tint: RGB = roll < 0.1 ? k3([1.05, 1.03, 0.94], g) : roll < 0.15 ? k3([1.0, 1.08, 0.9], g) : k3(WALL_GREY, g);
      b.box(M.concrete, sub(base, s * 0.18, 1.5, 0), 0.24, 3.8, ew - 0.03, tint);
      b.box(M.concrete, sub(base, -s * 0.12, 0.1, 0), 0.36, 0.5, ew - 0.03, k3(tint, 0.82));
      b.geo(M.concrete, pipeGeo(ew - 0.02), sub(base, s * 0.18, 3.4, 0), k3(tint, 1.04));
      if (esg) {
        // Long murals (Johannes 2026-11-24): eight wide paintings (`murals.webp`, 2 × 4 cells of 4:1), each across
        // 10 to 11 elements (12 to 13 m), one after the other in order so neighbours never repeat.
        if (run >= runLen) {
          run = 0;
          runLen = 10 + rng.int(2);
          panel = panel < 0 ? rng.int(8) : (panel + 1) % 8;
        }
        const col = (panel % 2) / 2, f0 = run / runLen, f1 = (run + 1) / runLen;
        const v0 = 0.75 - Math.floor(panel / 2) / 4;
        run++;
        const fade: RGB = k3([1, 1, 1], rng.range(0.85, 1.05));
        // River side (West face) and street side (East face above the foot).
        for (const [x, out, y0] of [[s * 0.312, s, 0.12], [s * 0.048, -s, 0.4]] as Array<[number, number, number]>) {
          const za = out > 0 ? ew / 2 - 0.015 : -ew / 2 + 0.015, zb = -za;
          const p = [new Vector3(x, y0, za), new Vector3(x, y0, zb), new Vector3(x, 3.3, zb), new Vector3(x, 3.3, za)].map((v) => v.applyMatrix4(base));
          // The face whose quad starts at the far end runs the mural backwards along the wall, so each element's
          // slice still joins its neighbours (otherwise every slice is mirrored and the painting breaks up).
          const [ua, ub] = za > 0 ? [col + (1 - f1) * 0.5, col + (1 - f0) * 0.5] : [col + f0 * 0.5, col + f1 * 0.5];
          b.solid.of(c.X.murals).quad(p as [Vector3, Vector3, Vector3, Vector3], [ua, v0 + 0.25 * (y0 / 3.3) * 0.15, ub, v0 + 0.25], [fade]);
        }
        if (rng.next() < 0.12) tag(b, sub(base, s * 0.325, rng.range(0.5, 1.4), 0, s > 0 ? Math.PI / 2 : -Math.PI / 2), rng.range(0.6, 1.1), rng);
      } else if (rng.next() < 0.3) {
        // Kreuzberg face: sprayed tags at arm height.
        tag(b, sub(base, s * 0.312, rng.range(0.6, 2.4), rng.range(-0.2, 0.2), s > 0 ? Math.PI / 2 : -Math.PI / 2), rng.range(0.9, 2.2), rng);
      }
    }
  }
}

// ---------------------------------------------------------------- track field, Warschauer Brücke, death strip

/** Left and right edges of a polyline ribbon with mitred corners (`half` each side, + = (-uz, ux)). */
function ribbon(pts: readonly Pt[], half: number, off = 0): Array<{ l: Pt; r: Pt; c: Pt }> {
  const out: Array<{ l: Pt; r: Pt; c: Pt }> = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, p = pts[i]!;
    const seg = (q0: Pt, q1: Pt): Pt => { const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]); return [-(q1[1] - q0[1]) / l, (q1[0] - q0[0]) / l]; };
    const n0 = seg(i > 0 ? a : p, i > 0 ? p : b), n1 = seg(i < pts.length - 1 ? p : a, i < pts.length - 1 ? b : p);
    let mx = n0[0] + n1[0], mz = n0[1] + n1[1];
    const ml = Math.hypot(mx, mz);
    mx /= ml; mz /= ml;
    const k = 1 / Math.max(0.5, mx * n0[0] + mz * n0[1]);
    const c: Pt = [p[0] + mx * off * k, p[1] + mz * off * k];
    out.push({ c, l: [c[0] - mx * half * k, c[1] - mz * half * k], r: [c[0] + mx * half * k, c[1] + mz * half * k] });
  }
  return out;
}

/**
 * The Stadtbahn track field at ground level: one textured bed (one tile per track), real rails, catenary
 * portals every 40 m with contact wires, freight wagons on the outer sidings. The fences are data props.
 */
export function buildRailYard(c: Ctx, r: RailYard): void {
  const M = c.mm, X = c.X, rng = new Rng(hash(r.name)), half = r.width / 2, sp = r.width / r.tracks;
  const edges = ribbon(r.pts, half);
  const skip = (x: number, z: number, pad: number): boolean =>
    c.m.landmarks.some((l) => l.kind === 'ostbahnhof' && Math.hypot(x - l.x, z - l.z) < l.hx + pad) || c.m.terraces.some((t) => t.bridge && lineDist([...t.poly, t.poly[0]!], x, z) < pad && inPoly(t.poly, x, z));
  let dist = 0, nextPortal = 12;
  for (let i = 1; i < r.pts.length; i++) {
    const A = edges[i - 1]!, B = edges[i]!, [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!;
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, rot = Math.atan2(ux, uz);
    const n = Math.max(1, Math.ceil(len / 24));
    for (let k = 0; k < n; k++) {
      const f0 = k / n, f1 = (k + 1) / n, lerp = (p: Pt, q: Pt, f: number): Vector3 => new Vector3(p[0] + (q[0] - p[0]) * f, 0.07, p[1] + (q[1] - p[1]) * f);
      const p0 = lerp(A.l, B.l, f0), p1 = lerp(A.r, B.r, f0), p2 = lerp(A.r, B.r, f1), p3 = lerp(A.l, B.l, f1);
      const mx = (ax + bx) / 2 + (bx - ax) * ((f0 + f1) / 2 - 0.5), mz = (az + bz) / 2 + (bz - az) * ((f0 + f1) / 2 - 0.5);
      const b = c.chunkOf(mx, mz), y = c.low(mx, mz);
      for (const p of [p0, p1, p2, p3]) p.y += y;
      const v0 = (dist + len * f0) / 3.5, v1 = (dist + len * f1) / 3.5;
      b.solid.of(X.trackBed).quad([p0, p1, p2, p3], [0, v0, r.tracks, v1]);
      const pl = (len * (f1 - f0)) + 0.05, base = new Matrix4().makeRotationY(rot).setPosition(mx, y, mz);
      for (let t = 0; t < r.tracks; t++) {
        const tx = -half + sp * (t + 0.5);
        for (const rr of [-0.72, 0.72]) b.box(M.railSteel, sub(base, tx + rr, 0.13, 0), 0.07, 0.12, pl, [0.62, 0.5, 0.42]);
        b.box(M.iron, sub(base, tx, 5.6, 0), 0.03, 0.03, pl, [0.5, 0.5, 0.5]);
      }
    }
    // Catenary portals: masts beside the field, a lattice girder across, droppers to the wires.
    for (; nextPortal < dist + len; nextPortal += 40) {
      const t = nextPortal - dist, x = ax + ux * t, z = az + uz * t;
      if (skip(x, z, 6)) continue;
      const b = c.chunkOf(x, z), base = new Matrix4().makeRotationY(rot).setPosition(x, c.low(x, z), z);
      for (const s of [-1, 1]) b.box(M.iron, sub(base, s * (half + 0.5), 3.9, 0), 0.3, 7.8, 0.3, [0.7, 0.72, 0.7]);
      for (const yy of [7.2, 7.8]) b.box(M.iron, sub(base, 0, yy, 0), r.width + 1.4, 0.14, 0.14, [0.7, 0.72, 0.7]);
      for (let q = -half; q < half; q += 1.4) b.box(M.iron, sub(base, q + 0.35, 7.5, 0, 0, 0, (q / 1.4) % 2 ? 0.7 : -0.7), 0.06, 0.8, 0.06, [0.6, 0.62, 0.6]);
      for (let tt = 0; tt < r.tracks; tt++) b.box(M.iron, sub(base, -half + sp * (tt + 0.5), 6.4, 0), 0.03, 1.6, 0.03, [0.5, 0.5, 0.5]);
    }
    // Freight wagons standing on the outer sidings, a few tipped over.
    for (let t = 10; t < len - 8; t += rng.range(14, 30)) {
      if (rng.next() < 0.45) continue;
      const side = rng.next() < 0.5 ? 0 : r.tracks - 1, tx = -half + sp * (side + 0.5);
      const x = ax + ux * t, z = az + uz * t;
      if (skip(x, z, 18)) continue;
      const b = c.chunkOf(x, z), base = new Matrix4().makeRotationY(rot).setPosition(x - uz * tx, c.low(x, z), z + ux * tx);
      b.solid.captureOccluder(() => freightWagon(c, b, base, rng));
    }
    dist += len;
  }
}

function freightWagon(c: Ctx, b: ChunkBuilder, base: Matrix4, rng: Rng): void {
  const M = c.mm, kind = rng.int(3), tipped = rng.next() < 0.2;
  const m = tipped ? sub(base, 1.6, 0, 0, 0, 0, Math.PI / 2 - 0.1) : base;
  b.box(M.rubber, sub(m, 0, 0.75, 0), 2.4, 0.4, 12.5, [0.6, 0.6, 0.6]);
  for (const z of [-4.5, 4.5]) for (const x of [-0.72, 0.72]) b.geo(M.rust, cached('fw-wheel', () => new CylinderGeometry(0.45, 0.45, 0.12, 10).rotateZ(Math.PI / 2)), sub(m, x, 0.45, z), [0.5, 0.45, 0.4]);
  if (kind === 0) {
    // Boxcar, DR brown-red, a door ajar.
    b.box(M.carPaint, sub(m, 0, 2.5, 0), 2.8, 3.0, 12.6, [0.5, 0.22, 0.15]);
    b.box(M.carPaint, sub(m, 0, 4.05, 0), 2.6, 0.2, 12.4, [0.4, 0.38, 0.36]);
    b.box(M.dark, sub(m, 1.41, 2.3, rng.range(-2, 2)), 0.04, 2.2, 1.4);
  } else if (kind === 1) {
    // Tank wagon.
    b.geo(M.carPaint, cached('fw-tank', () => new CylinderGeometry(1.4, 1.4, 11, 14).rotateX(Math.PI / 2)), sub(m, 0, 2.5, 0), [0.18, 0.18, 0.18]);
    b.box(M.carPaint, sub(m, 0, 4.0, 0), 0.9, 0.4, 0.9, [0.2, 0.2, 0.2]);
  } else {
    // Flat wagon with a rusted container.
    b.box(M.carPaint, sub(m, 0, 1.2, 0), 2.8, 0.3, 12.6, [0.35, 0.3, 0.28]);
    b.box(M.corrugated, sub(m, 0, 2.6, 0), 2.4, 2.5, 6, [0.85, 0.5, 0.35]);
  }
}

/**
 * Bridge terrace (Warschauer Brücke): a concrete deck on pier rows with parapets on the collider edge,
 * old tram rails on the asphalt, an abutment at the far end, and an open steel stair down to the street.
 */
export function buildDeckBridge(c: Ctx, t: Terrace): void {
  const M = c.mm, h = t.h, [p0, p1, p2, p3] = t.poly as [Pt, Pt, Pt, Pt];
  const N: Pt = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2], S: Pt = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const L = Math.hypot(S[0] - N[0], S[1] - N[1]), W = Math.hypot(p0[0] - p3[0], p0[1] - p3[1]);
  const ux = (S[0] - N[0]) / L, uz = (S[1] - N[1]) / L, rot = Math.atan2(ux, uz);
  const st = t.stairs[0];
  const pieces = Math.max(1, Math.ceil(L / 16));
  for (let k = 0; k < pieces; k++) {
    const zc = -L / 2 + (k + 0.5) * (L / pieces), x = (N[0] + S[0]) / 2 + ux * zc, z = (N[1] + S[1]) / 2 + uz * zc;
    const b = c.chunkOf(x, z), base = new Matrix4().makeRotationY(rot).setPosition(x, 0, z), pl = L / pieces + 0.02;
    b.solid.captureOccluder(() => {
      b.box(M.asphalt, sub(base, 0, h - 0.12, 0), W - 0.6, 0.24, pl, [0.8, 0.8, 0.8]);
      b.box(M.concrete, sub(base, 0, h - 0.8, 0), W, 1.2, pl, [1.0, 0.98, 0.94]);
      for (const s of [-1, 1]) b.box(M.concrete, sub(base, s * (W / 2 - 0.7), h - 1.9, 0), 1.0, 1.0, pl, [0.85, 0.84, 0.8]);
    });
    for (const s of [-1, 1]) {
      // Parapet on the edge (the terrace collider), open at the south end where the stair starts.
      const open = k === pieces - 1 && st;
      if (!open) b.box(M.concrete, sub(base, s * (W / 2 - 0.2), h + 0.5, 0), 0.4, 1.0, pl, [1.05, 1.03, 0.98]);
      else {
        b.box(M.concrete, sub(base, s * (W / 2 - 0.2), h + 0.5, -2), 0.4, 1.0, pl - 4, [1.05, 1.03, 0.98]);
      }
      b.box(M.iron, sub(base, s * (W / 2 - 0.2), h + 1.15, 0), 0.06, 0.06, pl, [0.7, 0.7, 0.7]);
      for (const r of [-0.72, 0.72]) b.box(M.railSteel, sub(base, s * 2.2 + r, h + 0.01, 0), 0.08, 0.04, pl, [0.55, 0.5, 0.45]);
    }
    if (k === pieces - 1 && st) {
      // South end: parapet stubs beside the stair opening.
      for (const s of [-1, 1]) b.box(M.concrete, sub(base, s * (st.width / 2 + (W / 2 - st.width / 2) / 2), h + 0.5, pl / 2 - 0.2), W / 2 - st.width / 2, 1.0, 0.4, [1.05, 1.03, 0.98]);
    }
  }
  // Pier rows (three columns and a cap) and the abutment at the north end.
  const mid = new Matrix4().makeRotationY(rot).setPosition((N[0] + S[0]) / 2, 0, (N[1] + S[1]) / 2);
  const b0 = c.chunkOf((N[0] + S[0]) / 2, (N[1] + S[1]) / 2);
  b0.solid.captureOccluder(() => {
    for (let z = -L / 2 + 9; z < L / 2 - 4; z += 13) {
      b0.box(M.concrete, sub(mid, 0, h - 2.6, z), W - 0.4, 0.6, 1.4, [0.9, 0.88, 0.84]);
      for (const x of [-W / 2 + 1.2, 0, W / 2 - 1.2]) b0.box(M.concrete, sub(mid, x, (h - 2.9) / 2, z), 0.9, h - 2.9, 0.9, [0.85, 0.83, 0.8]);
    }
    // Playtest 2026-11-18: the north end was a clean wall. Now a broken-off span: a last, shattered pier
    // under the deck end, torn slabs hanging over the gap, rebar, a fallen deck slab and rubble below.
    b0.box(M.concrete, sub(mid, 0, h - 2.6, -L / 2 + 1.2), W - 0.4, 0.6, 1.4, [0.82, 0.8, 0.76]);
    for (const x of [-W / 2 + 1.2, W / 2 - 1.2]) b0.box(M.concrete, sub(mid, x, (h - 2.9) / 2, -L / 2 + 1.2), 0.9, h - 2.9, 0.9, [0.8, 0.78, 0.74]);
    b0.box(M.concrete, sub(mid, 0, (h - 4.5) / 2, -L / 2 + 1.2, 0.3), 0.9, h - 4.5, 0.9, [0.78, 0.76, 0.72]);
  });
  const rng = new Rng(1945);
  // Torn deck slabs over the gap, ragged, sagging outward (render only: the terrace edge still stops the hero).
  const n = Math.max(4, Math.round(W / 2.2));
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n), len = rng.range(0.6, 2.6), sag = rng.range(0.1, 0.55);
    b0.box(M.concrete, sub(mid, x, h - 0.5 - Math.sin(sag) * len / 2, -L / 2 - Math.cos(sag) * len / 2 + 0.1, rng.range(-0.08, 0.08), -sag, rng.range(-0.1, 0.1)), W / n + 0.05, 0.5, len, [0.62, 0.6, 0.56]);
    for (let r = 0; r < 2; r++) b0.box(M.iron, sub(mid, x + rng.range(-0.6, 0.6), h - 0.5 - rng.range(0, 0.3), -L / 2 - len - rng.range(0.1, 0.6), rng.range(-0.4, 0.4), rng.range(0.2, 0.9)), 0.03, 0.03, rng.range(0.6, 1.4), [0.45, 0.32, 0.25]);
  }
  // Debris heaped on the deck end, low enough to see over, so the break reads from the game camera.
  for (let i = 0; i < 16; i++) {
    const s = rng.range(0.35, 1.0);
    b0.box(M.concrete, sub(mid, rng.range(-W / 2 + 0.6, W / 2 - 0.6), h + s * 0.25, -L / 2 + rng.range(0.1, 1.1), rng.range(0, 3), rng.range(-0.6, 0.6), rng.range(-0.6, 0.6)), s, s * 0.55, s * rng.range(0.7, 1.4), [0.7, 0.68, 0.64]);
  }
  for (const s of [-1, 1]) b0.box(M.railSteel, sub(mid, s * 2.2 + rng.range(-0.5, 0.5), h + 0.3, -L / 2 - 0.3, rng.range(-0.5, 0.5), -0.5), 0.1, 0.06, 2.4, [0.55, 0.5, 0.45]);
  // A fallen span piece leaning from the track bed against the last pier, chunks and rubble around it.
  b0.box(M.concrete, sub(mid, rng.range(-1.5, 1.5), h * 0.35, -L / 2 - 2.4, 0.15, -0.75), W * 0.55, 0.6, 7, [0.8, 0.78, 0.74]);
  for (let i = 0; i < 18; i++) {
    const s = rng.range(0.4, 1.4);
    b0.box(M.concrete, sub(mid, rng.range(-W / 2 - 1, W / 2 + 1), s * 0.3, -L / 2 - rng.range(-1, 6), rng.range(0, 3), rng.range(-0.5, 0.5), rng.range(-0.5, 0.5)), s, s * 0.6, s * rng.range(0.8, 1.6), [0.75, 0.73, 0.7]);
  }
  // Lamp posts on the parapet, dark.
  for (const z of [-L / 4, L / 4]) for (const s of [-1, 1]) {
    b0.box(M.iron, sub(mid, s * (W / 2 - 0.2), h + 2.8, z), 0.12, 4.6, 0.12, [0.7, 0.7, 0.7]);
    b0.geo(M.lampGlass, cached('u1-lamp', () => new SphereGeometry(0.18, 8, 6)), sub(mid, s * (W / 2 - 0.9), h + 5, z), [0.25, 0.22, 0.2]);
    b0.box(M.iron, sub(mid, s * (W / 2 - 0.55), h + 5.1, z), 0.8, 0.07, 0.07, [0.7, 0.7, 0.7]);
  }
  // Open steel stair down to the street: treads on two stringers, handrails, a centre post.
  for (const s of t.stairs) {
    const b = c.chunkOf(s.x, s.z), base = new Matrix4().makeRotationY(s.rot).setPosition(s.x, 0, s.z);
    const steps = Math.max(3, Math.round(h / 0.3)), a = Math.atan2(h, s.len), hyp = Math.hypot(h, s.len);
    for (let k = 0; k < steps; k++) {
      const f = (k + 0.5) / steps, top = (h * (k + 1)) / steps;
      b.box(M.concrete, sub(base, 0, top - 0.06, (f - 0.5) * s.len), s.width, 0.12, s.len / steps + 0.04, [0.95, 0.93, 0.9]);
    }
    for (const side of [-1, 1]) {
      b.box(M.iron, sub(base, side * (s.width / 2 + 0.08), h / 2 - 0.15, 0, 0, -a), 0.16, 0.5, hyp, [0.55, 0.55, 0.55]);
      b.box(M.iron, sub(base, side * (s.width / 2 + 0.08), h / 2 + 0.95, 0, 0, -a), 0.05, 0.05, hyp, [0.7, 0.7, 0.7]);
      for (let z = -s.len / 2 + 1; z < s.len / 2; z += 2.5) b.box(M.iron, sub(base, side * (s.width / 2 + 0.08), h * (z / s.len + 0.5) + 0.5, z), 0.04, 1.0, 0.04, [0.7, 0.7, 0.7]);
    }
    b.box(M.iron, sub(base, 0, h / 4, 0), 0.3, h / 2, 0.3, [0.6, 0.6, 0.6]);
  }
}

/**
 * The north-bank death strip between the East Side Gallery and the Spree (seen, not walked): raked sand,
 * the slab patrol path (Kolonnenweg), strip lamps over it (lamp heads, halo and ground glow cards, no
 * lights) and tank traps.
 */
export function buildGrenzstreifen(c: Ctx): void {
  const M = c.mm, X = c.X, river = c.m.rivers[0];
  if (!river) return;
  const k = river.width / 28, rng = new Rng(1961), last = Math.min(6, river.pts.length - 1);
  const off = (i: number, o: number): Pt => {
    const p = river.pts[i]!, a = river.pts[Math.max(0, i - 1)]!, b = river.pts[Math.min(river.pts.length - 1, i + 1)]!;
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    return [p[0] - (dz / l) * o * k, p[1] + (dx / l) * o * k];
  };
  let lampAcc = 6, trapAcc = 14;
  for (let i = 0; i < last; i++) {
    const in0 = off(i, 15), in1 = off(i + 1, 15), out0 = off(i, 21), out1 = off(i + 1, 21);
    const len = Math.hypot(out1[0] - out0[0], out1[1] - out0[1]), n = Math.max(1, Math.ceil(len / 4));
    const P = (p: Pt, q: Pt, f: number): Pt => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    for (let s = 0; s < n; s++) {
      const f0 = s / n, f1 = (s + 1) / n;
      const a = P(in0, in1, f0), bq = P(out0, out1, f0), cq = P(out0, out1, f1), d = P(in0, in1, f1);
      if ([a, bq, cq, d].some(([x, z]) => onBridge(c.m, x, z, 1))) continue;
      const mx = (a[0] + cq[0]) / 2, mz = (a[1] + cq[1]) / 2, b = c.chunkOf(mx, mz), y = c.ground(mx, mz) + 0.05;
      const v = (q: Pt): Vector3 => new Vector3(q[0], y, q[1]);
      // Corners counter-clockwise from above: in0 → out0 → out1 → in1 (the strip runs along the river).
      const quad: [Vector3, Vector3, Vector3, Vector3] = [v(a), v(bq), v(cq), v(d)];
      const nrm = new Vector3().subVectors(quad[1], quad[0]).cross(new Vector3().subVectors(quad[3], quad[0]));
      b.solid.of(X.sand).quad(nrm.y >= 0 ? quad : [quad[0], quad[3], quad[2], quad[1]], [0, (len * f0) / 6, 1, (len * f1) / 6]);
      // Kolonnenweg: two rows of concrete slabs.
      const pm = P(P(in0, out0, 0.62), P(in1, out1, 0.62), (f0 + f1) / 2), rot = Math.atan2(out1[0] - out0[0], out1[1] - out0[1]);
      const pbase = new Matrix4().makeRotationY(rot).setPosition(pm[0], y, pm[1]);
      for (const x of [-0.5, 0.5]) b.box(M.concrete, sub(pbase, x, 0.03, 0), 0.6, 0.08, len / n - 0.12, [1.0, 0.98, 0.94]);
    }
    for (; lampAcc < len; lampAcc += 24) {
      const f = lampAcc / len, q = P(off(i, 20.6), off(i + 1, 20.6), f), g = P(in0, in1, f);
      if (onBridge(c.m, q[0], q[1], 1)) continue;
      const b = c.chunkOf(q[0], q[1]), y = c.ground(q[0], q[1]), yaw = Math.atan2(g[0] - q[0], g[1] - q[1]);
      const base = new Matrix4().makeRotationY(yaw).setPosition(q[0], y, q[1]);
      b.box(M.concrete, sub(base, 0, 2.5, 0), 0.2, 5, 0.2, [1.1, 1.1, 1.05]);
      b.box(M.iron, sub(base, 0, 4.95, 0.7), 0.08, 0.08, 1.5, [0.7, 0.7, 0.7]);
      b.box(M.lampGlass, sub(base, 0, 4.85, 1.35), 0.35, 0.12, 0.5, [1.3, 1.5, 1.8]);
      const head = lp(frame(q[0], q[1], yaw), 0, y + 4.8, 1.35);
      for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [-Math.PI / 2, 0]] as const) b.glows.of(X.cold).add(cached('gs-halo', () => new PlaneGeometry(1.4, 1.4)), new Matrix4().makeRotationY(ry).multiply(new Matrix4().makeRotationX(rx)).setPosition(head.x, head.y, head.z));
      const pool = lp(frame(q[0], q[1], yaw), 0, 0, 3);
      b.glows.of(X.cold).add(cached('gs-pool', () => new PlaneGeometry(7, 7).rotateX(-Math.PI / 2)), new Matrix4().setPosition(pool.x, y + 0.07, pool.z));
    }
    lampAcc -= len;
    for (; trapAcc < len; trapAcc += rng.range(22, 40)) {
      const q = P(P(in0, out0, rng.range(0.15, 0.45)), P(in1, out1, rng.range(0.15, 0.45)), trapAcc / len);
      if (onBridge(c.m, q[0], q[1], 2)) continue;
      const b = c.chunkOf(q[0], q[1]);
      b.on(c.ground(q[0], q[1]), () => buildProp(b, { kind: 'tankTrap', x: q[0], z: q[1], rot: rng.range(0, 3), size: 1 }, rng));
    }
    trapAcc -= len;
  }
}
