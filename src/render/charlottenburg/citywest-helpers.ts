// City West geometry helpers (Charlottenburg step 4): the build context, boxes, signs, arches, rubble, lanterns, posters.
import { type BufferGeometry, CircleGeometry, CylinderGeometry, type Material, Matrix4, SphereGeometry, Vector3 } from 'three';
import { type Frame, archHead, cached, pane, sub } from '../landmarks';
import type { LitMaterial } from '../materials';
import { type Ctx, POSTERS, type RGB } from '../charlottenburg-world';
import { T, posterUV } from './citywest-atlas';

// ---------------------------------------------------------------- helpers

export interface K extends Ctx {
  F: Frame;
  /** Sign atlas. */
  S: LitMaterial;
}

/** Box with its bottom at local height y. */
export function bx(k: K, mat: Material, x: number, y: number, z: number, w: number, h: number, d: number, t?: RGB, ry = 0): void {
  k.b.box(mat, k.F(x, y + h / 2, z, ry), w, h, d, t);
}

/** A quad centred on `m`, facing its +z. */
export function quad(k: K, mat: Material, m: Matrix4, w: number, h: number, uv: readonly [number, number, number, number], t?: RGB): void {
  const p = (x: number, yy: number): Vector3 => new Vector3(x, yy, 0).applyMatrix4(m);
  k.b.solid.of(mat).quad([p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2)], uv, t ? [t] : undefined);
}

/** Lettering from the atlas on `m` (+z out), kept out of the hero contour mask. `back`: also on the far side. */
export function sign(k: K, m: Matrix4, w: number, h: number, uv: readonly [number, number, number, number], back = false): void {
  k.b.solid.excludeOccluder(() => {
    quad(k, k.S, sub(m, 0, 0, 0.012), w, h, uv);
    if (back) quad(k, k.S, sub(m, 0, 0, -0.012, Math.PI), w, h, uv);
  });
}

export const cy = (rt: number, rb: number, h: number, seg: number, open = false, a0 = 0, a = Math.PI * 2): BufferGeometry =>
  cached(`cw-cy${rt.toFixed(3)},${rb.toFixed(3)},${h.toFixed(3)},${seg},${open},${a0.toFixed(2)},${a.toFixed(2)}`, () => new CylinderGeometry(rt, rb, h, seg, 1, open, a0, a));
export const ball = (seg = 8, rings = 6): BufferGeometry => cached(`cw-ball${seg},${rings}`, () => new SphereGeometry(1, seg, rings));
export const half = (seg = 12): BufferGeometry => cached(`cw-dome${seg}`, () => new SphereGeometry(1, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2));

/** An ellipsoid (unit sphere scaled) centred on `m`. */
export function blob(k: K, mat: LitMaterial, m: Matrix4, sx: number, sy: number, sz: number, t?: RGB, seg = 8): void {
  k.b.geo(mat, ball(seg, Math.max(4, seg - 2)), m.clone().multiply(new Matrix4().makeScale(sx, sy, sz)), t);
}

/** Vertical cylinder standing on local y. */
export function post(k: K, mat: LitMaterial, x: number, y: number, z: number, r: number, h: number, t?: RGB, seg = 8, top = r): void {
  k.b.geo(mat, cy(top, r, h, seg), k.F(x, y + h / 2, z), t);
}

