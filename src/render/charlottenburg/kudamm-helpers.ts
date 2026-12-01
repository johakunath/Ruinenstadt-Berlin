// Ku'damm geometry helpers (Charlottenburg step 4): boxes, arches, windows, posters, rubble, statues and the stone tints.
import { BufferGeometry, CylinderGeometry, type Material, Matrix4, PlaneGeometry, SphereGeometry } from 'three';
import { OPEN_PARTS } from '../../data/map';
import { type Ctx, POSTERS, type RGB, cached } from '../charlottenburg-world';
import { type Frame, archHead, frameOf, frustum, pane, sub } from '../landmarks';
import type { LitMaterial } from '../materials';
import { R, bill, plate } from './kudamm-atlas';

// ---------------------------------------------------------------- geometry helpers

/** A frame relative to matrix `m`. */
export const fr = (m: Matrix4): Frame => (x, y, z, ry, rx, rz) => sub(m, x, y, z, ry, rx, rz);
/** Box with its bottom at local y, frame F (rotations allowed). */
export function bx(c: Ctx, mat: Material, F: Frame, x: number, y: number, z: number, w: number, h: number, d: number, tint?: RGB, ry = 0, rx = 0, rz = 0): void {
  c.b.box(mat, F(x, y + h / 2, z, ry, rx, rz), w, h, d, tint);
}
export function cy(c: Ctx, mat: Material, m: Matrix4, r0: number, r1: number, h: number, seg: number, tint?: RGB): void {
  c.b.geo(mat as LitMaterial, cached(`kd-cy${r0.toFixed(2)},${r1.toFixed(2)},${h.toFixed(2)},${seg}`, () => new CylinderGeometry(r0, r1, h, seg)), m, tint);
}
/** Half disc slab (a marquee canopy): radius r, thickness t, the flat side on local −z through `m`. */
export function halfDisc(r: number, t: number, seg = 14): BufferGeometry {
  return cached(`kd-hd${r},${t},${seg}`, () => new CylinderGeometry(r, r, t, seg, 1, false, -Math.PI / 2, Math.PI));
}
/** A round arch of boxes (an iron rib or a stone archivolt) in the x–y plane of `m`, radius r, from angle a0 to a1 (0 = up). */
export function archRib(c: Ctx, mat: Material, m: Matrix4, r: number, s: number, d: number, tint?: RGB, n = 9, a0 = -Math.PI / 2, a1 = Math.PI / 2): void {
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n, x0 = Math.sin(t0) * r, y0 = Math.cos(t0) * r, x1 = Math.sin(t1) * r, y1 = Math.cos(t1) * r;
    c.b.box(mat, sub(m, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, x1 - x0)), Math.hypot(x1 - x0, y1 - y0) + s * 0.6, s, d, tint);
  }
}
/** Rubble at the foot: stone lumps and a few slabs inside the footprint (local x0..x1 at z, within depth dz). */
export function rubble(c: Ctx, F: Frame, x0: number, x1: number, z: number, dz: number, n: number, tint: RGB, glass = 0): void {
  for (let i = 0; i < n; i++) {
    const s = c.rng.range(0.25, 0.8);
    c.b.box(c.M.stucco, F(c.rng.range(x0, x1), s * 0.22, z + c.rng.range(-dz, dz), c.rng.range(0, 3), c.rng.range(-0.3, 0.3)), s, s * 0.45, s * c.rng.range(0.6, 1.3), [tint[0] * 0.9, tint[1] * 0.9, tint[2] * 0.9]);
  }
  for (let i = 0; i < glass; i++) c.b.box(c.M.glass, F(c.rng.range(x0, x1), 0.03, z + c.rng.range(-dz, dz), c.rng.range(0, 3)), c.rng.range(0.2, 0.6), 0.03, c.rng.range(0.15, 0.45));
}
/** Leaf cards (ivy, or violet wisteria with `tint`) hanging on a face at local z, x0..x1, y0..y1. */
export function creeper(c: Ctx, F: Frame, x0: number, x1: number, y0: number, y1: number, z: number, n: number, tint: RGB = [0.7, 0.95, 0.62], ry = 0): void {
  const leaf = cached('kd-leaf', () => new PlaneGeometry(1, 1).translate(0, -0.5, 0));
  for (let i = 0; i < n; i++) c.b.cards.of(c.M.ivy).add(leaf, F(c.rng.range(x0, x1), c.rng.range(y0, y1), z, ry, 0, c.rng.range(-0.25, 0.25)).multiply(new Matrix4().makeScale(c.rng.range(0.7, 1.4), c.rng.range(0.9, 2.2), 1)), tint);
}
/** A window pane in frame `m`, or a boarded or broken one (`state` 1 board, 2 dark hole). */
export function win(c: Ctx, m: Matrix4, w: number, h: number, lit: number, state = 0, trim?: { mat: Material; color: RGB }): void {
  if (state === 1 && c.b.wearWindow(m, w, h, true)) return;
  if (state === 2) {
    c.b.box(c.M.dark, sub(m, 0, 0, 0.03), w, h, 0.02);
    c.b.box(c.M.glass, sub(m, -w * 0.22, -h * 0.36, 0.05, 0, 0, 0.5), w * 0.5, h * 0.18, 0.02);
    return;
  }
  // Lit rooms from the shared window atlas; unlit ones as dark or lavender glass from the sign atlas (the shared unlit
  // cells include boards, which made the grand fronts look nailed shut), the wear layer still breaks a few.
  if (c.rng.next() < lit) { pane(c.b, m, w, h, c.rng, 1, trim); return; }
  if (!c.b.wearWindow(m, w, h)) plate(c, c.rng.next() < 0.6 ? R.paneDark : R.pane, sub(m, 0, 0, 0.04), w, h);
}
/** An arched window (pane plus round head) with an optional stone rim; `state` as `win`. */
export function arch(c: Ctx, m: Matrix4, w: number, h: number, lit: number, state = 0, rim?: { mat: Material; color: RGB }): void {
  if (rim) { c.b.box(rim.mat, sub(m, 0, -0.05, 0), w + 0.36, h + 0.1, 0.05, rim.color); archHead(c.b, rim.mat, sub(m, 0, h / 2, 0), w + 0.36, false, 0.03, rim.color); }
  win(c, m, w, h, lit, state);
  archHead(c.b, c.M.dark, sub(m, 0, h / 2, 0), w, false, 0.05);
}
/** A row of windows: `n` bays from x0 to x1 at local z (face +z, or turned by `ry`), centre height y; a few boarded or broken. */
export function row(c: Ctx, F: Frame, x0: number, x1: number, z: number, y: number, n: number, w: number, h: number, arched: boolean, lit = 0.3, rim?: { mat: Material; color: RGB }, ry = 0, skip: (i: number) => boolean = () => false): void {
  for (let i = 0; i < n; i++) {
    if (skip(i)) continue;
    const t = x0 + ((i + 0.5) * (x1 - x0)) / n, r = c.rng.next(), st = r < 0.1 ? 1 : r < 0.2 ? 2 : 0;
    const m = F(Math.cos(ry) * t + Math.sin(ry) * z, y, -Math.sin(ry) * t + Math.cos(ry) * z, ry);
    if (arched) arch(c, m, w, h, lit, st, rim);
    else { if (rim) { c.b.box(rim.mat, sub(m, 0, h / 2 + 0.14, 0.06), w + 0.5, 0.22, 0.14, rim.color); c.b.box(rim.mat, sub(m, 0, -h / 2 - 0.08, 0.08), w + 0.36, 0.14, 0.2, rim.color); } win(c, m, w, h, lit, st); }
  }
}
/** Pediment (a triangle facing +z) w wide, h high, d deep, its base centre at `m`. */
export function pediment(c: Ctx, mat: LitMaterial, m: Matrix4, w: number, h: number, d: number, tint?: RGB): void {
  c.b.geo(mat, frustum(w, d, h, 0.02, d), m, tint);
}
/** Velvet rope between two silver posts (local x0 → x1 at z), sagging. */
export function rope(c: Ctx, F: Frame, x0: number, x1: number, z: number): void {
  const M = c.M, SILVER: RGB = [1.0, 1.02, 1.1], BERRY: RGB = [0.62, 0.12, 0.24];
  for (const x of [x0, x1]) { cy(c, M.enamel, F(x, 0.48, z), 0.035, 0.05, 0.96, 6, SILVER); cy(c, M.enamel, F(x, 0.03, z), 0.14, 0.16, 0.06, 8, SILVER); c.b.geo(M.enamel, cached('kd-knob', () => new SphereGeometry(0.06, 6, 4)), F(x, 0.98, z), SILVER); }
  const mx = (x0 + x1) / 2, half = (x1 - x0) / 2, sag = 0.22, ang = Math.atan2(sag, half);
  c.b.box(M.linen, F((x0 + mx) / 2, 0.9 - sag / 2, z, 0, 0, -ang), Math.hypot(half, sag), 0.06, 0.06, BERRY);
  c.b.box(M.linen, F((mx + x1) / 2, 0.9 - sag / 2, z, 0, 0, ang), Math.hypot(half, sag), 0.06, 0.06, BERRY);
}

