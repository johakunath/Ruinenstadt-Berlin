// Street furniture that stands on every map by the dozen: burning oil drums, construction boards and beacons, concrete
// road blocks, fence panels, benches, bollards, camp fires. Geometry only, in the map's shared materials; `world.ts`
// adds lights, flames and shadow boxes. All stand on y = 0 with the front to +z.
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DodecahedronGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import type { Rng } from '../sim/math';
import type { RGB } from './batch';
import type { Builder } from './world';

const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
const on = (base: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => base.clone().multiply(T(x, y, z, rx, ry, rz));
const WHITE: RGB = [1.15, 1.12, 1.02], RED: RGB = [0.95, 0.16, 0.1];

/** A plain sheet of quads (corners counter-clockwise seen from the front). */
function quads(list: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>): BufferGeometry {
  const g = new BufferGeometry(), pos = list.flatMap(q => q.flatMap(v => [...v])), idx = list.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k));
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(list.flatMap(q => q.flatMap(v => [v[0], v[1]]))), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Red and white slanted stripes on both faces of a board `w` x `h` centred at `at`; the board itself is white. */
export function stripedBoard(b: Builder, at: Matrix4, w: number, h: number, stripe = 0.2, thick = 0.035): void {
  const m = b.mats.enamel, z = thick / 2 + 0.003, front: Array<Array<readonly [number, number, number]>> = [];
  b.box(m, at, w, h, thick, WHITE);
  // The slanted bands are cut at the board's edges: clip each x at both the lower and the upper rim.
  const cx = (x: number): number => Math.max(-w / 2, Math.min(w / 2, x));
  for (let x = -w / 2 - h; x < w / 2; x += stripe * 2) {
    const lo = [x, x + stripe], n = 4;
    for (let i = 0; i < n; i++) {
      const y0 = -h / 2 + (h * i) / n, y1 = y0 + h / n, s0 = (h * i) / n, s1 = s0 + h / n;
      const a = cx(lo[0]! + s0), c = cx(lo[1]! + s0), d = cx(lo[1]! + s1), e = cx(lo[0]! + s1);
      if (c - a > 1e-3 || d - e > 1e-3) front.push([[a, y0, z], [c, y0, z], [d, y1, z], [e, y1, z]]);
    }
  }
  const g = quads(front);
  b.geo(m, g, at, RED);
  b.geo(m, g, at.clone().multiply(new Matrix4().makeRotationY(Math.PI)), RED);
}

const DRUM = new CylinderGeometry(0.4, 0.38, 0.95, 18, 3, true), RIB = new TorusGeometry(0.402, 0.022, 5, 18).rotateX(Math.PI / 2);
const HOLE = new CylinderGeometry(0.045, 0.045, 0.02, 7).rotateX(Math.PI / 2), LOG = new CylinderGeometry(0.055, 0.065, 1, 7), COALS = new CylinderGeometry(0.37, 0.37, 0.02, 16);

