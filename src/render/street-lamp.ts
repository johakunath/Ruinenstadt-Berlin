// The cast-iron street lamp of every map: fluted foot, post with rings, ladder bar and a six-sided lantern. Lit ones
// burn, dead ones are bent, beheaded or leaning with broken panes. All in the map's shared materials.
import { BoxGeometry, type BufferGeometry, CatmullRomCurve3, CircleGeometry, ConeGeometry, CylinderGeometry, Matrix4, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import type { Rng } from '../sim/math';
import type { RGB } from './batch';
import type { Builder } from './world';

const T = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
const RX = (a: number): Matrix4 => new Matrix4().makeRotationX(a);
const RY = (a: number): Matrix4 => new Matrix4().makeRotationY(a);
const RZ = (a: number): Matrix4 => new Matrix4().makeRotationZ(a);
const RUST: RGB = [1.35, 0.92, 0.72];
/** Post radius; the lantern hangs `HEAD` above the ground on a straight post. */
const POST_R = 0.055, HEAD = 3.02;

type Put = (geo: BufferGeometry, m: Matrix4, tint?: RGB) => void;

const FOOT: readonly BufferGeometry[] = [
  new CylinderGeometry(0.22, 0.25, 0.12, 8).translate(0, 0.06, 0),
  new CylinderGeometry(0.12, 0.18, 0.5, 8).translate(0, 0.37, 0),
  new CylinderGeometry(0.15, 0.13, 0.07, 8).translate(0, 0.65, 0),
];
const RING = new CylinderGeometry(0.085, 0.085, 0.05, 8);

/** The lantern frame with its lower rim at y = 0: cup, six bars, roof with a chimney. `lost` bars are missing. */
function lantern(iron: Put, m: Matrix4, roof = true, lost = 0): void {
  iron(new CylinderGeometry(0.19, 0.07, 0.12, 6), m.clone().multiply(T(0, 0, 0)));
  const bar = new BoxGeometry(0.026, 0.44, 0.026);
  for (let i = lost; i < 6; i++) iron(bar, m.clone().multiply(RY((i / 6) * Math.PI * 2)).multiply(T(0, 0.27, 0.215)).multiply(RX(0.16)));
  if (!roof) return;
  iron(new CylinderGeometry(0.27, 0.3, 0.05, 6), m.clone().multiply(T(0, 0.5, 0)));
  iron(new ConeGeometry(0.27, 0.2, 6), m.clone().multiply(T(0, 0.62, 0)));
  iron(new CylinderGeometry(0.07, 0.09, 0.1, 6), m.clone().multiply(T(0, 0.74, 0)));
  iron(new SphereGeometry(0.045, 6, 5), m.clone().multiply(T(0, 0.82, 0)));
}

function foot(iron: Put, base: Matrix4, tint?: RGB): void {
  for (const g of FOOT) iron(g, base, tint);
}

export function buildLantern(b: Builder, base: Matrix4): void {
  const m = b.mats, iron: Put = (g, at, t) => b.geo(m.iron, g, at, t);
  foot(iron, base);
  iron(new CylinderGeometry(POST_R, 0.075, 2.36, 8), base.clone().multiply(T(0, 1.83, 0)));
  iron(RING, base.clone().multiply(T(0, 1.5, 0)));
  iron(RING, base.clone().multiply(T(0, 2.78, 0)));
  // The bar the lamplighter leaned the ladder on.
  iron(new BoxGeometry(0.62, 0.035, 0.035), base.clone().multiply(T(0, 2.72, 0)));
  lantern(iron, base.clone().multiply(T(0, HEAD, 0)));
  b.geo(m.lampGlass, new CylinderGeometry(0.225, 0.165, 0.42, 6).rotateY(Math.PI / 6), base.clone().multiply(T(0, HEAD + 0.27, 0)));
}

/** `kind`: 0 bent over, 1 beheaded, 2 leaning. */
export function buildDeadLamp(b: Builder, base: Matrix4, kind: number, rng: Rng): void {
  const m = b.mats, iron: Put = (g, at, t = RUST) => b.geo(m.iron, g, at, t);
  const glass = (at: Matrix4, r: number): void => b.geo(m.carGlass, new CircleGeometry(r, 3 + Math.floor(rng.next() * 2)), at, [1.3, 1.35, 1.3]);
  /** Cables out of a torn end, drooping. */
  const wires = (at: Matrix4, n: number, len: number): void => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, 6.28), d = rng.range(0.08, 0.2), l = len * rng.range(0.6, 1);
      const c = new CatmullRomCurve3([new Vector3(0, -0.05, 0), new Vector3(Math.cos(a) * d * 0.6, 0.1, Math.sin(a) * d * 0.6), new Vector3(Math.cos(a) * d, -l * 0.4, Math.sin(a) * d), new Vector3(Math.cos(a) * d * 1.2, -l, Math.sin(a) * d * 1.2)]);
      b.geo(m.rubber, new TubeGeometry(c, 6, 0.012, 4), at);
    }
  };
  foot(iron, base);
  // The service hatch in the foot stands open.
  iron(new BoxGeometry(0.13, 0.26, 0.015), base.clone().multiply(T(0.1, 0.36, 0.2)).multiply(RY(rng.range(0.7, 1.3))));
  let head: Matrix4;
  if (kind === 0) {
    // Hit by a truck: straight up to the kink, then over to one side; the lantern hangs upside down on its cable.
    const over = rng.range(0.9, 1.25), kink = rng.range(1.15, 1.6), rest = 2.9 - kink;
    const pts = [[0, 0.66], [0.01, kink - 0.35], [0.05, kink], [0.05 + Math.sin(over * 0.6) * 0.3, kink + 0.27]].map(([x, y]) => new Vector3(x, y, 0));
    const e = pts[3]!;
    pts.push(new Vector3(e.x + Math.sin(over) * (rest - 0.3), e.y + Math.cos(over) * (rest - 0.3), 0));
    iron(new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), 18, POST_R + 0.008, 7), base);
    iron(RING, base.clone().multiply(T(0.05, kink, 0)).multiply(RZ(-over * 0.4)));
    const tip = pts[4]!, drop = Math.min(0.5, tip.y * 0.25);
    b.geo(m.rubber, new CylinderGeometry(0.014, 0.014, drop + 0.1, 4), base.clone().multiply(T(tip.x, tip.y - drop / 2, 0)));
    head = base.clone().multiply(T(tip.x, tip.y - drop, 0)).multiply(RZ(Math.PI + rng.range(-0.3, 0.3))).multiply(RY(rng.range(0, 1)));
    lantern(iron, head, true, 1);
  } else if (kind === 1) {
    // Beheaded: a torn mast with loose cables, the lantern smashed at its foot.
    const h = rng.range(1.5, 2.3), lean = rng.range(0.03, 0.12), up = base.clone().multiply(RZ(lean));
    iron(new CylinderGeometry(POST_R, 0.075, h - 0.6, 8), up.clone().multiply(T(0, 0.6 + (h - 0.6) / 2, 0)));
    iron(RING, up.clone().multiply(T(0, Math.min(1.5, h - 0.2), 0)));
    // Torn sheet: spikes round the open end.
    for (let i = 0; i < 4; i++) iron(new ConeGeometry(0.03, rng.range(0.1, 0.24), 3), up.clone().multiply(RY(i * 1.57)).multiply(T(POST_R * 0.8, h + 0.05, 0)).multiply(RZ(-0.35)));
    wires(up.clone().multiply(T(0, h, 0)), 3, 0.7);
    const a = rng.range(0, 6.28);
    head = base.clone().multiply(T(Math.cos(a) * 0.62, 0.2, Math.sin(a) * 0.62)).multiply(RY(rng.range(0, 6))).multiply(RZ(1.35));
    lantern(iron, head, true, 2);
  } else {
    // Leaning, out of its footing: whole lantern, the panes broken.
    const up = base.clone().multiply(RZ(rng.range(0.1, 0.2)));
    iron(new CylinderGeometry(POST_R, 0.075, 2.36, 8), up.clone().multiply(T(0, 1.83, 0)));
    iron(RING, up.clone().multiply(T(0, 1.5, 0)));
    iron(RING, up.clone().multiply(T(0, 2.78, 0)));
    iron(new BoxGeometry(0.62, 0.035, 0.035), up.clone().multiply(T(0, 2.72, 0)).multiply(RZ(0.25)));
    head = up.clone().multiply(T(0, HEAD, 0));
    lantern(iron, head);
  }
  // What is left of the panes, and splinters below.
  for (let i = 0; i < 3; i++) glass(head.clone().multiply(RY((i * 2 + 0.5) * (Math.PI / 3))).multiply(T(0, 0.16, 0.18)), 0.1);
  const at = new Vector3().setFromMatrixPosition(base.clone().invert().multiply(head));
  for (let i = 0; i < 7; i++) glass(base.clone().multiply(T(at.x + rng.range(-0.5, 0.5), 0.025, at.z + rng.range(-0.5, 0.5))).multiply(RY(rng.range(0, 6))).multiply(RX(-Math.PI / 2 + 0.08)), rng.range(0.03, 0.08));
}