type Poster = (typeof POSTERS)[number];
/** Period posters pasted on a wall (frame `m` on the face, +z out): [poster, x, y (centre), height, tilt]; later ones lie on top. */
export function bills(c: Ctx, m: Matrix4, list: ReadonlyArray<readonly [Poster, number, number, number, number?]>): void {
  list.forEach(([p, x, y, h, rz = 0], i) => plate(c, bill(p), sub(m, x, y, 0.012 + i * 0.004, 0, 0, rz), h * 0.5, h));
}
/** Torn scraps of older posters: [poster, x, y, w, h, part of the poster]; the tilt comes from the position (not `c.rng`). */
export function scraps(c: Ctx, m: Matrix4, list: ReadonlyArray<readonly [Poster, number, number, number, number, readonly [number, number, number, number]]>): void {
  for (const [p, x, y, w, h, part] of list) plate(c, bill(p, part), sub(m, x, y, 0.008, 0, 0, Math.sin(x * 12.9 + y * 7.1) * 0.08), w, h);
}
/** Rust running down white iron (a thin strip on a column face), x, top y, length. */
export function rustRun(c: Ctx, m: Matrix4, x: number, y: number, len: number): void {
  c.b.box(c.M.rust, sub(m, x, y - len / 2, 0.005), 0.05, len, 0.01, [0.9, 0.62, 0.42]);
}
export const TIMBER_POST: RGB = [0.62, 0.5, 0.4];