/** An oil drum with a dented wall, air holes that glow and half-burnt wood sticking out. The flame starts at 0.85 m. */
export function buildDrum(b: Builder, base: Matrix4, rng: Rng): void {
  const m = b.mats, drum = DRUM.clone(), p = drum.getAttribute('position'), side = rng.range(0, 6.28), col = new Float32Array(p.count * 3);
  const paint: RGB = rng.pick<RGB>([[1, 0.92, 0.85], [0.62, 0.85, 1.0], [0.75, 1, 0.75], [1.15, 0.8, 0.62]]);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.95 + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), dent = Math.max(0, Math.cos(a - side)) ** 6 * (y > 0.2 && y < 0.9 ? 0.09 : 0);
    p.setX(i, p.getX(i) * (1 - dent)); p.setZ(i, p.getZ(i) * (1 - dent));
    // Paint below, burnt bare and sooty towards the rim.
    const k = y > 0.9 ? 0.35 : 0.95, u = y > 0.6 ? 0.45 : 1;
    for (let c = 0; c < 3; c++) col[i * 3 + c] = k * (1 + (paint[c]! - 1) * u);
  }
  drum.setAttribute('color', new BufferAttribute(col, 3));
  drum.computeVertexNormals();
  b.geo(m.rust, drum, on(base, 0, 0.475, 0));
  for (const [y, g] of [[0.02, 0.6], [0.32, 0.85], [0.64, 0.75], [0.95, 0.45]] as const) b.geo(m.rust, RIB, on(base, 0, y, 0), [g, g * 0.92, g * 0.86]);
  b.geo(m.coals, COALS, on(base, 0, 0.8, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.range(-0.08, 0.08), y = i % 2 ? 0.17 : 0.24;
    b.geo(m.coals, HOLE, base.clone().multiply(T(0, y, 0, 0, a)).multiply(T(0, 0, 0.383)));
  }
  for (let i = 0, a = rng.range(0, 6.28); i < 3; i++, a += rng.range(1.6, 2.4)) {
    const len = rng.range(0.6, 0.85), lean = rng.range(0.35, 0.6), at = base.clone().multiply(T(Math.cos(a) * 0.2, 0.95, -Math.sin(a) * 0.2, 0, a)).multiply(T(0, 0, 0, 0, 0, -lean));
    b.geo(m.darkWood, LOG, at.multiply(new Matrix4().makeScale(1, len, 1)), [0.32, 0.27, 0.24]);
  }
  // Two bricks keep it off the ground on one side; ash has fallen out of the holes.
  for (const a of [side, side + 2.2]) b.box(m.brick, on(base, Math.cos(a) * 0.46, 0.05, Math.sin(a) * 0.46, 0, -a + 0.4), 0.24, 0.1, 0.12, [0.7, 0.6, 0.55]);
}

/** Construction board: striped plank on two folding trestles. The yellow lamp is at (0.45, 1.0). */
export function buildWorkBoard(b: Builder, base: Matrix4, lamp: RGB): void {
  const m = b.mats;
  stripedBoard(b, on(base, 0, 0.76, 0.05), 1.3, 0.24);
  b.box(m.enamel, on(base, 0, 0.36, 0.05), 1.3, 0.09, 0.03, [0.8, 0.78, 0.72]);
  for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) b.box(m.iron, on(base, x, 0.45, s * 0.13, -s * 0.28), 0.045, 0.96, 0.03, [1.5, 1.05, 0.5]);
  // Sandbag weight on the foot of one trestle, the lamp with its battery box on the other.
  b.box(m.iron, on(base, 0.45, 0.93, 0.05), 0.17, 0.1, 0.11, [1.7, 1.25, 0.35]);
  b.geo(m.lampGlass, new CylinderGeometry(0.1, 0.1, 0.09, 12), on(base, 0.45, 1.07, 0.05, Math.PI / 2), lamp);
  b.geo(m.iron, new TorusGeometry(0.1, 0.014, 5, 12), on(base, 0.45, 1.07, 0.1), [0.5, 0.5, 0.5]);
}

/** Absperrbake: striped blade in a rubber foot, amber lamp at 1.24 m. */
export function buildBeacon(b: Builder, base: Matrix4, lean: number): void {
  const m = b.mats, up = on(base, 0, 0.08, 0, 0, 0, lean);
  const foot = new CylinderGeometry(0.2, 0.28, 0.1, 4).rotateY(Math.PI / 4).scale(1.25, 1, 0.85);
  b.geo(m.rubber, foot, on(base, 0, 0.05, 0), [0.5, 0.5, 0.52]);
  stripedBoard(b, up.clone().multiply(T(0, 0.55, 0)), 0.27, 0.98, 0.16);
  b.box(m.iron, up.clone().multiply(T(0, 1.07, 0)), 0.1, 0.07, 0.08, [1.7, 1.25, 0.35]);
  b.geo(m.lampGlass, new CylinderGeometry(0.095, 0.095, 0.08, 12), up.clone().multiply(T(0, 1.17, 0.02, Math.PI / 2)), [1.9, 1.05, 0.25]);
}