/** A beam between two local points, section sx × sz. */
export function beam(k: K, mat: Material, a: Vector3, c: Vector3, sx: number, sz: number, t?: RGB): void {
  const d = c.clone().sub(a), len = d.length();
  const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(Math.hypot(d.x, d.z), d.y);
  const m = k.F((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, yaw, pitch);
  k.b.box(mat, m, sx, len, sz, t);
}

/** Round-arched opening on `m` (wall face, z out, bottom centre): dark recess with a round head, stone rim. */
export function opening(k: K, m: Matrix4, w: number, h: number, rim?: { mat: LitMaterial; t: RGB }, horseshoe = false): void {
  const b = k.b, sh = h - w / 2;
  if (rim) {
    b.box(rim.mat, sub(m, 0, sh / 2, 0.02), w + 0.4, sh, 0.06, rim.t);
    b.geo(rim.mat, cached(`cw-rim${w.toFixed(2)},${horseshoe}`, () => new CircleGeometry(w / 2 + 0.2, 12, horseshoe ? -0.35 : 0, horseshoe ? Math.PI + 0.7 : Math.PI)), sub(m, 0, sh, 0.05), rim.t);
  }
  b.box(b.mm.dark, sub(m, 0, sh / 2, 0.06), w, sh, 0.04);
  b.geo(b.mm.dark, cached(`cw-head${w.toFixed(2)},${horseshoe}`, () => new CircleGeometry(w / 2, 12, horseshoe ? -0.35 : 0, horseshoe ? Math.PI + 0.7 : Math.PI)), sub(m, 0, sh, 0.085));
}

/** A tall round-arched window: pane from the window atlas and a dark head, optionally framed. */
export function archWin(k: K, m: Matrix4, w: number, h: number, lit: number, rim?: { mat: LitMaterial; t: RGB }): void {
  const sh = h - w / 2;
  if (rim) {
    k.b.box(rim.mat, sub(m, 0, sh / 2, 0.02), w + 0.3, sh, 0.06, rim.t);
    k.b.geo(rim.mat, cached(`cw-rim${(w - 0.1).toFixed(2)},false`, () => new CircleGeometry(w / 2 + 0.1, 12, 0, Math.PI)), sub(m, 0, sh, 0.05), rim.t);
  }
  pane(k.b, sub(m, 0, sh / 2, 0.05), w, sh, k.rng, lit);
  archHead(k.b, k.b.mm.dark, sub(m, 0, sh, 0.06), w, false, 0.05);
}

/** Rubble and fallen stone at the foot of a wall: `n` pieces in the local box. */
export function rubble(k: K, x0: number, x1: number, z0: number, z1: number, n: number, t: RGB = T.rubble, y = 0): void {
  const M = k.M, cl = (v: number, h: number): number => Math.max(-h + 0.5, Math.min(h - 0.5, v));
  for (let i = 0; i < n; i++) {
    // Pieces stay half a meter inside the footprint (the collider covers everything that stands).
    const s = k.rng.range(0.25, 0.7), brick = k.rng.next() < 0.3, x = cl(k.rng.range(x0, x1), k.l.hx), z = cl(k.rng.range(z0, z1), k.l.hz);
    k.b.box(brick ? M.brick : M.stucco, k.F(x, y + s * 0.2, z, k.rng.range(0, 3), k.rng.range(-0.2, 0.2)), s, s * 0.45, s * k.rng.range(0.7, 1.3), brick ? T.brickDark : t);
  }
}

/** A gas lantern on a cast-iron post (no light: the glass glows, one in four is broken). */
export function lantern(k: K, x: number, z: number, h = 3.4, y = 0): void {
  const M = k.M;
  post(k, M.iron, x, y, z, 0.09, h, T.ironDark, 6, 0.06);
  post(k, M.iron, x, y, z, 0.16, 0.5, T.ironDark, 6, 0.12);
  const broken = k.rng.next() < 0.25;
  k.b.geo(broken ? M.glass : M.lampGlass, cy(0.17, 0.11, 0.5, 6), k.F(x, y + h + 0.25, z));
  k.b.geo(M.iron, cy(0.02, 0.22, 0.22, 6), k.F(x, y + h + 0.61, z), T.ironDark);
}

/** A seated figure stack (mannequins, statues): legs, torso, head on local frame `m`. */
export function mannequin(k: K, m: Matrix4, t: RGB, fallen = false): void {
  const b = k.b, M = k.M, f = fallen ? sub(m, 0, 0.18, 0, 0, Math.PI / 2) : m;
  b.geo(M.enamel, cy(0.05, 0.05, 0.9, 5), sub(f, 0, 0.45, 0), T.ironDark);
  b.geo(M.enamel, cy(0.16, 0.22, 0.75, 8), sub(f, 0, 1.25, 0), t);
  b.geo(M.enamel, cy(0.24, 0.2, 0.25, 8), sub(f, 0, 1.0, 0), t);
  blob(k, M.enamel, sub(f, 0, 1.78, 0), 0.11, 0.14, 0.12, T.pearl, 6);
}

// ---------------------------------------------------------------- posters and hand wear (2026-11-19)

type Poster = (typeof POSTERS)[number];
/** Period posters pasted on a wall (frame `m` on the face, +z out): [poster, x, y (centre), height, tilt]; later ones lie on top. */
export function bills(k: K, m: Matrix4, list: ReadonlyArray<readonly [Poster, number, number, number, number?]>): void {
  list.forEach(([p, x, y, h, rz = 0], i) => sign(k, sub(m, x, y, i * 0.004, 0, 0, rz), h * 0.5, h, posterUV(p)));
}
/** Torn scraps of older posters (and their ghosts come from the surface pass): [poster, x, y, w, h, part of the poster]. */
export function scraps(k: K, m: Matrix4, list: ReadonlyArray<readonly [Poster, number, number, number, number, readonly [number, number, number, number]]>): void {
  // The tilt comes from the position, not from `k.rng`, so the builder's own random layout stays as it was.
  for (const [p, x, y, w, h, part] of list) sign(k, sub(m, x, y, -0.004, 0, 0, Math.sin(x * 12.9 + y * 7.1) * 0.08), w, h, posterUV(p, part));
}
