// The stranded tram: two cars back to back with a bellows between them, rounded roof, tapered noses, windows that are
// whole, broken or boarded up, folding doors (one stuck open), seats inside, a bent pantograph and ivy on the roof.
// Geometry only, in the map's shared materials; `world.ts` places it on the rails and adds the shadow box. Length runs
// along z, y = 0 is the top of the rail heads.
import { CylinderGeometry, Euler, Matrix4, SphereGeometry, type Material, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { TRAM_AXLES, TRAM_BOGIES, TRAM_WHEEL_OFFSET, TRAM_WHEEL_RADIUS } from '../data/tram';
import type { Rng } from '../sim/math';
import type { RGB } from './batch';
import type { Builder } from './world';

export const TRAM_LENGTH = 15, TRAM_WIDTH = 2.25;
const CREAM: RGB = [0.87, 0.64, 0.43], RED: RGB = [0.42, 0.085, 0.045], FRAME: RGB = [0.16, 0.12, 0.1], INSIDE: RGB = [0.2, 0.16, 0.13], ROOF: RGB = [0.5, 0.42, 0.35];

/** Half the body's width at height y (the profile of the car). */
const PROFILE: ReadonlyArray<readonly [number, number]> = [[0.36, 1.02], [0.55, 1.1], [1.5, 1.125], [2.6, 1.06], [2.82, 1.02], [2.98, 0.9], [3.08, 0.68], [3.14, 0.36], [3.16, 0]];
function half(y: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [y0, x0] = PROFILE[i - 1]!, [y1, x1] = PROFILE[i]!;
    if (y <= y1) return x0 + (x1 - x0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return 0;
}

/** A point of the body's plan: share of the half width (-1 left, 1 right) and the distance from the joint. */
type Plan = readonly [k: number, z: number];
/** The nose from the left flank round to the right one. */
const NOSE: readonly Plan[] = [[-1, 6.45], [-0.9, 7.02], [-0.62, 7.4], [0.62, 7.4], [0.9, 7.02], [1, 6.45]];
const JOINT = 0.42, SILL = 1.5, HEAD = 2.55, FLOOR = 0.82;

const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** One car in its own frame (joint at z = 0, nose toward +z). */
class Car {
  constructor(private readonly b: Builder, readonly base: Matrix4, private readonly rng: Rng) {}

  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 { return this.base.clone().multiply(T(x, y, z, rx, ry, rz)); }

  /** A point on the skin, `inset` metres inside it; the nose leans back above the sills. */
  private skin([k, z]: Plan, y: number, inset: number): Vector3 {
    const lean = Math.max(0, y - SILL) * 0.2 * Math.max(0, Math.min(1, (z - 6.45) / 0.9));
    const nose = Math.max(0, z - 6.45) / 0.95;
    return new Vector3(k * half(y) - Math.sign(k) * inset * (1 - nose * 0.5), y, z - lean - inset * nose).applyMatrix4(this.base);
  }

  /** A strip of skin from plan point `a` to `c` (left to right seen from outside); `inner`: seen from inside. */
  wall(mat: Material, a: Plan, c: Plan, y0: number, y1: number, lo: RGB, hi: RGB = lo, inset = 0, inner = false): void {
    const p: [Vector3, Vector3, Vector3, Vector3] = [this.skin(a, y0, inset), this.skin(c, y0, inset), this.skin(c, y1, inset), this.skin(a, y1, inset)];
    const w = Math.hypot(p[1].x - p[0].x, p[1].z - p[0].z), u = a[1] * 0.37;
    if (inner) this.b.solid.of(mat).quad([p[1], p[0], p[3], p[2]], [0, y0 / 2, w / 2, y1 / 2], [lo, lo, hi, hi]);
    else this.b.solid.of(mat).quad(p, [u, y0 / 2, u + w / 2, y1 / 2], [lo, lo, hi, hi]);
  }

  /** Plan point a share `t` of the way from `a` to `c`. */
  static mix(a: Plan, c: Plan, t: number): Plan { return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; }

  /** Painted panel below the windows: dirty foot, cream line at the belt. */
  skirt(a: Plan, c: Plan): void {
    const p = this.b.mats.carPaint, k = this.rng.range(0.88, 1.08);
    this.wall(p, a, c, 0.36, 0.55, shade(RED, 0.3), shade(RED, 0.5));
    this.wall(p, a, c, 0.55, 1.18, shade(RED, 0.62 * k), shade(RED, k));
    this.wall(p, a, c, 1.18, 1.27, shade(CREAM, 0.9), CREAM);
    this.wall(p, a, c, 1.27, SILL, shade(RED, 1.05 * k), shade(RED, 1.1 * k));
    this.wall(p, a, c, FLOOR, SILL, INSIDE, INSIDE, 0.05, true);
  }

  /** Cream band over the windows and the curved roof up to the ridge. */
  top(a: Plan, c: Plan): void {
    const p = this.b.mats.carPaint, k = this.rng.range(0.92, 1.06);
    this.wall(p, a, c, HEAD, 2.82, shade(CREAM, 0.95 * k), shade(CREAM, 0.85 * k));
    this.wall(p, a, c, 2.82, 2.98, shade(ROOF, 0.8 * k), shade(ROOF, 0.95 * k));
    this.wall(p, a, c, 2.98, 3.08, shade(ROOF, 0.95 * k), shade(ROOF, k));
    this.wall(p, a, c, 3.08, 3.14, shade(ROOF, k), shade(ROOF, 1.05 * k));
    this.wall(p, a, c, 3.14, 3.16, shade(ROOF, 1.05 * k));
    this.wall(p, a, c, HEAD, 2.82, INSIDE, INSIDE, 0.05, true);
  }

  /** A window between two posts: whole, broken with shards in the frame, or boarded up. */
  window(a: Plan, c: Plan, state: 'whole' | 'broken' | 'boarded', post = 0.055): void {
    const m = this.b.mats, w = Math.hypot((c[0] - a[0]) * 1.1, c[1] - a[1]), s = post / w, y0 = SILL + 0.06, y1 = HEAD - 0.06;
    const l = Car.mix(a, c, s), r = Car.mix(a, c, 1 - s);
    this.wall(m.carPaint, a, l, SILL, HEAD, CREAM, shade(CREAM, 0.9));
    this.wall(m.carPaint, r, c, SILL, HEAD, CREAM, shade(CREAM, 0.9));
    this.wall(m.carPaint, l, r, SILL, y0, FRAME);
    this.wall(m.carPaint, l, r, y1, HEAD, FRAME);
    if (state === 'whole') {
      this.wall(m.carGlass, l, r, y0, y1, [0.55, 0.55, 0.5], [1.05, 1.1, 1.1], 0.03);
      // Rain has left a brighter streak across the pane.
      const u = this.rng.range(0.15, 0.6);
      this.wall(m.carGlass, Car.mix(l, r, u), Car.mix(l, r, u + 0.16), y0, y1, [0.8, 0.85, 0.85], [1.7, 1.8, 1.85], 0.026);
      return;
    }
    if (state === 'boarded') {
      for (let i = 0; i < 4; i++) {
        const y = y0 + 0.03 + i * 0.235;
        if (i === 2 && this.rng.next() < 0.5) continue;
        const slip = this.rng.range(-0.03, 0.03);
        this.wall(m.wood, Car.mix(a, c, 0.02), Car.mix(a, c, 0.98), y + slip, y + 0.2 + slip, [0.62, 0.52, 0.42], [0.78, 0.66, 0.54], -0.025);
      }
      return;
    }
    // Shards: triangles along the frame, long ones at the foot.
    const n = 5, batch = this.b.solid.of(m.carGlass);
    for (let i = 0; i < n; i++) {
      const p0 = Car.mix(l, r, i / n), p1 = Car.mix(l, r, (i + 1) / n), tip = Car.mix(l, r, (i + this.rng.next()) / n), up = this.rng.range(0.08, 0.42), down = this.rng.range(0.03, 0.2);
      const foot = this.skin(tip, y0 + up, 0.03), hang = this.skin(tip, y1 - down, 0.03), g: RGB = [1.3, 1.4, 1.45];
      batch.quad([this.skin(p0, y0, 0.03), this.skin(p1, y0, 0.03), foot, foot], [0, 0, 1, 1], [g]);
      batch.quad([this.skin(p1, y1, 0.03), this.skin(p0, y1, 0.03), hang, hang], [0, 0, 1, 1], [g]);
    }
  }

  /** Two folding leaves with narrow windows; `open`: one leaf is folded in and shows the step. */
  door(a: Plan, c: Plan, open: boolean): void {
    const m = this.b.mats, y0 = 0.5;
    this.wall(m.carPaint, a, c, 0.36, y0, shade(FRAME, 0.8));
    for (let i = 0; i < 2; i++) {
      const l = Car.mix(a, c, i / 2 + 0.03), r = Car.mix(a, c, i / 2 + 0.47);
      this.wall(m.carPaint, Car.mix(a, c, i / 2), l, y0, HEAD, FRAME);
      this.wall(m.carPaint, r, Car.mix(a, c, i / 2 + 0.5), y0, HEAD, FRAME);
      if (open && i === 1) {
        // Behind the opening: the lit edge of the step and the dark car.
        this.wall(m.carPaint, l, r, y0, FLOOR, [0.55, 0.4, 0.12], [0.3, 0.24, 0.12], 0.3);
        continue;
      }
      const gl = Car.mix(l, r, 0.2), gr = Car.mix(l, r, 0.8);
      this.wall(m.carPaint, l, r, y0, 1.05, shade(RED, 0.6), shade(RED, 0.95), 0.05);
      this.wall(m.carPaint, l, gl, 1.05, HEAD, RED, RED, 0.05);
      this.wall(m.carPaint, gr, r, 1.05, HEAD, RED, RED, 0.05);
      this.wall(m.carGlass, gl, gr, 1.05, HEAD - 0.12, [0.6, 0.6, 0.55], [1.15, 1.2, 1.2], 0.07);
      this.wall(m.carPaint, gl, gr, HEAD - 0.12, HEAD, RED, RED, 0.05);
    }
  }
}

const WHEEL = new CylinderGeometry(TRAM_WHEEL_RADIUS, TRAM_WHEEL_RADIUS, 0.1, 14).rotateZ(Math.PI / 2);
const FLANGE = new CylinderGeometry(TRAM_WHEEL_RADIUS + 0.025, TRAM_WHEEL_RADIUS + 0.025, 0.025, 14).rotateZ(Math.PI / 2);
const AXLE = new CylinderGeometry(0.055, 0.055, TRAM_WHEEL_OFFSET * 2, 8).rotateZ(Math.PI / 2);
const IVY = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), LAMP = new SphereGeometry(0.13, 10, 6), RIM = new TorusGeometry(0.14, 0.025, 6, 14), POLE = new CylinderGeometry(0.018, 0.018, 1, 6), LANTERN = new CylinderGeometry(0.09, 0.09, 0.26, 8), COUPLER = new CylinderGeometry(0.07, 0.07, 0.5, 8).rotateX(Math.PI / 2);

function buildCar(b: Builder, base: Matrix4, rng: Rng, lead: boolean): void {
  const m = b.mats, car = new Car(b, base, rng);
  // Flank bays from the joint to the nose: window, door, two windows, driver's window. Left side walked joint to nose.
  const bays: ReadonlyArray<readonly [number, number, 'w' | 'd']> = [[JOINT, 1.62, 'w'], [1.62, 2.98, 'd'], [2.98, 4.2, 'w'], [4.2, 5.42, 'w'], [5.42, 6.45, 'w']];
  const glass = (): 'whole' | 'broken' | 'boarded' => { const r = rng.next(); return r < 0.5 ? 'whole' : r < 0.86 ? 'broken' : 'boarded'; };
  for (const side of [-1, 1]) for (const [z0, z1, kind] of bays) {
    const a: Plan = [side, side < 0 ? z0 : z1], c: Plan = [side, side < 0 ? z1 : z0];
    if (kind === 'd') car.door(a, c, lead && side > 0);
    else { car.skirt(a, c); car.window(a, c, glass()); }
    car.top(a, c);
  }
  for (let i = 1; i < NOSE.length; i++) {
    const a = NOSE[i - 1]!, c = NOSE[i]!;
    car.skirt(a, c);
    car.window(a, c, i === 3 ? (lead ? 'broken' : 'whole') : 'whole', 0.045);
    car.top(a, c);
  }
  // Floor, ceiling and end wall of the car, so a broken window shows a room and not the street.
  b.box(m.wood, car.at(0, FLOOR - 0.03, 3.6), 1.95, 0.06, 6.3, [0.34, 0.28, 0.24]);
  b.box(m.carPaint, car.at(0, 1.7, JOINT + 0.03), 2.0, 2.3, 0.05, INSIDE);
  for (let z = 1.1; z < 6; z += 0.95) for (const x of [-0.68, 0.68]) {
    if (z > 1.6 && z < 2.9) continue;
    const tilt = rng.next() < 0.2 ? rng.range(-0.3, 0.3) : 0, s: RGB = rng.pick<RGB>([[0.5, 0.3, 0.12], [0.45, 0.27, 0.12], [0.36, 0.22, 0.12]]);
    b.box(m.carPaint, car.at(x, FLOOR + 0.42, z, 0, 0, tilt), 0.5, 0.08, 0.42, s);
    b.box(m.carPaint, car.at(x, FLOOR + 0.78, z - 0.2, -0.12, 0, tilt), 0.5, 0.66, 0.06, shade(s, 1.15));
  }
  for (const [x, z] of [[-0.35, 1.7], [0.35, 1.7], [0.35, 2.9], [-0.35, 2.9]] as const) b.geo(m.iron, POLE, car.at(x, 1.75, z).multiply(new Matrix4().makeScale(1, 1.8, 1)), [1.6, 1.3, 0.7]);
  // Front: lamps, line board, bumper, coupler, lifeguard board over the rails.
  for (const x of [-0.52, 0.52]) {
    b.geo(m.carGlass, LAMP, car.at(x, 0.92, 7.39).multiply(new Matrix4().makeScale(1, 1, 0.5)), lead && x > 0 ? [0.5, 0.5, 0.5] : [2.4, 2.3, 1.9]);
    b.geo(m.iron, RIM, car.at(x, 0.92, 7.42), [0.8, 0.76, 0.7]);
  }
  b.box(m.carPaint, car.at(0, 2.72, 7.18, -0.18), 1.0, 0.24, 0.08, [0.07, 0.06, 0.06]);
  for (const [x, w] of [[-0.32, 0.14], [0.08, 0.5]] as const) b.box(m.carPaint, car.at(x, 2.72, 7.225, -0.18), w, 0.1, 0.02, [0.9, 0.72, 0.35]);
  b.box(m.iron, car.at(0, 0.5, 7.4), 1.5, 0.16, 0.14, [0.55, 0.52, 0.5]);
  b.geo(m.iron, COUPLER, car.at(0.05, 0.4, 7.3, 0.06, 0.1), [0.6, 0.55, 0.5]);
  b.box(m.wood, car.at(0, 0.2, 6.95, 0.25), 1.7, 0.16, 0.05, [0.5, 0.42, 0.36]);
  // Roof gear: resistor box with fins, hatch, vents, gutters.
  b.box(m.iron, car.at(0, 3.2, 1.7), 1.0, 0.2, 1.5, [0.5, 0.48, 0.46]);
  for (let i = 0; i < 8; i++) b.box(m.iron, car.at(0, 3.32, 1.1 + i * 0.17), 0.92, 0.06, 0.05, [0.75, 0.7, 0.66]);
  b.box(m.carPaint, car.at(0.1, 3.19, 5.7, 0, 0.05), 0.75, 0.1, 0.75, shade(ROOF, 0.75));
  for (const z of [3.0, 4.7]) b.box(m.carPaint, car.at(0, 3.19, z), 0.5, 0.12, 0.34, shade(CREAM, 0.7));
  for (const s of [-1, 1]) b.box(m.iron, car.at(s * 1.03, 2.84, 3.45), 0.04, 0.05, 6.0, [0.45, 0.42, 0.4]);
  // Ivy has crept over the roof edge, down one flank and along the ridge.
  const side = lead ? -1 : 1;
  for (const [x, z, w, d] of [[0.55, 4.9, 1.1, 1.6], [0.72, 3.9, 0.8, 1.1], [0.2, 5.7, 1.0, 1.2]] as const)
    b.cards.of(m.ivy).add(IVY, car.at(side * x, 3.2 - x * x * 0.2, z, 0, rng.range(-0.5, 0.5), -side * x * 0.35).multiply(new Matrix4().makeScale(w, 1, d)), [0.8, 0.95, 0.7]);
  for (const z of [4.6, 5.5]) b.cards.of(m.ivy).add(IVY, car.at(side * 1.13, 2.35, z, 0, 0, -side * 1.5).multiply(new Matrix4().makeScale(1.2, 1, 1)), [0.7, 0.85, 0.62]);
  for (let i = 0; i < 4; i++) {
    // Rust runs down from the gutter.
    const s = rng.next() < 0.5 ? -1 : 1, z = rng.range(0.8, 6), w = rng.range(0.05, 0.16), a: Plan = [s, s < 0 ? z : z + w], c: Plan = [s, s < 0 ? z + w : z];
    car.wall(m.rust, a, c, HEAD + 0.02, 2.82, [0.5, 0.36, 0.28], [0.7, 0.5, 0.38], -0.004);
  }
}

/** Half a scissor pantograph: the lower arms stand, the upper frame has buckled and the slipper hangs. */
function buildPantograph(b: Builder, base: Matrix4): void {
  const m = b.mats, grey: RGB = [0.62, 0.58, 0.55];
  const rod = (p: Vector3, q: Vector3, r = 1): void => {
    const d = q.clone().sub(p), len = d.length(), k = new Matrix4().lookAt(new Vector3(), d, Math.abs(d.y) > 0.95 * len ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationX(Math.PI / 2));
    b.geo(m.iron, POLE, base.clone().multiply(k.setPosition(p.clone().add(q).multiplyScalar(0.5))).multiply(new Matrix4().makeScale(r, len, r)), grey);
  };
  const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  for (const x of [-0.5, 0.5]) for (const z of [-0.6, 0.6]) b.box(m.brick, base.clone().multiply(T(x, 0.07, z)), 0.1, 0.14, 0.1, [0.9, 0.5, 0.36]);
  for (const x of [-0.5, 0.5]) rod(v(x, 0.15, -0.75), v(x, 0.15, 0.75), 1.5);
  for (const z of [-0.6, 0.6]) rod(v(-0.5, 0.15, z), v(0.5, 0.15, z), 1.5);
  for (const x of [-0.45, 0.45]) { rod(v(x, 0.15, -0.6), v(x * 0.9, 0.62, 0.75)); rod(v(x, 0.15, 0.6), v(x * 0.9, 0.66, -0.7)); }
  rod(v(-0.41, 0.62, 0.75), v(0.41, 0.62, 0.75)); rod(v(-0.41, 0.66, -0.7), v(0.41, 0.66, -0.7));
  rod(v(-0.4, 0.62, 0.75), v(-0.25, 1.02, 0.02)); rod(v(0.4, 0.62, 0.75), v(0.42, 0.82, 0.1)); rod(v(-0.4, 0.66, -0.7), v(-0.25, 1.02, 0.02)); rod(v(0.4, 0.66, -0.7), v(0.42, 0.82, 0.1));
  // The contact strip, bent down on one side.
  rod(v(-0.75, 1.12, 0.05), v(0.1, 0.96, 0.04), 2.2); rod(v(0.1, 0.96, 0.04), v(0.85, 0.62, 0.2), 2.2);
}

/** Returns where the lantern of whoever sleeps in the first car stands (world.ts adds its light). */
export function buildTram(b: Builder, base: Matrix4, rng: Rng): Vector3 {
  const m = b.mats;
  buildCar(b, base, rng, true);
  buildCar(b, base.clone().multiply(new Matrix4().makeRotationY(Math.PI)), rng, false);
  // Bellows: pleats of dark rubber.
  for (let i = 0; i < 7; i++) b.box(m.rubber, base.clone().multiply(T(0, 1.72, -0.36 + i * 0.12)), i % 2 ? 1.9 : 2.08, i % 2 ? 2.5 : 2.66, 0.07);
  for (const bogie of TRAM_BOGIES) {
    for (const s of [-1, 1]) b.box(m.iron, base.clone().multiply(T(s * 0.92, 0.36, bogie)), 0.1, 0.2, 1.7, [0.6, 0.55, 0.52]);
    b.box(m.iron, base.clone().multiply(T(0, 0.42, bogie)), 1.2, 0.2, 1.5, [0.45, 0.42, 0.4]);
    for (const offset of TRAM_AXLES) {
      const z = bogie + offset;
      b.geo(m.iron, AXLE, base.clone().multiply(T(0, TRAM_WHEEL_RADIUS, z)));
      for (const side of [-1, 1]) {
        b.geo(m.iron, WHEEL, base.clone().multiply(T(side * TRAM_WHEEL_OFFSET, TRAM_WHEEL_RADIUS, z)), [1.4, 1.3, 1.2]);
        b.geo(m.iron, FLANGE, base.clone().multiply(T(side * (TRAM_WHEEL_OFFSET - 0.065), TRAM_WHEEL_RADIUS, z)));
      }
    }
  }
  buildPantograph(b, base.clone().multiply(T(0, 3.18, 3.9)));
  const lamp = base.clone().multiply(T(0.1, FLOOR + 0.16, 4.6));
  b.geo(m.lampGlass, LANTERN, lamp, [1.8, 1.3, 0.7]);
  b.box(m.iron, lamp.clone().multiply(T(0, 0.15, 0)), 0.2, 0.05, 0.2, [0.5, 0.45, 0.4]);
  b.box(m.burlap, base.clone().multiply(T(-0.25, FLOOR + 0.07, 5.4, 0, 0.12)), 0.7, 0.14, 1.5, [0.8, 0.7, 0.6]);
  return new Vector3().setFromMatrixPosition(lamp);
}