/** New Jersey barrier, `len` m along x: sloped concrete profile with notches at the foot, stains and lifting loops. */
function jersey(b: Builder, at: Matrix4, len: number, rng: Rng): void {
  const m = b.mats, s = new Shape([[-0.32, 0], [0.32, 0], [0.32, 0.09], [0.17, 0.33], [0.1, 0.86], [-0.1, 0.86], [-0.17, 0.33], [-0.32, 0.09]].map(([x, y]) => new Vector2(x, y)));
  const g = rng.range(0.85, 1.1), geo = new ExtrudeGeometry(s, { depth: len - 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -(len - 0.06) / 2).rotateY(Math.PI / 2);
  // Dark and damp at the foot, paler towards the top.
  const p = geo.getAttribute('position'), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = g * (0.62 + 0.45 * Math.min(1, p.getY(i) / 0.5)); col.set([k, k * 0.99, k * 0.95], i * 3); }
  geo.setAttribute('color', new BufferAttribute(col, 3));
  b.geo(m.concrete, geo, at);
  for (const x of [-len / 4, len / 4]) for (const f of [-1, 1]) b.box(m.iron, at.clone().multiply(T(x, 0.05, f * 0.315)), 0.3, 0.1, 0.03, [0.2, 0.2, 0.2]);
  for (const x of [-len / 3, len / 3]) b.geo(m.rust, new TorusGeometry(0.06, 0.012, 5, 8, Math.PI), at.clone().multiply(T(x, 0.86, 0)), [1, 0.8, 0.7]);
  // Old paint: a band of red and white blocks along the upper face.
  for (const f of [0, Math.PI]) for (let i = 0, n = Math.floor(len / 0.5); i < n; i++) if (rng.next() < 0.75) {
    const x = -len / 2 + 0.25 + i * 0.5;
    b.geo(m.enamel, quads([[[x - 0.2, 0.5, 0.172], [x + 0.2, 0.5, 0.172], [x + 0.2, 0.72, 0.143], [x - 0.2, 0.72, 0.143]]]), at.clone().multiply(new Matrix4().makeRotationY(f)), i % 2 ? [0.95, 0.92, 0.85] : [0.8, 0.2, 0.14]);
  }
}

/** Two barriers across the street, pushed out of line, with a closed-road board standing behind the joint. */
export function buildRoadBlock(b: Builder, base: Matrix4, len: number, rng: Rng): void {
  for (const x of [-len / 4, len / 4]) jersey(b, on(base, x, 0, rng.range(-0.05, 0.05), 0, rng.range(-0.08, 0.08), rng.range(-0.012, 0.012)), len / 2 - 0.08, rng);
  const m = b.mats, tilt = rng.range(-0.08, 0.08), sign = on(base, 0, 0, -0.2, 0, 0, tilt);
  for (const x of [-0.45, 0.45]) b.box(m.iron, sign.clone().multiply(T(x, 0.65, 0)), 0.05, 1.3, 0.05, [1, 0.98, 0.95]);
  stripedBoard(b, sign.clone().multiply(T(0, 1.18, 0.04)), 1.5, 0.27);
}