/** Stone tints on the warm stucco texture: pale sandstone, its shadowed courses, a light trim; the opera's grey limestone. */
export const SAND: RGB = [1.4, 1.8, 2.2], SAND_D: RGB = [1.1, 1.4, 1.75], SAND_L: RGB = [1.6, 2.05, 2.5], LIME: RGB = [1.3, 1.95, 3.9], LIME_D: RGB = [1.0, 1.5, 3.0];
export const OPEN_PARTS_CHTOR = OPEN_PARTS.chtor ?? [];
export const SILVER: RGB = [0.95, 0.98, 1.08], WHITE_IRON: RGB = [0.92, 0.92, 0.98], BERRY: RGB = [0.62, 0.14, 0.26], VIOLET: RGB = [0.62, 0.5, 0.95], WISTERIA: RGB = [0.82, 0.6, 1.1];

/** A statue (figure) in sandstone or bronze on the given spot (local frame of `c.l`). */
export function figure(c: Ctx, x: number, y: number, z: number, h: number, tint: RGB, mat: LitMaterial = c.M.stucco): void {
  const F = frameOf(c.l);
  cy(c, mat, F(x, y + h * 0.27, z), h * 0.1, h * 0.17, h * 0.54, 7, tint);
  cy(c, mat, F(x, y + h * 0.68, z), h * 0.11, h * 0.09, h * 0.28, 7, tint);
  c.b.geo(mat, cached('kd-head', () => new SphereGeometry(1, 7, 5)), F(x, y + h * 0.9, z).multiply(new Matrix4().makeScale(h * 0.075, h * 0.09, h * 0.075)), tint);
  bx(c, mat, F, x + h * 0.12, y + h * 0.5, z + 0.05, h * 0.07, h * 0.3, h * 0.07, tint, 0, 0, 0.3);
  bx(c, mat, F, x - h * 0.12, y + h * 0.5, z + 0.05, h * 0.07, h * 0.3, h * 0.07, tint, 0, 0, -0.3);
}