/** Construction fence panel: bent tube frame in concrete feet, wire mesh, now and then a torn tarp. */
export function buildFencePanel(b: Builder, base: Matrix4, len: number, rng: Rng): void {
  const m = b.mats, zinc: RGB = [0.5, 0.53, 0.54], wire: RGB = [0.36, 0.38, 0.39];
  const foot = new BoxGeometry(0.24, 0.15, 0.68);
  for (const x of [-len / 2, len / 2]) {
    const g = rng.range(0.8, 1.05);
    b.geo(m.concrete, foot, on(base, x, 0.075, 0, 0, rng.range(-0.12, 0.12)), [g, g, g * 0.96]);
    b.box(m.rust, on(base, x, 1.25, 0.04), 0.1, 0.09, 0.09, [0.9, 0.9, 0.9]);
  }
  const h = len / 2 - 0.03, frame = new CatmullRomCurve3([[-h, 0.12], [-h, 1.0], [-h, 1.86], [-h + 0.09, 1.96], [0, 1.96], [h - 0.09, 1.96], [h, 1.86], [h, 1.0], [h, 0.12]].map(([x, y]) => new Vector3(x, y, 0)), false, 'catmullrom', 0.05);
  b.geo(m.enamel, new TubeGeometry(frame, 26, 0.022, 5), base, zinc);
  b.box(m.enamel, on(base, 0, 0.2, 0), len - 0.06, 0.035, 0.035, zinc);
  for (let i = 1, n = Math.round(len / 0.17); i < n; i++) b.box(m.enamel, on(base, -len / 2 + (i * len) / n, 1.08, 0), 0.012, 1.76, 0.012, wire);
  for (const y of [0.55, 0.95, 1.35, 1.7]) b.box(m.enamel, on(base, 0, y, 0), len - 0.06, 0.012, 0.012, wire);
  if (rng.next() < 0.35) {
    // Tarp tied to the top bar: it sags between the ties and is torn off in strips below.
    const w = rng.range(0.5, 0.85) * len, x0 = rng.range(-len / 2 + 0.05, len / 2 - 0.05 - w), n = 12, cells: Array<Array<readonly [number, number, number]>> = [];
    const at = (i: number, k: number, low: number): readonly [number, number, number] => {
      const u = i / n, sag = 0.05 * Math.sin(u * Math.PI * 4) ** 2, y = 1.9 - sag - (k / 3) * low;
      return [x0 + u * w, y, 0.045 + 0.035 * Math.sin(u * 17 + k) * (k / 3)];
    };
    const depth = Array.from({ length: n }, () => rng.range(0.9, 1.5));
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cells.push([at(i, k + 1, depth[i]!), at(i + 1, k + 1, depth[i]!), at(i + 1, k, depth[i]!), at(i, k, depth[i]!)]);
    const g = quads(cells), c = rng.pick<RGB>([[0.14, 0.3, 0.46], [0.2, 0.33, 0.22], [0.55, 0.5, 0.4]]);
    b.geo(m.enamel, g, base, c);
    b.geo(m.enamel, g, base.clone().multiply(new Matrix4().makeTranslation(2 * x0 + w, 0, 0.02)).multiply(new Matrix4().makeRotationY(Math.PI)), [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]);
  }
}

/** Side of a park bench: one cast bar bent into front leg, arm rest and back. */
const BENCH_SIDE = [
  new TubeGeometry(new CatmullRomCurve3([[0.3, 0], [0.24, 0.2], [0.26, 0.42], [0.27, 0.6], [0.18, 0.66], [-0.12, 0.63], [-0.27, 0.66]].map(([z, y]) => new Vector3(0, y, z))), 14, 0.028, 6),
  new TubeGeometry(new CatmullRomCurve3([[-0.36, 0], [-0.24, 0.22], [-0.2, 0.42], [-0.29, 0.7], [-0.36, 0.95]].map(([z, y]) => new Vector3(0, y, z))), 12, 0.03, 6),
  new TubeGeometry(new CatmullRomCurve3([[0.26, 0.42], [0, 0.4], [-0.2, 0.42]].map(([z, y]) => new Vector3(0, y, z))), 6, 0.025, 6),
];

export function buildBench(b: Builder, base: Matrix4, rng: Rng): void {
  const m = b.mats, green: RGB = [0.45, 0.75, 0.58];
  for (const x of [-0.72, 0.72]) for (const g of BENCH_SIDE) b.geo(m.iron, g, on(base, x, 0, 0), green);
  // Slats; one is missing or snapped on most benches.
  const gone = rng.next() < 0.7 ? rng.int(8) : -1;
  const slat = (i: number, y: number, z: number, rx: number): void => {
    const g = rng.range(0.78, 1.08), c: RGB = [g, g * 0.92, g * 0.82];
    if (i !== gone) { b.box(m.wood, on(base, rng.range(-0.015, 0.015), y, z, rx, 0, rng.range(-0.008, 0.008)), 1.72, 0.035, 0.095, c); return; }
    const l = rng.range(0.4, 0.8);
    b.box(m.wood, on(base, -0.86 + l / 2, y - 0.03, z, rx, 0, -0.1), l, 0.035, 0.095, c);
  };
  for (let i = 0; i < 4; i++) slat(i, 0.455 - i * 0.004, 0.2 - i * 0.118, -0.04);
  for (let i = 0; i < 4; i++) slat(4 + i, 0.56 + i * 0.115, -0.225 - i * 0.036, Math.PI / 2 - 0.3);
}

const POLLER = new LatheGeometry([[0, 0], [0.17, 0], [0.17, 0.07], [0.12, 0.13], [0.105, 0.5], [0.095, 0.7], [0.125, 0.73], [0.125, 0.79], [0.07, 0.83], [0.1, 0.89], [0.1, 0.95], [0.06, 1.0], [0, 1.01]].map(([x, y]) => new Vector2(x, y)), 12);
const BAND = new CylinderGeometry(0.108, 0.111, 0.1, 12, 1, true);

/** Cast-iron bollard with a knob and a pale band; `lean` when somebody drove into it. */
export function buildBollard(b: Builder, base: Matrix4, lean: number): void {
  const at = on(base, 0, 0, 0, 0, 0, lean);
  b.geo(b.mats.iron, POLLER, at, [0.9, 0.95, 0.95]);
  b.geo(b.mats.enamel, BAND, at.clone().multiply(T(0, 0.56, 0)), [0.9, 0.87, 0.8]);
}

const STONES = [0, 1, 2].map(k => {
  const g = new DodecahedronGeometry(0.19, 0), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // Equal corners move alike, so the stone stays closed.
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.2 * Math.sin(x * 23 + k * 2) * Math.cos(z * 19 - k) + 0.12 * Math.sin(y * 29 + k);
    p.setXYZ(i, x * f * 1.15, y * f * 0.72, z * f);
  }
  g.computeVertexNormals();
  return g;
});

/** Camp fire: a ring of uneven stones, blackened inside, stacked logs, on some a tripod with a kettle. */
export function buildCampfire(b: Builder, base: Matrix4, rng: Rng): void {
  const m = b.mats;
  const kettle = rng.next() < 0.35;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rng.range(-0.1, 0.1), g = rng.range(0.42, 0.72), s = rng.range(0.8, 1.2), d = rng.range(0.6, 0.68);
    b.geo(m.concrete, STONES[i % 3]!, on(base, Math.cos(a) * d, 0.08, Math.sin(a) * d, rng.range(-0.3, 0.3), rng.range(0, 6)).multiply(new Matrix4().makeScale(s, s, s)), [g, g * 0.97, g * 0.92]);
  }
  b.geo(m.darkWood, new CylinderGeometry(0.52, 0.58, 0.03, 14), on(base, 0, 0.015, 0), [0.2, 0.19, 0.19]);
  b.geo(m.coals, new CylinderGeometry(0.36, 0.4, 0.05, 12), on(base, 0, 0.045, 0));
  // Logs lean together over the embers; their ends are pale where they were sawn.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng.range(-0.15, 0.15), len = rng.range(0.6, 0.78);
    const at = base.clone().multiply(T(0, 0, 0, 0, a)).multiply(T(0.25, 0.22, 0, 0, 0, 1.02)).multiply(new Matrix4().makeScale(1.05, len, 1.05));
    b.geo(m.wood, LOG, at, i % 2 ? [0.42, 0.34, 0.28] : [0.6, 0.48, 0.38]);
  }
  if (!kettle) return;
  const top = new Vector3(0, 1.5, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5, f = new Vector3(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82);
    b.geo(m.rust, new TubeGeometry(new CatmullRomCurve3([f, top.clone().multiplyScalar(0.5).addScaledVector(f, 0.5), top.clone().addScaledVector(f, -0.08)]), 2, 0.018, 5), base, [0.6, 0.5, 0.45]);
  }
  b.box(m.iron, on(base, 0, 1.33, 0), 0.012, 0.36, 0.012, [0.6, 0.6, 0.6]);
  b.geo(m.iron, new SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0.7, Math.PI - 0.7), on(base, 0, 1.0, 0), [0.45, 0.42, 0.4]);
  b.geo(m.iron, new TorusGeometry(0.16, 0.01, 4, 10, Math.PI), on(base, 0, 1.03, 0), [0.8, 0.8, 0.8]);
}
